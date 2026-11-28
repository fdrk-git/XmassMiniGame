// ---- the hunt: game language, sentence, one hint and one compass direction per step ----
// Where the game gets it, first match wins:
//   1. a game link (…#hunt=…), made on the ?setup page: plays on the phone that opens it, for that visit
//   2. hunt-settings.json on the site (read by index.html before the scripts run): the hunt for everyone who opens the site
//   3. this browser's copy, written by the ?setup page and by links: for sites without hunt-settings.json
//   4. js/config.js, the example hunt the site ships with
// None of 1 to 3 is part of the site's code, so a new version of the code never replaces them.

const MAX_CARDS = 30, HUNT_KEY = 'hunt.settings', OLD_DRAFT_KEY = 'hunt.hints';
const testing = location.search.includes('test');   // the self-check must never overwrite a real saved hunt

// The sentence as words (a word is a list of characters, one hidden card each).
const wordsOf = sentence => sentence.toUpperCase().split(/\s+/).filter(Boolean).map(w => [...w]);

// A list with one entry per step (cards + 1): cut or padded with `fill` after the cards, the last entry (the gift step) kept last.
const fitList = (list, cards, fill) => {
  const body = list.slice(0, -1).slice(0, cards);
  while (body.length < cards) body.push(fill);
  return [...body, list.length ? list[list.length - 1] : fill];
};

// A hunt from outside (a link, a file, storage) checked and made whole: a known language, 1 to MAX_CARDS cards, hints as plain
// text and directions as numbers, one of each per step. null when there is no usable sentence.
function cleanHunt(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.sentence !== 'string') return null;
  const cards = wordsOf(raw.sentence).flat().length;
  if (!cards || cards > MAX_CARDS) return null;
  const list = v => Array.isArray(v) ? v : [];
  return {
    language: typeof raw.language === 'string' && Object.hasOwn(TEXTS, raw.language) ? raw.language : 'hu',
    sentence: raw.sentence.trim().replace(/\s+/g, ' '),
    hints: fitList(list(raw.hints).map(h => typeof h === 'string' ? h : ''), cards, ''),
    bearings: fitList(list(raw.bearings).map(b => Number.isFinite(b) ? ((Math.round(b) % 360) + 360) % 360 : null), cards, null),
  };
}

// A hunt as the text after #hunt= in a link: JSON, UTF-8, then base64 with URL-safe letters and no padding.
// Links from v0.2.8 on are packed (deflate, about 40% shorter, so the QR code has about half the squares): "1." and then
// the packed bytes. Plain links from older versions still open.
const toB64 = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = code => Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const squeeze = (bytes, how) => new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer().then(b => new Uint8Array(b));
const encodeHunt = hunt => toB64(new TextEncoder().encode(JSON.stringify(hunt)));
const plainRaw = code => { try { return JSON.parse(new TextDecoder().decode(fromB64(code))); } catch (e) { return null; } };
const decodeHunt = code => cleanHunt(plainRaw(code));
async function packHunt(hunt) {
  if (!window.CompressionStream) return encodeHunt(hunt);   // a browser without it makes a longer, plain link
  return '1.' + toB64(await squeeze(new TextEncoder().encode(JSON.stringify(hunt)), new CompressionStream('deflate-raw')));
}
// What a link's code holds, not yet checked (cleanHunt needs the game's language list, which loads later); null if unreadable.
async function unpackRaw(code) {
  if (!code.startsWith('1.')) return plainRaw(code);
  try { return JSON.parse(new TextDecoder().decode(await squeeze(fromB64(code.slice(2)), new DecompressionStream('deflate-raw')))); }
  catch (e) { return null; }   // cut short when copied, or not ours
}
// ?v= makes a phone holding an older cached copy of the page load the current one.
const huntLink = async hunt => `${location.origin}${location.pathname}?v=${VERSION}#hunt=${await packHunt(hunt)}`;

// The hunt in the page's address, read by index.html before game.js runs (unpacking can't be done on the spot).
// undefined = not read, which only happens under an older cached index.html: then a plain link is read directly.
let LINK_RAW;
async function readLink() {
  const code = /^#hunt=(.+)$/.exec(location.hash)?.[1];
  LINK_RAW = code ? await unpackRaw(code) : null;
}

// Directions are recorded on the iPhone while hints are often typed on a computer, so a hunt arriving from elsewhere
// (a link, an older copy) must not wipe recorded ones: for the same sentence, every step it leaves empty keeps the
// direction `have` has for it. Returns `incoming` itself when there is nothing to fill.
const keepDirections = (incoming, have) => have && have.sentence === incoming.sentence &&
  incoming.bearings.some((b, i) => b == null && have.bearings[i] != null)
  ? { ...incoming, bearings: incoming.bearings.map((b, i) => b ?? have.bearings[i]) } : incoming;

// The site's hunt-settings.json, checked like anything else from outside; set by loadHunt(), which game.js calls once the
// language list (TEXTS) exists. An old cached page has no SITE_HUNT at all.
let SITE = null, SITE_TIME = null;   // SITE_TIME: when the file's hunt was last edited (stamped by Download settings file)
const sameHunt = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// This browser's copy, with `savedAt` (when it was last edited) and `base` (the site's file it was edited from), so the
// ?setup page can tell which of it and the site's file is newer.
const readStored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
const timeOf = raw => raw && Number.isFinite(raw.savedAt) ? raw.savedAt : null;
function storedHunt() {
  const raw = readStored(HUNT_KEY), hunt = cleanHunt(raw);
  return hunt && { hunt, base: typeof raw.base === 'string' ? raw.base : null, savedAt: timeOf(raw) };
}
function saveHunt(hunt, savedAt = Date.now()) {
  if (testing) return false;
  try { localStorage.setItem(HUNT_KEY, JSON.stringify({ ...hunt, savedAt, base: SITE && JSON.stringify(SITE) })); return true; }
  catch (e) { return false; }   // private window
}

// Where the ?setup page starts: the newer of this browser's copy and the site's file; the other one is only offered, never
// used silently, so stale hints can't be uploaded over newer ones. Newer by the times both carry; for a file without
// one (made by hand, or before v0.2.5), the copy counts as newer when it was edited from the file as it is now.
function pickStart(stored, site, siteTime, fallback) {
  if (!stored) return { start: site || fallback, other: null };
  if (!site) return { start: stored.hunt, other: null };
  if (sameHunt(stored.hunt, site)) return { start: site, other: null };
  const mine = siteTime != null && stored.savedAt != null ? stored.savedAt > siteTime : stored.base === JSON.stringify(site);
  return mine ? { start: keepDirections(stored.hunt, site), other: null } : { start: site, other: stored.hunt };
}

function loadHunt() {
  const raw = typeof SITE_HUNT === 'object' ? SITE_HUNT : null;
  SITE = cleanHunt(raw); SITE_TIME = SITE && timeOf(raw);
  const code = /^#hunt=(.+)$/.exec(location.hash)?.[1], stored = storedHunt();
  const fromLink = cleanHunt(LINK_RAW !== undefined ? LINK_RAW : code && plainRaw(code));
  if (fromLink) {
    const linked = keepDirections(fromLink, stored?.hunt || SITE);
    // kept, so the address no longer has to carry it; when it can't be kept, the link stays and a reload still has it
    if (saveHunt(linked)) history.replaceState(null, '', location.pathname + location.search);
    return linked;
  }
  if (SITE) return SITE;
  if (stored) return stored.hunt;
  // v0.1.5 to v0.2.1 kept only the setup page's draft (hints, later sentence and language): take it over once
  const draft = readStored(OLD_DRAFT_KEY), example = { language: typeof LANGUAGE === 'string' ? LANGUAGE : 'hu', sentence: SENTENCE, hints: HINTS, bearings: BEARINGS };
  const old = draft && Array.isArray(draft.texts) && cleanHunt({ ...example, ...draft, hints: draft.texts });
  if (old && saveHunt(old)) { try { localStorage.removeItem(OLD_DRAFT_KEY); } catch (e) { /* stays; harmless */ } }
  return old || cleanHunt(example);
}
