// Korpa — posrednik za fiskalne račune.
// suf.purs.gov.rs ne dozvoljava čitanje iz pregledača (nema CORS), pa aplikacija pita ovu funkciju.
// Prima SAMO link sa QR koda fiskalnog računa i vraća prodavnicu, vreme, iznos i stavke. Ništa ne čuva.
const ORIGINS = ['https://tr1fa.github.io'];
const RX = /^https:\/\/suf\.purs\.gov\.rs\/v\/?\?vl=[A-Za-z0-9%+\/=_-]{20,4000}$/;

function corsHeaders(origin: string | null): Record<string, string> {
  const ok = !!origin && (ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Vary': 'Origin',
  };
}

Deno.serve(async (req) => {
  const h = corsHeaders(req.headers.get('origin'));
  const out = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: h });

  const u = (new URL(req.url).searchParams.get('u') || '').trim().replace('suf.purs.gov.rs:443/', 'suf.purs.gov.rs/');
  if (!RX.test(u)) return out({ error: 'Ovo nije link sa fiskalnog računa (suf.purs.gov.rs).' }, 400);
  try {
    const r = await fetch(u, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (Korpa)' },
      signal: AbortSignal.timeout(15000),
    });
    const t = await r.text();
    if (!r.ok) return out({ error: `Poreska uprava je vratila grešku ${r.status}.` }, 502);
    // deno-lint-ignore no-explicit-any
    const d: any = JSON.parse(t);
    const q = d.invoiceRequest || {}, s = d.invoiceResult || {};
    const items = (q.items || []).map((i: { name: string; quantity: number; unitPrice: number; totalPrice: number }) =>
      ({ n: i.name, q: i.quantity, p: i.unitPrice, t: i.totalPrice }));
    return out({
      valid: !!d.isValid, shop: q.businessName || '', place: q.locationName || '', city: q.city || '',
      time: s.sdcTime || q.posTime || '', total: s.totalAmount ?? null, number: s.invoiceNumber || '',
      invoiceType: q.invoiceType ?? 0, transactionType: q.transactionType ?? 0,
      items, journal: items.length ? '' : (d.journal || ''),
    });
  } catch (e) {
    return out({ error: 'Račun nije mogao da se učita: ' + (e as Error).message }, 502);
  }
});
