"""Build the browser-side search index. Run from the repository root."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

ORIGIN = "https://www.protokolx.com"

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = {"title": [], "h1": [], "h2": [], "h3": []}
        self.active = None
        self.meta = {}
        self.canonical = ""
        self.redirect = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in self.parts:
            self.active = tag
        if tag == "meta":
            name = (attrs.get("name") or "").lower()
            if name in ("description", "robots"):
                self.meta[name] = attrs.get("content") or ""
            if (attrs.get("http-equiv") or "").lower() == "refresh":
                self.redirect = True
        if tag == "link" and "canonical" in (attrs.get("rel") or "").lower().split():
            self.canonical = attrs.get("href") or ""

    def handle_endtag(self, tag):
        if tag == self.active:
            self.parts[tag].append(" | ")
            self.active = None

    def handle_data(self, data):
        if self.active:
            self.parts[self.active].append(data)

def clean(value):
    return " ".join(value.split()).strip(" |")

def kind(route):
    if route.startswith("/blog/") and route != "/blog/":
        return "Article"
    if route.startswith(("/vendors/", "/axon/")):
        return "Vendor"
    if route.startswith(("/calculator", "/tracker", "/tools/")):
        return "Tool"
    if route.startswith(("/education", "/pillars", "/systems")):
        return "Education"
    return "Page"

sitemap = {
    urlsplit(node.text).path
    for node in ElementTree.parse("sitemap.xml").findall(".//{*}loc")
    if node.text and urlsplit(node.text).netloc == "www.protokolx.com"
}
entries = []
for path in sorted(Path(".").rglob("*.html")):
    if any(part.startswith(".") for part in path.parts) or path.parts[0] in {"assets", "docs"}:
        continue
    route = "/" + (path.as_posix().removesuffix("index.html") if path.name == "index.html" else path.as_posix())
    data = Metadata()
    data.feed(path.read_text(encoding="utf-8"))
    canonical = urlsplit(urljoin(ORIGIN, data.canonical)) if data.canonical else None
    if data.redirect or "noindex" in data.meta.get("robots", "").lower() or route == "/":
        continue
    if canonical and (canonical.netloc not in {"www.protokolx.com", "protokolx.com"} or canonical.path != route):
        continue
    if not canonical and route not in sitemap:
        continue
    title = clean("".join(data.parts["title"]))
    title = re.sub(r"\s*\|\s*PROTOKOL X(?:\s+Verification Framework)?$", "", title, flags=re.I)
    if not title:
        continue
    headings = clean(" ".join("".join(data.parts[k]) for k in ("h1", "h2", "h3")))[:850]
    entries.append({
        "url": route, "title": title, "kind": kind(route),
        "summary": clean(data.meta.get("description", ""))[:260], "headings": headings,
    })
Path("data/site-search.json").write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"Indexed {len(entries)} public pages")
