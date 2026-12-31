#!/usr/bin/env python3
"""Fail on unresolved same-site URLs in static pages, metadata, CSS and indexes.

External servers and dynamic browser actions are intentionally outside this gate.
"""
import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://www.protokolx.com/"
HOSTS = {"www.protokolx.com", "protokolx.com"}
EXCLUDED = {".git", "node_modules", "_site", "dist", "__pycache__"}
CSS_URL = re.compile(r"""url\(\s*["']?([^)"']+)""", re.I)
URL_ATTRS = {"href", "src", "poster", "data-src", "action", "formaction", "data-href"}
SOCIAL_IMAGE = {"og:image", "og:image:secure_url", "og:video", "og:url", "twitter:image", "twitter:url"}
JSON_URL_KEYS = {"url", "href", "link", "path", "image", "imageurl", "sourceurl", "website", "logo",
                 "sameas", "contenturl", "thumbnailurl"}


def page_url(path):
    if path == "index.html":
        return SITE
    return urljoin(SITE, path[:-10] if path.endswith("/index.html") else path)


def json_urls(value, key=""):
    if isinstance(value, dict):
        for k, v in value.items():
            yield from json_urls(v, k.casefold())
    elif isinstance(value, list):
        for item in value:
            yield from json_urls(item, key)
    elif isinstance(value, str) and key in JSON_URL_KEYS and value.startswith(("/", "http://", "https://")):
        yield value


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = []
        self.anchors = set()
        self.base = None
        self.redirect = None
        self.capture = None
        self.buf = []

    def add(self, value, kind):
        if value:
            self.refs.append((value, kind, self.getpos()[0]))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.anchors.add(a["id"])
        if tag == "a" and a.get("name"):
            self.anchors.add(a["name"])
        if tag == "base" and a.get("href"):
            self.base = a["href"]
        for key in URL_ATTRS:
            if key in a and not (tag == "base" or (tag == "form" and key == "action")):
                self.add(a[key], f"{tag}.{key}")
        for key in ("srcset", "data-srcset"):
            if a.get(key) and not a[key].strip().startswith("data:"):
                for item in a[key].split(","):
                    if item.strip():
                        self.add(item.strip().split()[0], f"{tag}.{key}")
        for value in CSS_URL.findall(a.get("style") or ""):
            self.add(value, "CSS")
        if tag == "meta":
            if (a.get("property") or a.get("name") or "").lower() in SOCIAL_IMAGE:
                self.add(a.get("content"), "social metadata")
            if (a.get("http-equiv") or "").lower() == "refresh":
                match = re.search(r"url\s*=\s*(.*)", a.get("content") or "", re.I)
                if match:
                    self.redirect = match.group(1).strip(" \"'")
                    self.add(self.redirect, "redirect")
        if tag == "style" or tag == "script" and a.get("type") == "application/ld+json":
            self.capture, self.buf = tag, []

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_data(self, value):
        if self.capture:
            self.buf.append(value)

    def handle_endtag(self, tag):
        if tag != self.capture:
            return
        s = "".join(self.buf)
        if tag == "style":
            for value in CSS_URL.findall(s):
                self.add(value, "CSS")
        else:
            try:
                for value in json_urls(json.loads(s)):
                    self.add(value, "structured metadata")
            except ValueError:
                pass  # malformed JSON is outside the link gate
        self.capture = None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--tree-manifest", type=Path, help="Optional Git tree JSON for testing an HTML/text-only snapshot")
    args = parser.parse_args()
    if args.tree_manifest:
        paths = {x["path"] for x in json.loads(args.tree_manifest.read_text()) if x["type"] == "blob"}
    else:
        paths = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*")
                 if p.is_file() and not EXCLUDED.intersection(p.relative_to(ROOT).parts)}
    pages, refs = {}, []
    for path in sorted(paths):
        file = ROOT / path
        if path.endswith(".html"):
            p = Page()
            p.feed(file.read_text(encoding="utf-8", errors="replace"))
            pages[path] = p
            b = urljoin(page_url(path), p.base or "")
            refs.extend((path, b, v, k, line) for v, k, line in p.refs)
        elif path.endswith(".css") and file.exists():
            refs.extend((path, urljoin(SITE, path), v, "CSS", 0)
                        for v in CSS_URL.findall(file.read_text(encoding="utf-8")))
        elif path in {"data/site-search.json", "data/peptide-briefs.json", "data/vendor-trust.json"} and file.exists():
            refs.extend((path, SITE, v, "JSON index", 0)
                        for v in json_urls(json.loads(file.read_text(encoding="utf-8"))))
        elif path == "sitemap.xml" and file.exists():
            refs.extend((path, SITE, n.text, "sitemap", 0) for n in ElementTree.parse(file).iter()
                        if n.tag.split("}")[-1] == "loc" and n.text)

    def resolve(path):
        name = unquote(path).lstrip("/")
        choices = [name, name.rstrip("/") + "/index.html"] if name else ["index.html"]
        return next((name for name in choices if name in paths), None)

    problems = set()
    checked = 0
    for path, base, value, kind, line in refs:
        try:
            u = urlsplit(urljoin(base, value.strip()))
        except ValueError:
            continue
        if u.scheme not in {"http", "https"} or u.hostname not in HOSTS:
            continue
        checked += 1
        dest = resolve(u.path)
        if not dest:
            problems.add((path, line, kind, value, "missing path"))
        elif kind == "a.href" and u.fragment and not u.fragment.startswith(":~:") and dest in pages:
            seen = set()
            while dest in pages and pages[dest].redirect and dest not in seen:
                seen.add(dest)
                target = urlsplit(urljoin(page_url(dest), pages[dest].redirect))
                dest = resolve(target.path) if target.hostname in HOSTS else None
            if dest in pages and unquote(u.fragment) not in pages[dest].anchors:
                problems.add((path, line, kind, value, "missing anchor"))
    for path, line, kind, value, error in sorted(problems):
        print(f"{path}:{line} [{kind}] {error}: {value}")
    print(f"{len(pages)} HTML files; {checked} same-site references checked; {len(problems)} broken references.")
    return int(bool(problems))


if __name__ == "__main__":
    sys.exit(main())
