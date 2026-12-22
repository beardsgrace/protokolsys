#!/usr/bin/env python3
"""Static first-pass compliance gate. Manual tests and licensed evidence still required."""
from html.parser import HTMLParser
from pathlib import Path
import re, sys

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.errors=[]; self.ids=set(); self.skips=[]; self.controls=False; self.bundle=False; self.main=False; self.redirect=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='meta' and a.get('http-equiv','').lower()=='refresh': self.redirect=True
        if a.get('id'): self.ids.add(a['id'])
        if tag=='main' or a.get('role')=='main': self.main=True
        if tag=='a' and (a.get('class','').find('skip')>=0) and a.get('href','').startswith('#'): self.skips.append(a['href'][1:])
        if 'data-wc-settings' in a: self.controls=True
        if tag=='img' and 'alt' not in a: self.errors.append('img missing alt')
        if tag=='script':
            src=a.get('src','')
            if 'site-compliance.js' in src: self.bundle=True
            if 'googletagmanager.com/gtag/js' in src or 'unpkg.com/@elevenlabs/convai-widget-embed' in src: self.errors.append('uncontrolled third-party script')
        if tag=='elevenlabs-convai': self.errors.append('chat loaded before affirmative activation')
    def handle_startendtag(self, tag, attrs): self.handle_starttag(tag, attrs)

root=Path(__file__).resolve().parent.parent
issues=[]; checked=0
for path in sorted(root.rglob('*.html')):
    if any(x in path.parts for x in ('.git','node_modules','_site','dist')): continue
    raw=path.read_text(encoding='utf-8',errors='replace')
    # Exact, non-content Search Console verification token; preserve it byte-for-byte.
    if re.fullmatch(r'google-site-verification: '+re.escape(path.name),raw.strip()) and re.fullmatch(r'google[0-9a-f]+\.html',path.name): continue
    p=Page()
    try: p.feed(raw)
    except Exception as exc: issues.append((path, f'parse: {exc}')); continue
    if p.redirect: continue
    checked+=1
    if not p.bundle: p.errors.append('shared compliance script missing')
    if not p.controls: p.errors.append('privacy choices control missing')
    if not p.main: p.errors.append('main landmark missing')
    if not p.skips or not any(s in p.ids for s in p.skips): p.errors.append('valid skip link missing')
    if re.search(r"gtag\s*\(\s*['\"]config['\"]",raw,re.I): p.errors.append('inline analytics configuration')
    for error in p.errors: issues.append((path.relative_to(root),error))
for path,error in issues: print(f'{path}: {error}')
print(f'{checked} content pages checked; {len(issues)} static issues. Manual checks still required.')
sys.exit(bool(issues))
