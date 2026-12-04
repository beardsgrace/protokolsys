'use strict';

(() => {
  const input = document.getElementById('search-input');
  const form = document.getElementById('search-form');
  const list = document.getElementById('search-results');
  const status = document.getElementById('search-status');
  const stopWords = new Set(['a', 'an', 'and', 'for', 'the', 'to', 'of', 'is', 'how', 'on', 'in']);
  const normalize = value => String(value || '').normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = value => normalize(value).split(' ').filter(Boolean);
  const safePath = value => typeof value === 'string' && /^\/(?:[a-z0-9_-]+\/)*(?:[a-z0-9_-]+\.html)?$/i.test(value);
  const rankTerms = (term, tokens) => (
    tokens.some(word => word === term) ? 1 :
    term.length >= 3 && tokens.some(word => word.startsWith(term) ||
      word === term + 's' || term === word + 's') ? .68 : 0
  );

  function prepare(entry) {
    const title = normalize(entry.title);
    const slug = entry.url.replace(/\.html$/, '');
    return {
      ...entry, searchTitle: title, titleWords: words(title), words: words(slug),
      otherWords: words([entry.summary, entry.headings, entry.kind].join(' ')),
      compactTitle: title.replaceAll(' ', ''), compactSlug: normalize(slug).replaceAll(' ', ''),
    };
  }

  function score(entry, terms, phrase) {
    let total = 0;
    for (const term of terms) {
      const compact = term.length >= 4 && /[a-z]/.test(term) && /\d/.test(term);
      const match = Math.max(
        10 * rankTerms(term, entry.titleWords),
        6 * rankTerms(term, entry.words),
        2 * rankTerms(term, entry.otherWords),
        compact && entry.compactTitle.includes(term) ? 7 : 0,
        compact && entry.compactSlug.includes(term) ? 5 : 0,
      );
      if (!match) return 0;
      total += match;
    }
    if (entry.searchTitle === phrase) total += 20;
    else if (entry.searchTitle.startsWith(phrase + ' ')) total += 12;
    else if (entry.searchTitle.includes(phrase)) total += 7;
    if (entry.url === '/tracker/' || entry.url === '/calculator/') {
      if (terms.length === 1 && ['tracker', 'calculator'].includes(terms[0])) total += 9;
    }
    return total;
  }

  async function read(path, timeout = 5000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(path, { signal: controller.signal, credentials: 'same-origin', redirect: 'error' });
      if (!response.ok) throw new Error('Index request failed');
      return path.endsWith('.json') ? await response.json() : await response.text();
    } finally {
      clearTimeout(timer);
    }
  }

  // The sitemap supplies lightweight entries for newly published URLs until the richer index is rebuilt.
  function sitemapEntries(xml, known) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return [...doc.getElementsByTagNameNS('*', 'loc')].flatMap(node => {
      let url;
      try { url = new URL(node.textContent.trim()); } catch { return []; }
      const path = url.pathname;
      if (url.protocol !== 'https:' || url.hostname !== 'www.protokolx.com' || url.port ||
          url.search || url.hash || !safePath(path) || known.has(path) ||
          ['/', '/search.html', '/vendors/axon.html'].includes(path)) return [];
      known.add(path);
      const slug = path.replace(/\/$|\.html$/g, '').split('/').at(-1);
      const title = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
      const kind = path.startsWith('/blog/') ? 'Article' : path.startsWith('/vendors/') ? 'Vendor' :
        /^\/(calculator|tracker|tools)([/.]|$)/.test(path) ? 'Tool' : 'Page';
      return [{ url: path, title, kind, summary: '' }];
    });
  }

  let entries;
  let indexPromise;
  let pending = false;
  let error = false;

  function load() {
    if (indexPromise) return indexPromise;
    pending = true;
    error = false;
    indexPromise = Promise.allSettled([read('/data/site-search.json'), read('/sitemap.xml')]).then(([raw, sitemap]) => {
      const known = new Set();
      const index = (raw.status === 'fulfilled' && Array.isArray(raw.value) ? raw.value : []).filter(entry => {
        if (!entry || !safePath(entry.url) || !entry.title || known.has(entry.url)) return false;
        known.add(entry.url);
        return true;
      });
      if (sitemap.status === 'fulfilled') index.push(...sitemapEntries(sitemap.value, known));
      entries = index.map(prepare);
      error = entries.length === 0;
      if (error) indexPromise = undefined;
      pending = false;
      render();
    });
    return indexPromise;
  }

  function render() {
    list.replaceChildren();
    const phrase = normalize(input.value);
    if (!phrase) {
      status.textContent = input.value.trim() ? 'Enter a word or number to search.' : '';
      return;
    }
    if (pending) {
      status.textContent = 'Loading the search index…';
      return;
    }
    if (error) {
      status.textContent = 'The search index is unavailable. Select Search to try again.';
      return;
    }
    if (!entries) return;
    const meaningful = words(phrase).filter(term => !stopWords.has(term));
    const terms = [...new Set(meaningful.length ? meaningful : words(phrase))];
    const results = entries.map(entry => ({ entry, weight: score(entry, terms, phrase) }))
      .filter(result => result.weight > 0)
      .sort((a, b) => b.weight - a.weight || a.entry.title.localeCompare(b.entry.title));
    status.textContent = results.length ?
      String(results.length) + (results.length === 1 ? ' result' : ' results') :
      'No results. Try a shorter search or a different spelling.';
    for (const { entry } of results) {
      const item = document.createElement('li');
      const heading = document.createElement('h2');
      const link = document.createElement('a');
      link.href = entry.url;
      link.textContent = entry.title;
      heading.append(link);
      const label = document.createElement('p');
      label.className = 'result-kind';
      label.textContent = entry.kind;
      item.append(heading, label);
      if (entry.summary) {
        const summary = document.createElement('p');
        summary.textContent = entry.summary;
        item.append(summary);
      }
      list.append(item);
    }
  }

  let debounce;
  input.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(render, 120);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(debounce);
    if (!entries || error) load();
    render();
  });
  load();
})();
