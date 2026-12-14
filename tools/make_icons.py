"""Crta ikonicu aplikacije Korpa (korpa sa voćem na tirkiznoj pozadini) -> icons/*.png.
Pokretanje: py tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "icons"
S = 1024  # radna veličina (supersampling)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def background(full_bleed):
    top, bot = (20, 184, 166), (15, 94, 89)
    bg = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(bg)
    for y in range(S):
        d.line([(0, y), (S, y)], fill=lerp(top, bot, y / S))
    glow = Image.new("L", (S, S), 0)
    ImageDraw.Draw(glow).ellipse([S * .45, -S * .35, S * 1.35, S * .55], fill=90)
    bg.paste((94, 234, 212), (0, 0), glow.filter(ImageFilter.GaussianBlur(120)))
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    mask = Image.new("L", (S, S), 0)
    if full_bleed:
        mask.paste(255, (0, 0, S, S))
    else:
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * .23), fill=255)
    img.paste(bg, (0, 0), mask)
    return img


def basket(img, scale):
    d = ImageDraw.Draw(img)
    c = S / 2
    k = scale
    P = lambda x, y: (c + (x - 512) * k, c + (y - 512) * k)
    # drška
    d.arc([*P(300, 170), *P(724, 720)], 192, 348, fill=(255, 255, 255), width=int(44 * k))
    # voće iza korpe
    d.ellipse([*P(380, 330), *P(530, 480)], fill=(250, 204, 21))      # pomorandža / limun
    d.ellipse([*P(500, 300), *P(650, 450)], fill=(239, 68, 68))       # jabuka
    d.ellipse([*P(560, 300), *P(600, 340)], fill=(252, 165, 165))
    d.polygon([P(574, 300), P(610, 262), P(624, 280)], fill=(34, 197, 94))  # list
    d.ellipse([*P(610, 360), *P(720, 470)], fill=(249, 115, 22))
    # obod i telo korpe
    d.rounded_rectangle([*P(250, 440), *P(774, 520)], radius=int(26 * k), fill=(255, 255, 255))
    d.polygon([P(290, 530), P(734, 530), P(680, 790), P(344, 790)], fill=(255, 255, 255))
    for x in (390, 462, 534, 606):
        d.rounded_rectangle([*P(x + 4, 575), *P(x + 34, 745)], radius=int(15 * k), fill=(15, 118, 110))
    return img


def make(size, name, full_bleed=False, scale=1.0):
    img = basket(background(full_bleed), scale)
    img = img.resize((size, size), Image.LANCZOS)
    if name == "apple-touch-icon.png":  # iOS sam zaobljava ivice, bez providnosti
        flat = Image.new("RGB", img.size, (15, 118, 110))
        flat.paste(img, (0, 0), img)
        img = flat
    img.save(OUT / name)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    make(192, "icon-192.png")
    make(512, "icon-512.png")
    make(180, "apple-touch-icon.png", full_bleed=True, scale=.92)
    make(512, "icon-maskable-512.png", full_bleed=True, scale=.74)
    print("Ikonice su u", OUT)
