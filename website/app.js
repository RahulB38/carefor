(function () {
  var D = window.CF, root = document.documentElement, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var byId = {}; D.meds.forEach(function (m) { byId[m.id] = m; });
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var lang = function () { return root.dataset.lang; }, L = function (en, hi) { return lang() === 'hi' ? hi : en; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ST = { in: ['In stock', 'मौजूद है'], low: ['Few left', 'थोड़ी बची है'], out: ['Out of stock', 'अभी नहीं है'] };
  var money = function (n) { return '₹' + n.toLocaleString('en-IN'); };

  /* ---------- search: English, Hindi, Hinglish, small spelling mistakes ---------- */
  var norm = function (s) { return String(s).toLowerCase().normalize('NFC').replace(/\u093c/g, '').replace(/[ँं]/g, 'ं').replace(/ph/g, 'f').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim(); };
  D.meds.forEach(function (m) {
    var c = D.cats[m.cat];
    m.names = norm(m.en + ' ' + m.hi + ' ' + m.k).split(' ');
    m.rest = norm(m.salt + ' ' + c.en + ' ' + c.hi + ' ' + c.k).split(' ');
  });
  function near(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false;
    var p = []; for (var j = 0; j <= b.length; j++) p[j] = j;
    for (var i = 1; i <= a.length; i++) { var q = [i], low = i; for (j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (q[j] < low) low = q[j]; } if (low > max) return false; p = q; }
    return p[b.length] <= max;
  }
  function wordScore(w, list, base) {
    var best = 0;
    list.forEach(function (x) { if (!x) return; if (x === w) best = Math.max(best, base + 3); else if (x.indexOf(w) === 0) best = Math.max(best, base + 2); });
    return best;
  }
  function fuzzyScore(w, list) {
    if (w.length < 5) return 0; var max = w.length > 7 ? 2 : 1;
    return list.some(function (x) { return x.length > 3 && (near(w, x, max) || (x.length > w.length && near(w, x.slice(0, w.length), 1))); }) ? 1 : 0;
  }
  function search(q) {
    var ws = norm(q).split(' ').filter(Boolean); if (!ws.length) return D.meds.slice();
    var run = function (fuzzy) {
      var out = [];
      D.meds.forEach(function (m, i) {
        var total = 0;
        for (var k = 0; k < ws.length; k++) { var s = Math.max(wordScore(ws[k], m.names, 4), wordScore(ws[k], m.rest, 2)); if (!s && fuzzy) s = Math.max(fuzzyScore(ws[k], m.names), fuzzyScore(ws[k], m.rest)); if (!s) return; total += s; }
        out.push([total, m.st === 'out' ? 1 : 0, i, m]);
      });
      return out.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[3]; });
    };
    var r = run(false); return r.length ? r : run(true);
  }

  /* ---------- toast ---------- */
  var toastEl = $('.toast'), timer;
  function toast(s) { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(timer); timer = setTimeout(function () { toastEl.classList.remove('on'); }, 3200); }

  /* ---------- list (parchi) ---------- */
  var list = {}; 
  function load() { list = {}; try { var o = JSON.parse(store.get('cf-list') || '{}'); Object.keys(o).forEach(function (k) { if (byId[k] && o[k] > 0) list[k] = Math.min(99, Math.floor(o[k])); }); } catch (e) {} }
  load();
  var slip = $('#slip'), body = $('[data-slip-body]');
  function waUrl(text) { return 'https://wa.me/' + D.wa + '?text=' + encodeURIComponent(text); }
  function message() {
    var ids = Object.keys(list), rx = ids.some(function (i) { return byId[i].rx; });
    return L('Hello CareFor, please check if you have these:', 'नमस्ते CareFor, कृपया बताइए ये दवाइयाँ हैं क्या:') + '\n\n' + ids.map(function (i, n) { var m = byId[i]; return (n + 1) + '. ' + m.en + ' (' + m.pack + ') x ' + list[i]; }).join('\n') + (rx ? '\n\n' + L('I will share the prescription here.', 'पर्चे की फ़ोटो इसी चैट में मिलेगी।') : '');
  }
  function save() { store.set('cf-list', JSON.stringify(list)); paint(); }
  function paint() {
    var ids = Object.keys(list);
    $$('[data-count]').forEach(function (e) { e.textContent = ids.length; e.hidden = !ids.length; });
    $$('[data-add]').forEach(function (e) { e.setAttribute('aria-pressed', !!list[e.dataset.add]); });
    if (!ids.length) { body.innerHTML = '<div class="slip-none"><p>' + L('Your list is empty. Add a medicine and it will show up here.', 'पर्ची अभी खाली है। कोई दवा जोड़िए, वह यहाँ दिखेगी।') + '</p><a class="btn green" href="medicines.html">' + L('Find medicines', 'दवा खोजें') + '</a></div>'; return; }
    var total = 0, rx = false, out = false;
    var rows = ids.map(function (i) { var m = byId[i], q = list[i], n = L(m.en, m.hi); total += m.mrp * q; rx = rx || m.rx; out = out || m.st === 'out';
      return '<li class="' + (m.rx ? 'rx' : '') + '"><div><b>' + esc(n) + '</b><small>' + esc(m.pack) + ', ' + money(m.mrp) + (m.st === 'out' ? ', ' + L(ST.out[0], ST.out[1]) : '') + '</small></div><div class="qty"><button type="button" data-q="-1" data-i="' + i + '" aria-label="' + esc(L('Less ', 'कम करें ') + n) + '">−</button><span>' + q + '</span><button type="button" data-q="1" data-i="' + i + '" aria-label="' + esc(L('More ', 'बढ़ाएँ ') + n) + '">+</button></div></li>'; }).join('');
    body.innerHTML = '<ul class="slip-ul">' + rows + '</ul><p class="slip-sum"><span>' + L('Total at MRP', 'MRP पर कुल') + '</span><b>' + money(total) + '</b></p>' +
      (rx ? '<p class="slip-rx">' + L('Some of these need a prescription. Attach its photo in the same chat.', 'इनमें से कुछ के लिए पर्चा ज़रूरी है। उसी चैट में फ़ोटो लगा दें।') + '</p>' : '') +
      (out ? '<p class="slip-out">' + L('Something here is out of stock. We will tell you if we can get it.', 'इनमें से कोई दवा अभी नहीं है। मँगवा सकते हैं या नहीं, हम बता देंगे।') + '</p>' : '') +
      '<a class="btn green full" target="_blank" rel="noopener" href="' + esc(waUrl(message())) + '">' + L('Send on WhatsApp', 'WhatsApp पर भेजें') + '</a><button type="button" class="link" data-clear>' + L('Clear the list', 'पर्ची मिटाएँ') + '</button>';
  }
  function toggle(id) {
    var m = byId[id]; if (!m) return; var n = L(m.en, m.hi);
    if (list[id]) { delete list[id]; toast(L(n + ' removed from your list', n + ' पर्ची से हटाई गई')); } else { list[id] = 1; toast(L(n + ' added to your list', n + ' पर्ची में जोड़ी गई')); }
    save();
  }
  slip.addEventListener('click', function (e) { if (e.target === slip) slip.close(); });
  window.addEventListener('storage', function (e) { if (e.key === 'cf-list') { load(); paint(); } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { load(); paint(); } });

  /* ---------- open now, in India time ---------- */
  function openNow() {
    var d = new Date(Date.now() + 330 * 60000), h = d.getUTCHours(), open = h >= D.opens && h < D.closes, a = D.opens % 12 || 12, c = D.closes % 12 || 12;
    $$('[data-open-now]').forEach(function (e) { e.className = open ? 'is-open' : 'is-shut'; e.textContent = open ? L('Open now, till ' + c + ' PM', 'अभी खुला है, रात ' + c + ' बजे तक') : L('Closed now, opens at ' + a + ' AM', 'अभी बंद है, सुबह ' + a + ' बजे खुलेगा'); });
  }

  /* ---------- medicines page ---------- */
  var mq = $('#mq'), cat = '', refresh = function () {};
  if (mq) {
    var ul = $('.meds'), rowsById = {}, none = $('[data-none]'), only = $('[data-instock]'), p = new URLSearchParams(location.search);
    $$('.med', ul).forEach(function (r) { rowsById[r.dataset.id] = r; });
    mq.value = p.get('q') || ''; if (D.cats[p.get('cat')]) cat = p.get('cat');
    refresh = function () {
      var found = search(mq.value).filter(function (m) { return (!cat || m.cat === cat) && !(only.checked && m.st === 'out'); }), show = {};
      found.forEach(function (m) { show[m.id] = 1; ul.appendChild(rowsById[m.id]); });
      Object.keys(rowsById).forEach(function (k) { rowsById[k].hidden = !show[k]; });
      var c = cat ? D.cats[cat] : null, n = found.length;
      $('[data-res]').textContent = L(n + (n === 1 ? ' medicine' : ' medicines') + (c ? ' in ' + c.en : ''), (c ? c.hi + ': ' : '') + n + (n === 1 ? ' दवा' : ' दवाइयाँ'));
      none.hidden = n > 0; ul.hidden = !n;
      $$('[data-cat-btn]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.catBtn === cat); });
      var s = new URLSearchParams(); if (mq.value.trim()) s.set('q', mq.value.trim()); if (cat) s.set('cat', cat);
      try { history.replaceState(null, '', location.pathname + (s.toString() ? '?' + s : '')); } catch (e) {}
    };
    mq.addEventListener('input', function () { if (cat && mq.value) cat = ''; refresh(); }); only.addEventListener('change', refresh);
    $('[data-list-form]').addEventListener('submit', function (e) { e.preventDefault(); mq.blur(); });
    $$('[data-cat-btn]').forEach(function (b) { b.addEventListener('click', function () { cat = b.dataset.catBtn; refresh(); }); });
  }

  /* ---------- home search ---------- */
  var q = $('#q'), box = $('#q-list'), active = -1;
  function hint() {
    if (!q) return; active = -1; q.removeAttribute('aria-activedescendant');
    if (!q.value.trim()) { box.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
    var all = search(q.value), r = all.slice(0, 5);
    box.innerHTML = r.map(function (m, i) { return '<div class="opt' + (m.rx ? ' rx' : '') + '" role="option" id="o' + i + '" data-add="' + m.id + '" aria-selected="false" aria-pressed="' + !!list[m.id] + '"><span><b>' + esc(L(m.en, m.hi)) + '</b><small>' + esc(m.pack) + ', ' + money(m.mrp) + '</small></span><span class="st ' + m.st + '">' + L(ST[m.st][0], ST[m.st][1]) + '</span><span class="plus" aria-hidden="true"></span></div>'; }).join('') +
      (r.length ? '<a class="more" href="medicines.html?q=' + encodeURIComponent(q.value.trim()) + '">' + L('See ' + (all.length > 1 ? 'all ' + all.length + ' results' : 'the full details'), all.length > 1 ? 'सभी ' + all.length + ' दवाइयाँ देखें' : 'पूरी जानकारी देखें') + '</a>'
        : '<a class="more" target="_blank" rel="noopener" href="' + esc(waUrl(L('Hello CareFor, do you have: ', 'नमस्ते CareFor, क्या यह दवा है: ') + q.value.trim())) + '">' + L('Not on our list. Ask us on WhatsApp', 'सूची में नहीं है। WhatsApp पर पूछिए') + '</a>');
    box.hidden = false; q.setAttribute('aria-expanded', 'true');
  }
  if (q) {
    q.addEventListener('input', hint); q.addEventListener('focus', hint);
    q.addEventListener('keydown', function (e) {
      var o = $$('.opt', box); if (e.key === 'Escape') { box.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
      if (box.hidden || !o.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; o.forEach(function (x, i) { x.setAttribute('aria-selected', i === active); }); q.setAttribute('aria-activedescendant', 'o' + active); }
      else if (e.key === 'Enter' && active > -1) { e.preventDefault(); toggle(o[active].dataset.add); }
    });
    $$('[data-try]').forEach(function (b) { b.addEventListener('click', function () { q.value = b.dataset.try; q.focus(); hint(); }); });
    document.addEventListener('click', function (e) { if (!e.target.closest('[data-finder],[data-try]')) { box.hidden = true; q.setAttribute('aria-expanded', 'false'); } });
  }

  /* ---------- shelf tabs ---------- */
  var tabs = $$('[role=tab]');
  function pick(i, focus) { tabs.forEach(function (x, n) { x.setAttribute('aria-selected', n === i); x.tabIndex = n === i ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = n !== i; }); if (focus) tabs[i].focus(); var tl = tabs[i].parentNode; tl.scrollLeft = tabs[i].offsetLeft - tl.offsetLeft - 20; }
  tabs.forEach(function (x, i) { x.addEventListener('click', function () { pick(i); }); x.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') pick((i + 1) % tabs.length, true); if (e.key === 'ArrowLeft') pick((i + tabs.length - 1) % tabs.length, true); }); });

  /* ---------- clicks ---------- */
  var menu = $('.menu');
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-add],[data-open-list],[data-close-list],[data-q],[data-clear],[data-lang-btn],[data-call],[data-wa],.menu'); if (!el) return;
    if (el.dataset.add) toggle(el.dataset.add);
    else if ('openList' in el.dataset) { paint(); slip.showModal(); }
    else if ('closeList' in el.dataset) slip.close();
    else if (el.dataset.q) { var i = el.dataset.i, dir = el.dataset.q; list[i] = Math.min(99, (list[i] || 0) + Number(dir)); if (list[i] < 1) delete list[i]; save(); var again = $('[data-i="' + i + '"][data-q="' + dir + '"]', body) || $('[data-close-list]'); again.focus(); }
    else if ('clear' in el.dataset) { list = {}; save(); }
    else if ('langBtn' in el.dataset) { setLang(lang() === 'hi' ? 'en' : 'hi'); }
    else if ('call' in el.dataset) { if (!D.phone) { e.preventDefault(); toast(L('Demo: on a real shop’s website, this calls the shop.', 'डेमो: असली दुकान की वेबसाइट पर इससे सीधे फ़ोन लगेगा।')); } }
    else if ('wa' in el.dataset) el.href = waUrl(mq && mq.value.trim() ? L('Hello CareFor, do you have: ', 'नमस्ते CareFor, क्या यह दवा है: ') + mq.value.trim() : L('Hello CareFor, I want to ask about a medicine.', 'नमस्ते CareFor, मुझे एक दवा के बारे में पूछना है।'));
    else if (el === menu) { var o = document.body.classList.toggle('nav-open'); menu.setAttribute('aria-expanded', o); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { document.body.classList.remove('nav-open'); menu.setAttribute('aria-expanded', 'false'); menu.focus(); } });

  function setLang(l) {
    root.dataset.lang = l; root.lang = l; store.set('cf-lang', l);
    document.title = document.body.dataset[l === 'hi' ? 'titleHi' : 'titleEn'];
    $$('[data-ph-en]').forEach(function (e) { e.placeholder = e.dataset[l === 'hi' ? 'phHi' : 'phEn']; });
    paint(); openNow(); refresh(); if (box && !box.hidden) hint();
  }
  setLang(lang()); setInterval(openNow, 60000);
  window.CFsearch = search;
})();
