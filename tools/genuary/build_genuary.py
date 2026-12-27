"""Builds the Genuary 2027 section from src/days.json.

Why a build script? Google reads the HTML a page *starts* with. If titles were filled in later by JavaScript,
search engines could miss them. So this script writes 31 finished HTML pages (plus the hub), each with its own
title, description and share tags already inside. Example: day 9 gets
  <title>Genuary 2027 Day 9: Make an instrument | Invent + Discover</title>

Run:  python3 build_genuary.py            -> test build (noindex, no visitor counter)
      python3 build_genuary.py --live     -> live build (indexed, GoatCounter line added)
Output goes to out/genuary-2027/

A day folder src/days/day-NN/ can hold:
  art.js      the artwork (required for a real piece; otherwise the placeholder is used)
  thumb.jpg   the card picture on the hub and the share picture
  panel.html  (optional, added 27 Dec 2026) extra page parts shown under the buttons, e.g. Day 1's measure cards.
              It is pasted into the static HTML, so Google can read it too.
  page.js     (optional) script for those page parts, loaded after the runner.
  page.html   (optional, added 28 Dec 2026) a complete page of its own, for pieces that are not a 2D canvas
              (Day 2 is 3D + AR). The builder only fills in {{ROBOTS}} (noindex on test builds), {{BUILD}} (the stamp)
              and {{GOAT}} (visitor counter on live builds); everything else on that page is written by hand.
"""
import json, os, shutil, sys, html
from datetime import date

LIVE = '--live' in sys.argv
SRC, OUT = 'src', 'out/genuary-2027'
SITE = 'https://inventndiscover.com'
BUILD = 'Build ' + date.today().strftime('%d %b %Y') + (' (live)' if LIVE else ' (test)')
FOOTER = ('Invent + Discover is an educational project. Demos are made for learning and research, not for commercial use. '
          'Names, brands and marks belong to their owners; no affiliation or endorsement is implied. '
          'Third-party assets are credited under their licences.')
MADE = 'Shapes drafted with Gemini, finished in code with Claude, directed and checked by Mohit (MoB).'
GOAT = '<script data-goatcounter="https://inventndiscover.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>'
e = html.escape  # makes text safe inside HTML, e.g. "Sol LeWitt & co" -> "Sol LeWitt &amp; co"

days = json.load(open(f'{SRC}/days.json', encoding='utf-8'))
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
shutil.copytree(f'{SRC}/shared', f'{OUT}/shared')

def head(title, desc, url, img, hide=False):
    # Test builds are always hidden from Google. In a live build, days still on the placeholder
    # stay hidden too (hide=True), so Google never indexes an empty "coming soon" page.
    robots = '<meta name="robots" content="noindex,nofollow">\n' if (not LIVE or hide) else ''
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
{robots}<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{img}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg"><script src="/favicon-pulse.js" defer></script>
<link rel="stylesheet" href="/genuary-2027/shared/genuary.css">
'''

for d in days:
    n = d['n']; nn = f'{n:02d}'; slug = f'day-{nn}'
    url = f'{SITE}/genuary-2027/{slug}/'
    piece = d['title'] or d['prompt'].rstrip('.')
    title = f'Genuary 2027 Day {n}: {piece} | Invent + Discover'
    desc = d['about'] or f'Genuary 2027, day {n} of 31. Prompt: "{d["prompt"]}" A live generative artwork in your browser, made in Mumbai by Invent + Discover.'
    img = f'{SITE}/genuary-2027/{slug}/thumb.jpg'
    folder = f'{OUT}/{slug}'; os.makedirs(folder)
    # the day's own files if they exist, otherwise the placeholder
    own = f'{SRC}/days/{slug}'
    panel, page_js = '', ''
    real = os.path.isdir(own)
    if real:
        shutil.copytree(own, folder, dirs_exist_ok=True, ignore=shutil.ignore_patterns('panel.html', 'page.html'))
        if os.path.exists(f'{own}/page.html'):   # a hand-made page: fill the 3 blanks and move on to the next day
            custom = open(f'{own}/page.html', encoding='utf-8').read()
            custom = (custom.replace('{{ROBOTS}}', '' if LIVE else '<meta name="robots" content="noindex,nofollow">\n')
                            .replace('{{BUILD}}', BUILD).replace('{{GOAT}}', GOAT if LIVE else ''))
            open(f'{folder}/index.html', 'w', encoding='utf-8').write(custom)
            continue
        if os.path.exists(f'{own}/panel.html'): panel = open(f'{own}/panel.html', encoding='utf-8').read()
        if os.path.exists(f'{own}/page.js'): page_js = f'<script src="/genuary-2027/{slug}/page.js"></script>\n'
    else: shutil.copy(f'{SRC}/shared/placeholder-art.js', f'{folder}/art.js')
    # structured data: tells search engines "this is an artwork, part of Genuary 2027"
    ld = json.dumps({"@context": "https://schema.org", "@type": "VisualArtwork", "name": piece,
                     "artMedium": "Generative code (browser)", "creator": {"@type": "Person", "name": "Mohit V. Bhardwaj"},
                     "isPartOf": {"@type": "CreativeWorkSeries", "name": "Genuary 2027"}, "dateCreated": f"2027-01-{nn}", "url": url})
    how = ''.join(f'<li>{e(s)}</li>' for s in d['how']) or '<li>Steps added when the piece goes live.</li>'
    prev = f'<a class="btn" href="/genuary-2027/day-{n-1:02d}/">← Day {n-1}</a>' if n > 1 else '<span></span>'
    nxt = f'<a class="btn" href="/genuary-2027/day-{n+1:02d}/">Day {n+1} →</a>' if n < 31 else '<span></span>'
    extra = f' {e(d["extra"])}' if d['extra'] else ''
    page = head(title, desc, url, img, hide=not real) + f'''<script type="application/ld+json">{ld}</script>
</head>
<body data-day="{n}" data-slug="genuary-2027-{slug}">
<div class="wrap">
  <div class="top"><a href="/genuary-2027/">← Genuary 2027 · all 31 days</a><span class="chip {d['tab']}">{d['tab']} · {e(d.get('slot',''))}</span></div>
  <div class="daynum">DAY {n} OF 31 · {date(2027,1,n).strftime('%a').upper()} {n} JAN 2027</div>
  <h1>{e(piece)}</h1>
  <p class="prompt">Piece by <b>Mohit V. Bhardwaj</b> · <a href="https://genuary.art/themes" rel="noopener">Genuary 2027</a> prompt by {e(d['credit'])}: <b>“{e(d['prompt'])}”</b>{extra}</p>
  <div class="stage"><canvas aria-label="Generative artwork for Genuary 2027 day {n}"></canvas></div>
  <div class="controls"><button id="pause">Pause</button><button id="save">Save PNG</button><button id="full">Full screen</button></div>
{panel}  <section><h2>About this piece</h2><p>{e(d['about']) or 'Coming on ' + str(n) + ' January 2027, ' + d.get('opens','12:30') + ' IST.'}</p></section>
  <section><h2>How it's made</h2><ol>{how}</ol></section>
  <p class="made">{MADE}</p>
  <div class="nav">{prev}{nxt}</div>
  <footer>Genuary is a month of daily creative-coding prompts at <a href="https://genuary.art">genuary.art</a>. Prompt credit: {e(d['credit'])}.<br>{FOOTER}<br><span class="stamp">{BUILD}</span></footer>
</div>
<script src="/genuary-2027/{slug}/art.js"></script>
<script src="/genuary-2027/shared/runner.js"></script>
{page_js}{GOAT if LIVE else ''}
</body>
</html>
'''
    open(f'{folder}/index.html', 'w', encoding='utf-8').write(page)

# ---------- Hub page: all 31 days in the static HTML (searchable); JavaScript only adds the lock / "today" state ----------
cards = ''
for d in days:
    n = d['n']; slug = f'day-{n:02d}'
    has_thumb = os.path.exists(f'{SRC}/days/{slug}/thumb.jpg')
    thumb = f'<img src="/genuary-2027/{slug}/thumb.jpg" alt="" loading="lazy">' if has_thumb else str(n)
    cards += (f'<a class="card" href="/genuary-2027/{slug}/" data-day="{n}" data-opens="{d.get("opens","12:30")}" data-tab="{d["tab"]}">'
              f'<div class="thumb">{thumb}</div><div class="meta"><span class="chip {d["tab"]}">{d["tab"]}</span> <small>{date(2027,1,n).strftime("%a")} · {e(d.get("slot",""))}</small>'
              f'<span class="p">Day {n} · {e((d["title"] or d["prompt"]).rstrip("."))}</span><span class="when"></span></div></a>\n')
hub = head('Genuary 2027 · 31 days of generative art | Invent + Discover',
           'All 31 Genuary 2027 prompts as live browser artworks, one a day from Mumbai: Invent, Discover, Learn and Tools pieces by Invent + Discover.',
           f'{SITE}/genuary-2027/', f'{SITE}/genuary-2027/cover.jpg') + f'''</head>
<body>
<div class="wrap">
  <div class="top"><a href="/">← Invent + Discover</a><span class="stamp">{BUILD}</span></div>
  <h1>Genuary 2027</h1>
  <p class="prompt">31 daily prompts from <a href="https://genuary.art/themes">genuary.art</a>, one live artwork a day, made in Mumbai.
  Each piece belongs to one of our sections: <b>Invent</b> (experiments), <b>Discover</b> (Mumbai and crafts), <b>Learn</b> (how it works) and <b>Tools</b> (use it on your own photo or idea).</p>
  <div class="banner" id="banner">Genuary 2027</div>
  <div class="filters">
    <button class="on" data-f="All">All</button><button data-f="Invent">Invent</button><button data-f="Discover">Discover</button>
    <button data-f="Learn">Learn</button><button data-f="Tools">Tools</button>
  </div>
  <div class="grid">
{cards}  </div>
  <footer>Prompts by the Genuary 2027 contributors, credited on each day's page. {FOOTER}</footer>
</div>
<script>
// Which days are open? A day opens at 12:30 IST on its date (the site's go-live rule), unless days.json gives
// it another time in "opens" (Day 1: 16:00). Example: Day 9 opens at 2027-01-09T12:30:00+05:30.
// Before that its card is dimmed and says when it opens.
const now = new Date(new URLSearchParams(location.search).get('now') || Date.now());   // ?now=2027-01-09T13:00:00+05:30 to preview a date
const opens = (n, hm) => new Date(`2027-01-${{String(n).padStart(2,'0')}}T${{hm}}:00+05:30`);
let today = 0;
document.querySelectorAll('.card').forEach(c => {{
  const n = +c.dataset.day, hm = c.dataset.opens || '12:30';
  const label = hm === '16:00' ? '4 PM' : hm;
  if (now < opens(n, hm)) {{ c.classList.add('locked'); c.querySelector('.when').textContent = `Opens ${{n}} Jan, ${{label}} IST`; }}
  else today = n;
}});
if (today) {{ document.querySelector(`.card[data-day="${{today}}"]`).classList.add('today');
  document.getElementById('banner').textContent = `Genuary 2027 · Day ${{today}} of 31`; }}
else document.getElementById('banner').textContent = 'Genuary 2027 · starts 1 Jan, 4 PM IST';
// Section filter: show only cards from one tab
document.querySelectorAll('.filters button').forEach(b => b.onclick = () => {{
  document.querySelectorAll('.filters button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.card').forEach(c => c.style.display = (b.dataset.f === 'All' || c.dataset.tab === b.dataset.f) ? '' : 'none');
}});
</script>
{GOAT if LIVE else ''}
</body>
</html>
'''
open(f'{OUT}/index.html', 'w', encoding='utf-8').write(hub)
# sitemap lines to paste into the site's sitemap
open('out/genuary-sitemap.txt', 'w').write('\n'.join([f'{SITE}/genuary-2027/'] + [f'{SITE}/genuary-2027/day-{d["n"]:02d}/' for d in days]) + '\n')
print('built', len(days), 'day pages +hub ->', OUT, '| live' if LIVE else '| test')
