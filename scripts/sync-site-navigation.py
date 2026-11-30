"""Generate the shared, crawlable navigation in static pages. Run from the repo root."""
import re
from pathlib import Path

PRIMARY = [
    ("Home", "/"), ("Vendors", "/vendors/"), ("Trust Index", "/trust-index.html"),
    ("Calculator", "/calculator.html"), ("Tracker", "https://protokolx-tracker2.netlify.app/"),
    ("Supplies", "/supplies.html"), ("Education", "/education.html"),
]
SECONDARY = [
    ("Systems Blueprint", "/systems.html"), ("Research Pathway", "/#research-pathway"),
    ("Blog", "/blog/"), ("About", "/about.html"), ("Contact", "mailto:info@protokolx.com"),
    ("Legal", "/legal.html"),
]
BLOCK = re.compile(r'<!-- shared-site-nav:start -->.*?<!-- shared-site-nav:end -->', re.S)
OLD = re.compile(r'<nav\b[^>]*aria-label="Primary navigation"[^>]*>.*?</nav>', re.S)
PROFILE_NAV = re.compile(r'<div class="nav-actions">.*?</div>', re.S)
STYLESHEET = '<link rel="stylesheet" href="/css/site-navigation.css" />'

def render(route):
    def links(items):
        return "\n      ".join(
            f'<a href="{url}"' + (' aria-current="page"' if url == route else '') + f'>{label}</a>'
            for label, url in items
        )
    return f'''<!-- shared-site-nav:start -->
<nav class="px-site-nav" aria-label="Primary navigation">
  <div class="px-nav-primary">
      {links(PRIMARY)}
  </div>
  <details class="px-nav-more">
    <summary>More</summary>
    <div class="px-nav-secondary">
      {links(SECONDARY)}
    </div>
  </details>
</nav>
<!-- shared-site-nav:end -->'''

def sync(path):
    source = path.read_text()
    if re.search(r'http-equiv=["\']refresh', source, re.I):
        return
    route = "/" + path.as_posix().removesuffix("index.html")
    nav = render(route)
    if BLOCK.search(source):
        source = BLOCK.sub(lambda _: nav, source, count=1)
    elif OLD.search(source):
        source = OLD.sub(lambda _: nav, source, count=1)
    elif PROFILE_NAV.search(source):
        source = PROFILE_NAV.sub(lambda _: nav, source, count=1)
    elif path.parent.name in ("blog", "vendors", "education", "pillars") or path.name == "calculator.html":
        source = re.sub(r'<body\b[^>]*>', lambda m: m[0] + "\n" + nav, source, count=1)
    else:
        return
    if STYLESHEET not in source:
        source = re.sub(r'</head>', lambda m: STYLESHEET + "\n" + m[0], source, count=1, flags=re.I)
    path.write_text(source)

for path in sorted(Path(".").rglob("*.html")):
    if len(path.parts) <= 2:
        sync(path)
