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
  let editedAt = begin.start === SITE ? SITE_TIME : begin.start === HUNT ? null : stored?.savedAt;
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
    $('order').textContent = `One card per character, printed three to a row. The small number on each card is its order: 1 = ${l[0]}` + (n > 1 ? ` … ${n} = ${l[n - 1]}.` : '.');
    $('chips').innerHTML = wordsOf(sentence).map(w => '<span class="w">' + w.map(c => `<b>${esc(c)}</b>`).join('') + '</span>').join('');
    $('out').textContent = `Directions: ${bearings.map(b => b ?? '–').join(' ')}\n` + (step <= n ? `Next to record: step ${step + 1} of ${n + 1}` : 'All recorded (Undo steps back)');
    const mine = ++linkSeq;
    huntLink(hunt()).then(link => {
      if (mine !== linkSeq) return;   // a newer edit's link is on its way
      $('linkOut').textContent = $('tryLink').href = link;
      clearTimeout(qrTimer); qrTimer = setTimeout(drawLinkQr, 300);   // typing doesn't redraw the code on every key
    });
    const onSite = SITE && sameHunt(hunt(), SITE);
    // one word for the bar at the top, green / gold / red like the box in section 3
    $('status').textContent = clash ? 'Changed on the server elsewhere' : onSite ? 'Matches the site' : !SITE ? 'No hunt on the site yet' : 'Not on the site yet';
    $('status').dataset.state = $('siteState').dataset.state = clash ? 'bad' : onSite ? 'ok' : 'todo';
    $('siteState').textContent = !SITE ? 'This site has no hunt-settings.json yet.'
      : onSite ? 'This is the hunt in the site\'s hunt-settings.json.'
      : serverKey ? 'Changed since the site\'s hunt-settings.json: saved there with your next change, or press Save on the server now.'
      : 'Changed since the site\'s hunt-settings.json: download the settings file and upload it to make these changes the hunt.';
    $('saveNow').hidden = !serverKey || onSite;
    $('useSite').hidden = !SITE || onSite;
    $('useOlder').hidden = !older;
    $('olderNote').textContent = older ? 'This browser also has different changes' +
      (olderTime ? `, last edited ${new Date(olderTime).toLocaleString()}` : '') + '. Use them instead, or keep editing these.' : '';
  };
  // every edit: kept in this browser (also when the site is updated), shown, and saved on the server if it can
  const changed = () => {
    editedAt = Date.now();
    // after a clash with another device's save, edits here count as older, so a reload shows the server's version first
    if (!saveHunt(hunt(), clash ? 0 : editedAt) && !testing) note('This browser cannot save (private window?): download the settings file.');
    show();
    if (serverKey && !clash) { clearTimeout(saveTimer); saveTimer = setTimeout(queueSave, 1000); }
  };

  // ---- saving on the server: a host that accepts it (Spinneret's "Saved files") keeps hunt-settings.json for the site,
  // outside the game's versions. The key is kept in this browser only. ----
  const KEY_STORE = 'hunt.serverKey';
  let serverKey = (() => { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } })();
  let saveTimer = null, clash = false, queue = Promise.resolve();
  const serverNote = msg => $('serverState').textContent = msg;
  const queueSave = () => { clearTimeout(saveTimer); saveTimer = null; queue = queue.then(saveToServer); return queue; };
  async function saveToServer() {
    if (!serverKey || testing || clash) return;
    const savedAt = editedAt ?? Date.now(), body = JSON.stringify({ ...hunt(), savedAt }, null, 2);
    try {
      // Never write over a save made from another device since this page last saw the server's file.
      const now = await fetch('hunt-settings.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
      const theirs = cleanHunt(now);
      if (theirs && !sameHunt(theirs, SITE)) {
        clash = true; saveHunt(hunt(), 0); show();   // show(): the status chip turns red
        return serverNote('The settings on the server were changed from another device' +
          (Number.isFinite(now.savedAt) ? ` (${new Date(now.savedAt).toLocaleString()})` : '') +
          '. Nothing was saved over them. Reload this page to see them; your changes here are kept and offered there.');
      }
      const r = await fetch('hunt-settings.json', { method: 'PUT', body, keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-Spinneret-Key': serverKey } });
      if (r.ok) {
        SITE = cleanHunt(JSON.parse(body)); SITE_TIME = savedAt;
        serverNote('Saved on the server at ' + new Date().toLocaleTimeString() + '.');
        return show();
      }
      serverNote(r.status === 403 ? 'The server refused the key. Copy it again from the site\'s page in Spinneret (Saved files).'
        : r.status === 405 || r.status === 404 || r.status === 501 ? 'This server doesn\'t save files (in Spinneret, Allow saving on the site\'s page). Use Download settings file instead.'
        : r.status === 413 ? 'The server refused it as too big.'
        : `The server couldn't save it (error ${r.status}). Your changes are kept in this browser.`);
    } catch (e) {
      serverNote('Couldn\'t reach the server. Your changes are kept in this browser and saved with the next change.');
    }
  }
  // The server part only shows where the server can save: one that can answers a save without a key with 403 (refused),
  // one that can't with 405 or 501 (not possible there). A key already kept here shows it too, with what the save says.
  fetch('hunt-settings.json', { method: 'PUT', headers: { 'X-Spinneret-Key': '' }, body: '' })
    .then(r => { $('serverBox').hidden = r.status !== 403 && !serverKey; }).catch(() => { $('serverBox').hidden = !serverKey; });
  $('serverKey').value = serverKey;
  $('serverKey').onchange = e => {   // a new key is tried at once: the save says whether it works
    serverKey = e.target.value.trim(); e.target.value = serverKey;
    try { serverKey ? localStorage.setItem(KEY_STORE, serverKey) : localStorage.removeItem(KEY_STORE); } catch (err) { /* kept for this visit */ }
    serverNote(serverKey ? 'Checking the key…' : ''); show();
    if (serverKey) queueSave();
  };
  $('saveNow').onclick = () => queueSave();
  // the last keystrokes go out when the page is left (switching apps on the phone counts)
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) queueSave(); });
  const label = i => { const l = letters(), ch = k => esc(l[k - 1]);
    return i === 0 ? `Start, leads to card 1 (${ch(1)})` : i < l.length
      ? `After card ${i} (${ch(i)}), leads to card ${i + 1}` : `After card ${i} (${ch(i)}), leads to the gift`; };
  const drawHints = () => {
    $('hints').innerHTML = texts.map((_, i) => `<div class="hint"><b class="badge">${i === 0 ? '▶' : esc(letters()[i - 1])}</b>` +
      `<label for="h${i}">${label(i)}</label><textarea id="h${i}" rows="3"></textarea></div>`).join('');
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
  $('useOlder').onclick = () => { use(keepDirections(older, SITE)); older = null; fill(); changed(); note('Using the other changes from this browser'); };
  $('copyLink').onclick = () => navigator.clipboard.writeText($('linkOut').textContent).then(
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

  // The game link as a QR code: black on white with a wide quiet border, the easiest for a phone camera to read off a
  // screen. The smallest code the link fits in, with medium error correction while it fits, then low.
  let qrTimer = null, linkSeq = 0;
  function drawLinkQr() {
    const link = $('linkOut').textContent, img = $('linkQr').firstElementChild;
    if (!window.qrcode || !link) return;   // the generator or the link is still on its way; each draws it when ready
    const make = level => { try { const q = qrcode(0, level); q.addData(link, 'Byte'); q.make(); return q; } catch (e) { return null; } };
    // medium error correction while the code stays small, else low: fewer squares matter more off a screen
    let q = make('M');
    if (!q || q.getModuleCount() > 97) q = make('L') || q;
    if (!q) {
      img.removeAttribute('src');
      $('qrNote').textContent = 'This hunt is too long for one QR code. Shorten the hints, or send the link instead.';
      return;
    }
    const m = q.getModuleCount(), n = m + 8, cell = Math.ceil(800 / n), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = n * cell;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#000';
    for (let r = 0; r < m; r++) for (let k = 0; k < m; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * cell, (r + 4) * cell, cell, cell);
    img.src = c.toDataURL('image/png');
    $('qrNote').textContent = `Opens ${location.origin}${location.pathname} with this hunt. Scan it from the screen with the phone's camera` +
      (m > 97 ? ' (it is dense: use Show QR code full screen).' : '.') +
      (/^(localhost|127\.|\[::1\])/.test(location.hostname) ? ' This page is open on this computer only, so the code leads here, not to your site: open the setup page on your site\'s address to make a code for phones.' : '');
  }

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
  lib.onload = () => { drawCards(); drawLinkQr(); };
  document.body.append(lib);

  fill();
  if (serverKey && !SITE) queueSave();   // the first visit with a key creates the server's file; an existing one is only changed by an edit
  $('cards').onclick = e => {
    if (!e.target.classList.contains('full')) return;
    $('full').firstElementChild.src = e.target.closest('div').querySelector('img').src;
    $('full').hidden = false;
  };
  $('printNow').onclick = () => print();
  $('qrFull').onclick = () => {
    if (!$('linkQr').firstElementChild.src) return;
    $('full').firstElementChild.src = $('linkQr').firstElementChild.src;
    $('full').hidden = false;
  };
  $('full').onclick = () => $('full').hidden = true;
  addEventListener('keydown', e => { if (e.key === 'Escape') $('full').hidden = true; });
} else render();
