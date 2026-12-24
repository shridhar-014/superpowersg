"""Builds ../layout.html, one self-contained file. Run: python3 build.py"""
import base64, csv, io, json, re, pathlib
from PIL import Image
H = pathlib.Path(__file__).parent; W = H.parents[2] / 'website'
b64 = lambda b, m: f'data:{m};base64,' + base64.b64encode(b).decode()
def jpg(p, w, q):
    im = Image.open(W / p).convert('RGB'); im.thumbnail((w, w)); o = io.BytesIO(); im.save(o, 'JPEG', quality=q, optimize=True, progressive=True); return b64(o.getvalue(), 'image/jpeg')
def png(p):
    im = Image.open(p); im.thumbnail((190, 110)); o = io.BytesIO(); im.save(o, 'WEBP', quality=80); return b64(o.getvalue(), 'image/webp')
rows = list(csv.DictReader(open(W / 'data/shop.csv', encoding='utf-8')))
data = [dict(i=i, c=r['Category'], n=r['Item Name'], b=r['Brand'], p=float(r['Price (INR)']), s=[x for x in (r['Sizes'] or '').split('|') if x], d=(r['Description'] or '').strip()) for i, r in enumerate(rows)]
logo = (W / 'assets/brand/jp-logo.svg').read_text(encoding='utf-8')
logo = re.sub(r'<\?xml.*?\?>|<!--.*?-->|<style.*?</style>', '', logo, flags=re.S).strip().replace('<svg ', '<svg fill="#fff" aria-hidden="true" ', 1)
logo = re.sub(r' (id|class|style|x|y|xml:space|version|xmlns:xlink)="[^"]*"', '', logo)
paths = re.search(r'<svg[^>]*>(.*)</svg>', logo, re.S).group(1)
img = {n: jpg(f'assets/{d}/{n}.jpg', w, q) for n, d, w, q in [('international-1', 'events', 1400, 70), ('international-2', 'events', 620, 70), ('national-games-jharkhand', 'events', 620, 70), ('showcase-1', 'teamwear', 620, 74)]}
names = {'govt-of-jharkhand': 'Government of Jharkhand', 'indian-army': 'Indian Army', 'sail': 'SAIL', 'indian-olympics': 'Indian Olympic Association', 'sai': 'Sports Authority of India', 'jindal-steel': 'Jindal Steel and Power', 'indian-athletics': 'Indian Athletics', 'south-asian-federation': 'South Asian Athletics Federation', 'sajha': 'SAJHA', 'joa': 'Jharkhand Olympic Association', 'khelo-jharkhand': 'Khelo Jharkhand', 'jharkhand-wrestling': 'Jharkhand State Wrestling Association', 'mecon': 'MECON', 'cmpdi': 'CMPDI', 'kiit': 'KIIT'}
logos = [[t, png(W / f'assets/clients/{k}.png')] for k, t in names.items()]
f = lambda n: b64((H / n).read_bytes(), 'font/woff2')
font = f"""@font-face{{font-family:"Anek Latin";font-weight:400 800;font-stretch:75% 125%;src:url({f('anek-latin.woff2')}) format("woff2")}}
@font-face{{font-family:"Anek Latin";font-weight:400 800;font-stretch:75% 125%;src:url({f('anek-rupee.woff2')}) format("woff2");unicode-range:U+20B9}}"""
js = 'const DATA=%s,LOGO=%s,LOGO_PATHS=%s,IMG=%s,LOGOS=%s;\n' % tuple(json.dumps(x).replace('</', '<\\/') for x in (data, logo, paths, img, logos))
html = f"""<!DOCTYPE html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Jaypee Sports layout draft</title><style>{font}
{(H / 'layout.css').read_text(encoding='utf-8')}</style></head><body>
<div class="review" role="navigation" aria-label="Draft pages"><b>Layout draft</b><button data-go="home">Home</button><button data-go="shop">Shop</button><button data-go="product">Product</button><button data-go="kits">Team orders</button><button data-go="plan">Plan and credits</button></div>
<div id="app"></div>
<dialog id="order" aria-label="Your order"><div class="oh"><h2>Your order</h2><button data-close aria-label="Close">×</button></div><div class="ob"></div></dialog>
<dialog id="wa" aria-label="WhatsApp message preview"><div class="wa-h"><span>What reaches you on WhatsApp</span><button data-close aria-label="Close">×</button></div><div class="wa-b"><pre></pre></div><p class="wa-n">Preview only. On the finished site this opens WhatsApp with the message ready to send.</p></dialog>
<script>{js}{(H / 'art.js').read_text(encoding='utf-8')}{(H / 'layout.js').read_text(encoding='utf-8')}</script></body></html>"""
(H.parent / 'layout.html').write_text(html, encoding='utf-8'); print(len(html) // 1024, 'KB', len(data), 'products')
