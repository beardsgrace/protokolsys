/* Homepage intro typing + "Clarity Over Noise" scroll statement.
   All text stays in the HTML for search engines and screen readers;
   this script only hides it and reveals it. */
(function () {
  var root = document.documentElement;
  window.pxReveal = true;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hero typing (runs once per visit to the page) ---------- */
  var kicker = document.querySelector('.hero-kicker');
  var title = document.querySelector('.hero-title');
  var subtitle = document.querySelector('.hero-subtitle');
  var actions = document.querySelector('.hero-actions');

  function showAll() {
    root.classList.remove('px-reveal');
    if (actions) actions.classList.add('on');
  }

  /* Wrap the text of an element in spans, keeping inner markup like <span> in the title */
  function wrap(el, mode) {
    var cls = mode === 'char' ? 'px-ch' : 'px-wd';
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      var parts = mode === 'char' ? node.textContent.split('') : node.textContent.split(/(\s+)/);
      parts.forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
        var s = document.createElement('span');
        s.className = cls;
        s.setAttribute('aria-hidden', 'true');
        s.textContent = p;
        frag.appendChild(s);
      });
      node.parentNode.replaceChild(frag, node);
    });
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    return Array.prototype.slice.call(el.querySelectorAll('.' + cls));
  }

  function typeHero() {
    if (!kicker || !title || !subtitle || reduce) { showAll(); return; }
    var steps = [
      { el: kicker, mode: 'char', ms: 32, pause: 180 },
      { el: title, mode: 'char', ms: 58, pause: 260 },
      { el: subtitle, mode: 'word', ms: 26, pause: 0 }
    ];
    steps.forEach(function (s) { s.units = wrap(s.el, s.mode); });
    root.classList.add('px-typing');

    var cursor = document.createElement('span');
    cursor.className = 'px-cursor';
    cursor.setAttribute('aria-hidden', 'true');

    var si = 0, ui = 0;
    function next() {
      var s = steps[si];
      if (!s) {
        if (actions) actions.classList.add('on');
        setTimeout(function () { cursor.remove(); }, 1200);
        return;
      }
      if (ui < s.units.length) {
        var u = s.units[ui++];
        u.classList.add('on');
        u.parentNode.insertBefore(cursor, u.nextSibling);
        setTimeout(next, s.ms);
      } else {
        si++; ui = 0;
        setTimeout(next, s.pause);
      }
    }
    next();
  }

  /* ---------- Clarity Over Noise: letters lit by scroll position ---------- */
  function clarity() {
    var band = document.querySelector('.clarity-band');
    var line = document.querySelector('.clarity-line');
    var sub = document.querySelector('.clarity-sub');
    if (!band || !line) return;

    var letters = [];
    line.querySelectorAll('[data-word]').forEach(function (word) {
      var blue = word.hasAttribute('data-blue');
      var text = word.textContent;
      word.textContent = '';
      text.split('').forEach(function (ch) {
        var s = document.createElement('span');
        s.className = 'px-l' + (blue ? ' blue' : '');
        s.textContent = ch;
        word.appendChild(s);
        letters.push(s);
      });
    });

    if (reduce) {
      letters.forEach(function (l) { l.classList.add('lit'); });
      if (sub) sub.classList.add('on');
      return;
    }

    var ticking = false;
    function update() {
      ticking = false;
      /* Starts lighting as the card comes up from the bottom of the screen,
         fully lit by the time it reaches the upper third */
      var r = band.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = (vh * 0.9 - r.top) / (vh * 0.55);
      p = Math.max(0, Math.min(1, p));
      var lit = Math.round(p * letters.length);
      for (var i = 0; i < letters.length; i++) letters[i].classList.toggle('lit', i < lit);
      if (sub) sub.classList.toggle('on', p >= 1);
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  /* Wait until the homepage popups (promo image, deal notice) are closed,
     so the intro types where the visitor can see it */
  function popupOpen() {
    return root.classList.contains('px-home-promo-open') ||
      !!document.querySelector('dialog[open], [role="dialog"][open]');
  }
  function whenClear(fn) {
    if (!popupOpen()) { fn(); return; }
    var done = false;
    var mo = new MutationObserver(function () {
      if (done || popupOpen()) return;
      done = true; mo.disconnect();
      setTimeout(fn, 250);
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'], childList: true });
  }
  function startHero() {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        whenClear(function () { try { typeHero(); } catch (e) { showAll(); } });
      });
    });
  }

  try { clarity(); } catch (e) { /* statement stays fully visible */ }
  if (document.readyState === 'complete') startHero();
  else window.addEventListener('load', startHero);
})();
