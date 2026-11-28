// ---------------- setup / print mode: open index.html?setup ----------------
const setup = location.search.includes('setup');
if (setup) {
  document.body.className = 'setup';
  document.documentElement.classList.add('setup');   // the html element is what blocks scrolling on the game page
  for (const id of ['start', 'view', 'slots']) $(id).hidden = true;
  $('setup').hidden = false;
  $('ver').textContent = 'Version ' + VERSION;

  // Where editing starts: the newer of this browser's copy and the site's file (pickStart in js/hunt.js); the other one
  // is offered with a button. Saved back to this browser on every change, with the time, which also goes into the file.
  const stored = storedHunt(), begin = pickStart(stored, SITE, SITE_TIME, HUNT);
  let older = begin.other, olderTime = older && stored.savedAt;
  let editedAt = begin.start === stored?.hunt ? stored.savedAt : begin.start === SITE ? SITE_TIME : null;
  let language, sentence, texts, bearings, step;
  const firstEmpty = () => { const i = bearings.indexOf(null); return i < 0 ? bearings.length : i; };
  const use = h => {   // step: next direction to record, picks up where a walk round the house stopped
    ({ language, sentence } = h); texts = [...h.hints]; bearings = [...h.bearings]; step = firstEmpty();
  };
  use(begin.start);
  const letters = () => wordsOf(sentence).flat();
  const hunt = () => cleanHunt({ language, sentence, hints: texts, bearings });

  // everything that follows from the settings
  const show = () => {
    const l = letters(), n = l.length;
    $('count').textContent = n + (n === 1 ? ' card' : ' cards');
    $('order').textContent = `Print this page (the instructions above are left out). The small number is the order: 1 = ${l[0]}` + (n > 1 ? ` … ${n} = ${l[n - 1]}.` : '.');
    $('out').textContent = `Directions: ${bearings.map(b => b ?? '–').join(' ')}\n` + (step <= n ? `Next to record: step ${step + 1} of ${n + 1}` : 'All recorded (Undo steps back)');
    $('linkOut').textContent = $('tryLink').href = huntLink(hunt());
    const onSite = SITE && sameHunt(hunt(), SITE);
    $('siteState').textContent = !SITE ? 'This site has no hunt-settings.json yet.'
      : onSite ? 'This is the hunt in the site\'s hunt-settings.json.'
      : 'Changed since the site\'s hunt-settings.json: download the settings file and upload it to make these changes the hunt.';
    $('useSite').hidden = !SITE || onSite;
    $('useOlder').hidden = !older;
    $('olderNote').textContent = older ? 'This browser also has different changes' +
      (olderTime ? `, last edited ${new Date(olderTime).toLocaleString()}` : '') + '. Use them instead, or keep editing these.' : '';
  };
  // every edit: kept in this browser (also when the site is updated), then shown
  const changed = () => {
    editedAt = Date.now();
    if (!saveHunt(hunt(), editedAt) && !testing) note('This browser cannot save (private window?): download the settings file.');
    show();
  };
  const label = i => { const l = letters(), ch = k => esc(l[k - 1]);
    return i === 0 ? `Start, leads to card 1 (${ch(1)})` : i < l.length
      ? `After card ${i} (${ch(i)}), leads to card ${i + 1}` : `After card ${i} (${ch(i)}), leads to the gift`; };
  const drawHints = () => {
    $('hints').innerHTML = texts.map((_, i) => `<div class="hint"><label for="h${i}">${label(i)}</label><textarea id="h${i}" rows="2"></textarea></div>`).join('');
    texts.forEach((t, i) => $('h' + i).value = t);   // set as a value, not as markup, so any text is safe
  };
  const fill = () => { $('language').value = language; $('sentence').value = sentence; drawHints(); drawCards(); show(); };

  $('language').onchange = e => { language = e.target.value; changed(); };
  $('sentence').oninput = e => {
    const n = wordsOf(e.target.value).flat().length;
    if (!n || n > MAX_CARDS) { $('count').textContent = n ? `${n} cards is too many: the most is ${MAX_CARDS}.` : 'Type at least one character.'; return; }
    sentence = e.target.value;
    texts = fitList(texts, n, ''); bearings = fitList(bearings, n, null); step = Math.min(step, n + 1);
    drawHints(); drawCards(); changed();
  };
  $('hints').oninput = e => { texts[+e.target.id.slice(1)] = e.target.value; changed(); };

  // carrying the hunt elsewhere: the settings file (the site's hunt, and a backup no browser can clear) and the link
  const note = msg => $('copied').textContent = msg;
  $('useSite').onclick = () => { use(SITE); fill(); changed(); note('Back to the site\'s version'); };
  $('useOlder').onclick = () => { use(older); older = null; fill(); changed(); note('Using the other changes from this browser'); };
  $('copyLink').onclick = () => navigator.clipboard.writeText(huntLink(hunt())).then(
    () => note('Link copied'), () => note('Could not copy: select the link and copy it yourself'));
  $('saveFile').onclick = () => {
    const a = document.createElement('a');
    // savedAt: when this hunt was last edited, so a browser can later tell its own edits from an older or newer file
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...hunt(), savedAt: editedAt ?? Date.now() }, null, 2)], { type: 'application/json' }));
    a.download = 'hunt-settings.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('openFile').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';   // the same file can be picked again
    let h = null;
    try { h = f && cleanHunt(JSON.parse(await f.text())); } catch (err) { /* not JSON */ }
    if (!h) return note('That file is not a hunt settings file.');
    use(h); fill(); changed(); note('Settings loaded from ' + f.name);
  };

  $('compassOn').onclick = askCompass;
  $('rec').onclick = () => { if (heading != null && step < bearings.length) { bearings[step++] = Math.round(heading); changed(); } };
  $('undo').onclick = () => { if (step) { bearings[--step] = null; changed(); } };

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
