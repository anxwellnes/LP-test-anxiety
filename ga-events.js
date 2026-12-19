/* MyAnxietyTest: GA4 custom events. Loaded on every page (defer).
   Safe by design: never throws, never blocks the page, never changes links.
   Events: click (therapy links), bundle_click, quiz_start, quiz_progress, quiz_complete,
           share, page_not_found. (card_download is sent from the download buttons themselves.) */
(function () {
  'use strict';
  function ev(name, params) {
    try {
      if (typeof window.gtag !== 'function') return;
      params = params || {};
      params.transport_type = 'beacon';
      window.gtag('event', name, params);
    } catch (e) {}
  }
  var slug = (location.pathname || '/').replace(/^\/|\/$/g, '') || 'home';
  var entry = '';
  try { entry = (new URLSearchParams(location.search).get('source') || '').slice(0, 60); } catch (e) {}
  function txt(el) { return ((el && el.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function inResult(a) {
    try { return !!a.closest('#results,#result,#resultCard,#resultWrap,#results-section,.results,.result-card'); } catch (e) { return false; }
  }

  /* ---------- click on therapy links, bundle_click on Gumroad links, share ---------- */
  document.addEventListener('click', function (e) {
    try {
      var t = e.target;
      if (!t || !t.closest) return;
      var sh = t.closest('.share-btn');
      if (sh) {
        var m = (sh.className.match(/share-btn-([a-z]+)/) || [])[1] || 'other';
        ev('share', { method: m, content_type: slug.indexOf('articles/') === 0 ? 'article' : 'page', item_id: slug.slice(0, 100) });
        return;
      }
      var a = t.closest('a');
      if (!a || !a.href) return;
      var h = a.href;
      if (h.indexOf('go.online-therapy.com') > -1) {
        ev('click', {
          link_type: 'therapy',
          link_position: (a.dataset && a.dataset.pos) ? String(a.dataset.pos).slice(0, 40) : (inResult(a) ? 'result' : 'page'),
          link_text: txt(a).slice(0, 50),
          page_slug: slug.slice(0, 100),
          entry_source: entry
        });
      } else if (h.indexOf('gumroad.com') > -1) {
        var all = [].slice.call(document.querySelectorAll('a[href*="gumroad.com"]'));
        ev('bundle_click', {
          link_position: 'button_' + (all.indexOf(a) + 1),
          link_text: txt(a).slice(0, 50),
          page_slug: slug.slice(0, 100),
          entry_source: entry
        });
      }
    } catch (x) {}
  }, true);

  /* ---------- 404 ---------- */
  if (window.__is404) {
    ev('page_not_found', { missing_path: (location.pathname || '').slice(0, 100), came_from: (document.referrer || '').slice(0, 100) });
  }

  /* ---------- quizzes: quiz_start (first answer given), quiz_progress (halfway), quiz_complete ---------- */
  var cfg = window.__qz;
  if (cfg && (cfg.render || (cfg.result && cfg.result.length))) {
    var st = { max: -1, started: false, progressed: false, done: false, t0: 0 };
    function reset() { st = { max: -1, started: false, progressed: false, done: false, t0: 0 }; }
    function base() { return { quiz_name: slug, question_count: safeTotal() }; }
    function safeIdx() { try { var i = cfg.idx(); return typeof i === 'number' ? i : null; } catch (e) { return null; } }
    function safeTotal() { try { var n = cfg.total(); return typeof n === 'number' ? n : 0; } catch (e) { return 0; } }
    function sendStart() { if (st.started) return; st.started = true; ev('quiz_start', base()); }
    function onRender() {
      var i = safeIdx(); if (i === null) return;
      if (!st.t0) st.t0 = Date.now();
      if (st.done && i === 0) reset();            /* quiz restarted in the same page view */
      if (!st.t0) st.t0 = Date.now();
      if (i > st.max) st.max = i;
      if (st.max >= 1) sendStart();
      var n = safeTotal();
      if (n && !st.progressed && st.max >= Math.ceil(n / 2)) {
        st.progressed = true;
        var p = base(); p.question_number = st.max + 1; ev('quiz_progress', p);
      }
    }
    function label() {
      var known = ['#domLabel', '#vb-verdict', '#rb-title', '#sr-level', '#vw-verdict', '#split-title', '#sb-bar-label', '#level-tag', '#th-verdict', '#lmc-title', '#reportHeadline', '#rs-verdict', '#result-profile-name', '#nh-tag', '#gaugeTitle', '#vc-verdict', '#sh-title', '#pr-type-name', '#pc-label', '.res-title', '.rh-title', '.result-title', '.result-level', '#resultHeader', '#result-header', '#levelLabel', '.verdict'];
      if (cfg.label) known.unshift(cfg.label);
      for (var q = 0; q < known.length; q++) {
        var el = document.querySelector(known[q]);
        if (el && txt(el)) return txt(el).slice(0, 60);
      }
      var boxes = ['#results', '#results-section', '#resultCard', '#resultWrap', '#result', '#res', '.results'];
      var heads = 'h1,h2';
      for (var b = 0; b < boxes.length; b++) {
        var box = document.querySelector(boxes[b]);
        if (!box) continue;
        var els = box.querySelectorAll(heads);
        for (var k = 0; k < els.length; k++) { var s = txt(els[k]); if (s) return s.slice(0, 60); }
      }
      return '';
    }
    function onResult() {
      if (st.done) return;
      st.done = true; sendStart();
      var p = base();
      if (st.t0) p.duration_sec = Math.round((Date.now() - st.t0) / 1000);
      var d = window.__qzData || {};
      if (d.level != null) p.result_level = String(d.level).slice(0, 40);
      if (d.score != null && isFinite(d.score)) p.score = Number(d.score);
      var l = label(); if (l) p.result_label = l;
      ev('quiz_complete', p);
    }
    function wrap(name, after) {
      var f = window[name];
      if (typeof f !== 'function' || f.__ga) return;
      var w = function () { var r = f.apply(this, arguments); try { after(); } catch (e) {} return r; };
      w.__ga = 1; window[name] = w;
    }
    if (cfg.render) wrap(cfg.render, onRender);
    (cfg.result || []).forEach(function (n) { wrap(n, onResult); });
  }
})();
