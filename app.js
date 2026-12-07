const $ = s => document.querySelector(s);
const SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const FLAT  = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const IDX = {C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11};
const CHORD = /^([A-G][#b]?)((?:m|maj|min|dim|aug|sus|add|M|\+|\d|[()#b-])*)(?:\/([A-G][#b]?))?$/;

let st = { id: null, title: '', text: '', image: null, shift: 0, flats: false };

/* ---------- Transposition ---------- */
const noteName = n => (st.flats ? FLAT : SHARP)[((IDX[n] + st.shift) % 12 + 12) % 12];
function shiftChord(tok) {
  const [, root, quality, bass] = tok.match(CHORD);
  return noteName(root) + quality + (bass ? '/' + noteName(bass) : '');
}
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// A line counts as a chord line when most of its words are chords, so lyrics like "A" or "Am" are left alone.
function transpose(text, html) {
  const wrap = c => (html ? `<b>${c}</b>` : c);
  const safe = html ? esc : s => s;
  return text.split('\n').map(line => {
    const toks = line.replace(/[\[\]]/g, ' ').trim().split(/\s+/).filter(Boolean);
    const chordLine = toks.length && toks.filter(t => CHORD.test(t)).length / toks.length >= 0.6;
    return line.split(/(\[[^\]]+\]|\s+)/).map(p => {
      const br = p.match(/^\[([^\]]+)\]$/);
      if (br && CHORD.test(br[1])) return '[' + wrap(shiftChord(br[1])) + ']';
      if (chordLine && CHORD.test(p)) return wrap(shiftChord(p));
      return safe(p);
    }).join('');
  }).join('\n');
}

function firstChord() {
  for (const line of st.text.split('\n')) {
    for (const p of line.split(/[\s\[\]]+/)) if (CHORD.test(p)) return p.match(CHORD)[1];
  }
  return null;
}

function render() {
  $('#out').innerHTML = transpose(st.text, true);
  const root = firstChord();
  $('#key').textContent = root ? noteName(root) : '–';
  const s = st.shift;
  $('#shift').textContent = s === 0 ? 'original' : (s > 0 ? '+' : '') + s + ' semitone' + (Math.abs(s) === 1 ? '' : 's');
}

/* ---------- Storage (IndexedDB) ---------- */
const dbReady = new Promise((res, rej) => {
  const r = indexedDB.open('songbank', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function store(mode, fn) {
  const db = await dbReady;
  return new Promise((res, rej) => {
    const q = fn(db.transaction('songs', mode).objectStore('songs'));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

async function saveSong() {
  const rec = { title: st.title || 'Untitled song', text: st.text, image: st.image, shift: st.shift, flats: st.flats, saved: Date.now() };
  if (st.id) rec.id = st.id;
  st.id = await store('readwrite', s => s.put(rec));
  $('#status').textContent = '';
  await showLibrary();
}

async function showLibrary() {
  const songs = (await store('readonly', s => s.getAll())).sort((a, b) => b.saved - a.saved);
  const ul = $('#list');
  ul.innerHTML = '';
  $('#empty').hidden = songs.length > 0;
  songs.forEach(song => {
    const li = document.createElement('li');
    const thumb = song.image ? Object.assign(document.createElement('img'), { src: URL.createObjectURL(song.image), alt: '' }) : Object.assign(document.createElement('div'), { className: 'ph' });
    const t = document.createElement('div');
    t.className = 't';
    t.innerHTML = `<strong></strong><small>${new Date(song.saved).toLocaleDateString()}</small>`;
    t.firstChild.textContent = song.title;
    const open = Object.assign(document.createElement('button'), { textContent: 'Open' });
    const del = Object.assign(document.createElement('button'), { textContent: 'Delete' });
    open.onclick = () => openSong(song);
    del.onclick = async () => { if (confirm(`Delete "${song.title}"?`)) { await store('readwrite', s => s.delete(song.id)); showLibrary(); } };
    li.append(thumb, t, open, del);
    ul.append(li);
  });
  tab('library');
}

/* ---------- Editor ---------- */
function loadIntoEditor(song) {
  st = { id: song.id || null, title: song.title || '', text: song.text || '', image: song.image || null, shift: song.shift || 0, flats: !!song.flats };
  $('#title').value = st.title;
  $('#src').value = st.text;
  $('#flats').checked = st.flats;
  $('#status').textContent = '';
  if (st.image) { $('#img').src = URL.createObjectURL(st.image); }
  $('#preview').hidden = !st.image;
  render();
}
function openSong(song) { loadIntoEditor(song); tab('editor'); }

function setImage(file) {
  if (!file) return;
  st.image = file;
  $('#img').src = URL.createObjectURL(file);
  $('#preview').hidden = false;
  $('#status').textContent = '';
}

async function scan() {
  if (!st.image) return;
  if (typeof Tesseract === 'undefined') { $('#status').textContent = 'Text reader failed to load. Check your connection and reload.'; return; }
  $('#btnScan').disabled = true;
  try {
    $('#status').textContent = 'Reading image…';
    const worker = await Tesseract.createWorker('eng', 1, {
      logger: m => { if (m.status === 'recognizing text') $('#status').textContent = `Reading image… ${Math.round(m.progress * 100)}%`; }
    });
    const { data } = await worker.recognize(st.image);
    await worker.terminate();
    st.text = data.text.trim();
    $('#src').value = st.text;
    $('#status').textContent = st.text ? 'Done. Check the text below and fix any mistakes.' : 'No text found. Try a clearer, straighter photo.';
    render();
  } catch (e) {
    $('#status').textContent = 'Could not read this image. Try another one.';
  }
  $('#btnScan').disabled = false;
}

function tab(name) {
  $('#library').hidden = name !== 'library';
  $('#editor').hidden = name !== 'editor';
  $('#tabLib').classList.toggle('on', name === 'library');
  $('#tabEdit').classList.toggle('on', name === 'editor');
}

/* ---------- Wiring ---------- */
$('#tabLib').onclick = showLibrary;
$('#tabEdit').onclick = () => tab('editor');
$('#btnPhoto').onclick = () => $('#camIn').click();
$('#btnPick').onclick = () => $('#fileIn').click();
$('#camIn').onchange = e => setImage(e.target.files[0]);
$('#fileIn').onchange = e => setImage(e.target.files[0]);
$('#btnScan').onclick = scan;
$('#up').onclick = () => { st.shift = (st.shift + 1) % 12; render(); };
$('#down').onclick = () => { st.shift = (st.shift - 1) % 12; render(); };
$('#reset').onclick = () => { st.shift = 0; render(); };
$('#flats').onchange = e => { st.flats = e.target.checked; render(); };
$('#src').oninput = e => { st.text = e.target.value; render(); };
$('#title').oninput = e => { st.title = e.target.value; };
$('#save').onclick = saveSong;
$('#newSong').onclick = () => { loadIntoEditor({}); };

loadIntoEditor({});
showLibrary();
