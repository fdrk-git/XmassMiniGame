// ---------------- setup / print mode: open index.html?setup ----------------
const setup = location.search.includes('setup');
if (setup) {
  document.body.className = 'setup';
  document.documentElement.classList.add('setup');   // the html element is what blocks scrolling on the game page
  for (const id of ['start', 'view', 'slots']) $(id).hidden = true;
  $('setup').hidden = false;
  $('ver').textContent = 'Version ' + VERSION;

  // The hunt being edited starts as the one this browser plays (js/hunt.js) and is saved back on every change,
  // so the game on this device uses it straight away and new versions of the site leave it alone.
  let { language, sentence } = HUNT, texts = [...HUNT.hints], bearings = [...HUNT.bearings];
  const firstEmpty = () => { const i = bearings.indexOf(null); return i < 0 ? bearings.length : i; };
  let step = firstEmpty();   // next direction to record: picks up where a walk round the house stopped
  const letters = () => wordsOf(sentence).flat();
  const hunt = () => cleanHunt({ language, sentence, hints: texts, bearings });

  // everything that follows from the settings
  const show = () => {
    const l = letters(), n = l.length;
    $('count').textContent = n + (n === 1 ? ' card' : ' cards');
    $('order').textContent = `Print this page (the instructions above are left out). The small number is the order: 1 = ${l[0]}` + (n > 1 ? ` … ${n} = ${l[n - 1]}.` : '.');
    $('out').textContent = `Directions: ${bearings.map(b => b ?? '–').join(' ')}\n` + (step <= n ? `Next to record: step ${step + 1} of ${n + 1}` : 'All recorded (Undo steps back)');
    $('linkOut').textContent = huntLink(hunt());
    $('saved').textContent = saveHunt(hunt()) ? 'Saved in this browser.' : 'This browser cannot save (private window?): keep the link or a settings file.';
  };
  const label = i => { const l = letters(), ch = k => esc(l[k - 1]);
    return i === 0 ? `Start, leads to card 1 (${ch(1)})` : i < l.length
      ? `After card ${i} (${ch(i)}), leads to card ${i + 1}` : `After card ${i} (${ch(i)}), leads to the gift`; };
  const drawHints = () => {
    $('hints').innerHTML = texts.map((_, i) => `<div class="hint"><label for="h${i}">${label(i)}</label><textarea id="h${i}" rows="2"></textarea></div>`).join('');
    texts.forEach((t, i) => $('h' + i).value = t);   // set as a value, not as markup, so any text is safe
  };
  const fill = () => { $('language').value = language; $('sentence').value = sentence; drawHints(); drawCards(); show(); };

  $('language').onchange = e => { language = e.target.value; show(); };
  $('sentence').oninput = e => {
    const n = wordsOf(e.target.value).flat().length;
    if (!n || n > MAX_CARDS) { $('count').textContent = n ? `${n} cards is too many: the most is ${MAX_CARDS}.` : 'Type at least one character.'; return; }
    sentence = e.target.value;
    texts = fitList(texts, n, ''); bearings = fitList(bearings, n, null); step = Math.min(step, n + 1);
    drawHints(); drawCards(); show();
  };
  $('hints').oninput = e => { texts[+e.target.id.slice(1)] = e.target.value; show(); };

  // carrying the hunt elsewhere: the link (another phone) and a settings file (a backup that no browser can clear)
  const note = msg => $('copied').textContent = msg;
  $('copyLink').onclick = () => navigator.clipboard.writeText(huntLink(hunt())).then(
    () => note('Link copied'), () => note('Could not copy: select the link and copy it yourself'));
  $('saveFile').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(hunt(), null, 2)], { type: 'application/json' }));
    a.download = 'hunt-settings.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('openFile').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';   // the same file can be picked again
    let h = null;
    try { h = f && cleanHunt(JSON.parse(await f.text())); } catch (err) { /* not JSON */ }
    if (!h) return note('That file is not a hunt settings file.');
    ({ language, sentence } = h); texts = h.hints; bearings = h.bearings; step = firstEmpty();
    fill(); note('Settings loaded from ' + f.name);
  };

  $('compassOn').onclick = askCompass;
  $('rec').onclick = () => { if (heading != null && step < bearings.length) bearings[step++] = Math.round(heading); show(); };
  $('undo').onclick = () => { if (step) bearings[--step] = null; show(); };

  // One card per character. Each PNG is made once (at least 1024 px) and serves the printed card, the download and full screen.
  const cardHtml = [];
  const makeCard = i => {
    // Size 2 on purpose: the smallest size (1) has no alignment mark, and without it the reader fails on tilted
    // cards (simulated: size 1 unreadable at 20°, size 2 readable to 55°). 'H' = most damage tolerance.
    const q = qrcode(2, 'H'); q.addData('mx' + (i + 1)); q.make();
    // Statue colours: deep red dots on cream inside a gold-and-red frame. The reader needs dark dots on a light
    // ground with a clear light margin of 4 cells, so the dots stay the darkest colour and the frame sits outside it.
    const m = q.getModuleCount(), n = m + 12, cell = Math.ceil(1024 / n), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = n * cell;
    [['#5a0715', 0], ['#e3b23c', .35], ['#5a0715', 1.5], ['#fff6d0', 2]].forEach(([colour, inset]) => {
      x.fillStyle = colour; x.fillRect(inset * cell, inset * cell, c.width - 2 * inset * cell, c.height - 2 * inset * cell);
    });
    x.fillStyle = '#5a0715';
    for (let r = 0; r < m; r++) for (let k = 0; k < m; k++) if (q.isDark(r, k)) x.fillRect((k + 6) * cell, (r + 6) * cell, cell, cell);
    const png = c.toDataURL('image/png');
    return `<div><img src="${png}" alt="QR ${i + 1}">${i + 1}<span class="noprint"><br>` +
      `<a class="btn" download="card-${i + 1}.png" href="${png}">Download</a><button class="btn full">Full screen</button></span></div>`;
  };
  const drawCards = () => {
    if (!window.qrcode) return;   // the generator is still loading; its onload draws them
    $('cards').innerHTML = letters().map((_, i) => cardHtml[i] ??= makeCard(i)).join('');
  };
  const lib = document.createElement('script');
  lib.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
  lib.onload = drawCards;
  document.body.append(lib);

  fill();
  $('cards').onclick = e => {
    if (!e.target.classList.contains('full')) return;
    $('full').firstElementChild.src = e.target.closest('div').querySelector('img').src;
    $('full').hidden = false;
  };
  $('full').onclick = () => $('full').hidden = true;
  addEventListener('keydown', e => { if (e.key === 'Escape') $('full').hidden = true; });
} else render();
