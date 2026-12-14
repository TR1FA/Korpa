"""Objavljuje Supabase funkciju korpa-racun (posrednik za fiskalne račune), bez Supabase CLI.

Koristi Supabase projekat aplikacije Forma (ref iz %USERPROFILE%\\.forma\\server.json) i lični
pristupni token iz .forma ili .tabledata (supabase-token.txt). Token se nikad ne ispisuje.

  py -I tools/proxy.py deploy     objavi funkciju
  py -I tools/proxy.py test       pokušaj sa neispravnim linkom (treba 400)
"""
import json, os, pathlib, sys, urllib.error, urllib.request, uuid

sys.stdout.reconfigure(encoding='utf-8')
ROOT = pathlib.Path(__file__).resolve().parent.parent
HOME = pathlib.Path(os.environ['USERPROFILE'])
FN = 'korpa-racun'
API = 'https://api.supabase.com/v1'


def token():
    for f in (HOME / '.forma' / 'supabase-token.txt', HOME / '.tabledata' / 'supabase-token.txt'):
        if f.exists():
            return f.read_text(encoding='utf-8-sig').strip()
    sys.exit('Nema Supabase tokena.')


def ref():
    return json.loads((HOME / '.forma' / 'server.json').read_text(encoding='utf-8'))['ref']


def http(method, url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, method=method, headers={'User-Agent': 'korpa-setup/1.0', **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', 'replace')


def deploy():
    src = (ROOT / 'supabase' / 'functions' / FN / 'index.ts').read_bytes()
    meta = json.dumps({'entrypoint_path': 'index.ts', 'name': FN, 'verify_jwt': False})
    b = '----korpa' + uuid.uuid4().hex
    body = (f'--{b}\r\nContent-Disposition: form-data; name="metadata"\r\n\r\n{meta}\r\n'
            f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="index.ts"\r\n'
            'Content-Type: application/typescript\r\n\r\n').encode() + src + f'\r\n--{b}--\r\n'.encode()
    st, res = http('POST', f'{API}/projects/{ref()}/functions/deploy?slug={FN}', body,
                   {'Authorization': 'Bearer ' + token(), 'Content-Type': f'multipart/form-data; boundary={b}'})
    print('deploy:', st, res[:200])


def test():
    st, res = http('GET', f'https://{ref()}.supabase.co/functions/v1/{FN}?u=https%3A%2F%2Fexample.com')
    print('test:', st, res[:200])


if __name__ == '__main__':
    {'deploy': deploy, 'test': test}[sys.argv[1] if len(sys.argv) > 1 else 'deploy']()
