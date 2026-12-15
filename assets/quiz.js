// Motor de los cuestionarios: elegir una opción → hoja de retroalimentación con la cita → Continuar.
// Cada página define window.QUIZ = { id, title, questions: [{q, ref, ch, o, c, src, quote, note}] }
(function () {
  const QUIZ = window.QUIZ;
  const $ = id => document.getElementById(id);
  const ICON = {
    check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
    bulb: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>'
  };

  let sheetToken = 0;
  let deck = [], i = 0, chosen = null, checked = false, score = 0, missed = [], streak = 0, best = 0, perCh = {};

  function shuffle(a) {
    a = a.slice();
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [a[k], a[j]] = [a[j], a[k]];
    }
    return a;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function sourceBox(q) {
    const box = el('div', 'source');
    const ref = el('div', 'source-ref');
    ref.innerHTML = ICON.book;
    ref.appendChild(document.createTextNode(q.src));
    box.appendChild(ref);
    box.appendChild(el('div', 'source-quote', '«' + q.quote + '»'));
    if (q.note) {
      const n = el('div', 'source-note');
      n.textContent = q.note;
      box.appendChild(n);
    }
    return box;
  }

  function start(list) {
    deck = shuffle(list).map(q => ({ ...q, opts: shuffle(q.o) }));
    i = 0; score = 0; missed = []; streak = 0; best = 0; perCh = {};
    $('quiz').hidden = false;
    $('results').hidden = true;
    show();
    window.scrollTo(0, 0);
  }

  function show() {
    const q = deck[i];
    chosen = null; checked = false;
    $('question').textContent = q.q;
    $('question-ref').textContent = q.ref;
    $('counter').textContent = `${i + 1}/${deck.length}`;
    $('progress-fill').style.width = `${(i / deck.length) * 100}%`;
    $('progress').setAttribute('aria-valuenow', i);
    $('progress').setAttribute('aria-valuemax', deck.length);
    const box = $('options');
    box.innerHTML = '';
    q.opts.forEach((opt, k) => {
      const b = el('button', 'option');
      b.type = 'button';
      b.dataset.value = opt;
      b.appendChild(el('span', 'key', String(k + 1)));
      b.appendChild(el('span', 'opt-text', opt));
      b.onclick = () => choose(opt);
      box.appendChild(b);
    });
    closeSheet();
  }

  function choose(opt) {
    if (checked) return;
    chosen = opt;
    check();
  }

  function check() {
    if (checked || chosen === null) return;
    checked = true;
    const q = deck[i];
    const ok = chosen === q.c;
    const ch = q.ch;
    perCh[ch] = perCh[ch] || { ok: 0, n: 0 };
    perCh[ch].n++;
    if (ok) { score++; streak++; best = Math.max(best, streak); perCh[ch].ok++; }
    else { streak = 0; missed.push({ q, ans: chosen }); }

    document.querySelectorAll('.option').forEach(b => {
      b.disabled = true;
      b.classList.remove('selected');
      const v = b.dataset.value;
      if (v === q.c) b.classList.add('correct');
      else if (v === chosen) b.classList.add('incorrect');
      else b.classList.add('dim');
    });
    $('streak').classList.toggle('on', streak >= 3);
    $('streak-n').textContent = streak;
    $('progress-fill').style.width = `${((i + 1) / deck.length) * 100}%`;
    openSheet(q, ok);
  }

  function openSheet(q, ok) {
    const s = $('sheet');
    s.className = 'sheet ' + (ok ? 'ok' : 'bad');
    $('sheet-badge').innerHTML = ok ? ICON.check : ICON.x;
    $('sheet-title').textContent = ok ? '¡Correcto!' : 'Respuesta correcta:';
    const ans = $('sheet-answer');
    ans.textContent = ok ? '' : q.c;
    ans.hidden = ok;
    const src = $('sheet-source');
    src.replaceWith(Object.assign(sourceBox(q), { id: 'sheet-source' }));
    const btn = $('continue');
    btn.className = 'btn ' + (ok ? 'ok' : 'bad');
    btn.textContent = i < deck.length - 1 ? 'Continuar' : 'Ver resultados';
    const token = ++sheetToken;
    requestAnimationFrame(() => {
      if (token !== sheetToken) return; // ya se avanzó antes de que la hoja abriera
      s.classList.add('open');
      // deja espacio bajo las opciones para que la hoja no tape la respuesta correcta
      $('quiz').style.paddingBottom = (s.offsetHeight + 24) + 'px';
      const right = document.querySelector('.option.correct');
      const r = right.getBoundingClientRect();
      const limit = window.innerHeight - s.offsetHeight - 12;
      if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: 'smooth' });
    });
    btn.focus({ preventScroll: true });
  }
  function closeSheet() {
    sheetToken++;
    $('sheet').classList.remove('open');
    $('quiz').style.paddingBottom = '';
  }

  function next() {
    if (!checked) return;
    if (i < deck.length - 1) { i++; show(); window.scrollTo({ top: 0 }); }
    else results();
  }

  function results() {
    closeSheet();
    $('quiz').hidden = true;
    $('results').hidden = false;
    const n = deck.length, pct = Math.round(score / n * 100);
    $('r-score').textContent = `${score}/${n}`;
    $('r-pct').textContent = `${pct}%`;
    $('r-streak').textContent = best;
    $('r-msg').textContent =
      score === n ? '¡Perfecto! Te sabes estos capítulos al pie de la letra.' :
      pct >= 80 ? '¡Muy bien! Repasa las pocas que fallaste.' :
      pct >= 60 ? 'Vas bien, pero todavía hay detalles por afinar.' :
      'Vuelve a leer los capítulos y repasa las falladas.';

    const chBox = $('r-chapters');
    chBox.innerHTML = '';
    Object.keys(perCh).sort((a, b) => a - b).forEach(ch => {
      const { ok, n } = perCh[ch];
      const row = el('div', 'chapter-row');
      row.appendChild(el('span', null, QUIZ.chapterLabel + ' ' + ch));
      const bar = el('div', 'bar'); const fill = el('i'); fill.style.width = '0%'; bar.appendChild(fill);
      row.appendChild(bar);
      row.appendChild(el('span', 'pct', `${ok}/${n}`));
      chBox.appendChild(row);
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${(ok / n) * 100}%`; }));
    });

    // Mejor puntaje guardado para el menú (solo en intentos completos)
    if (n === QUIZ.questions.length) {
      try {
        const key = 'jabnia:' + QUIZ.id;
        const prev = JSON.parse(localStorage.getItem(key) || 'null');
        if (!prev || pct > prev.pct) localStorage.setItem(key, JSON.stringify({ pct, score, n }));
      } catch (e) { /* almacenamiento no disponible */ }
    }

    const retry = $('retry-missed');
    retry.hidden = !missed.length;
    retry.textContent = `Repasar las ${missed.length} falladas`;
    const rv = $('review');
    rv.innerHTML = '';
    if (missed.length) {
      rv.appendChild(el('h2', null, 'Preguntas falladas'));
      missed.forEach(({ q, ans }) => {
        const it = el('div', 'review-item');
        it.appendChild(el('div', 'review-q', q.q + ' (' + q.ref + ')'));
        const bad = el('div', 'review-line bad'); bad.innerHTML = ICON.x; bad.appendChild(el('span', null, ans));
        const ok = el('div', 'review-line ok'); ok.innerHTML = ICON.check; ok.appendChild(el('span', null, q.c));
        it.appendChild(bad); it.appendChild(ok);
        it.appendChild(sourceBox(q));
        rv.appendChild(it);
      });
    }
    window.scrollTo(0, 0);
    $('results-title').focus({ preventScroll: true });
  }

  $('continue').onclick = next;
  $('restart').onclick = () => start(QUIZ.questions);
  $('retry-missed').onclick = () => start(missed.map(m => m.q));

  document.addEventListener('keydown', e => {
    if ($('quiz').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = parseInt(e.key, 10);
    if (!checked && k >= 1 && k <= deck[i].opts.length) { choose(deck[i].opts[k - 1]); return; }
    if (e.key === 'Enter' && checked && document.activeElement !== $('continue')) {
      e.preventDefault();
      next();
    }
  });

  start(QUIZ.questions);
})();
