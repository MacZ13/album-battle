// Vinyl Clash — écrans, salon, modes de jeu, partie et résultats.
import * as SP from './spotify.js?v=19';
import * as DZ from './deezer.js?v=19';
import * as R from './room.js?v=19';
import { findPreview, CATEGORIES, categoryPool, jsonp } from './itunes.js';

/* =========================================================
   Outils
   ========================================================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const img = (images, big) => { const im = images || []; return (big ? im[0] : im[1] || im[0])?.url || ''; };
const LS = {
  get: k => { try { return JSON.parse(localStorage.getItem('ab_' + k)); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem('ab_' + k, JSON.stringify(v)); } catch (e) {} }
};
const BASE = location.origin + location.pathname.replace(/index\.html$/, '');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hide'), 7000); }
let screen = null;
function show(id) {
  if (screen === id) return;
  screen = id;
  document.body.dataset.screen = id; // le bouton 🔊 n'apparaît que sur l'accueil
  for (const s of ['home', 'join', 'lobby', 'pick', 'battle', 'result', 'error']) $('#' + s).classList.toggle('hide', s !== id);
  window.scrollTo(0, 0);
}
function fatal(title, msg) { $('#errTitle').textContent = title; $('#errMsg').innerHTML = msg; $('#roomChip').classList.add('hide'); show('error'); }
function bump(sel, v) { const el = $(sel); if (el.textContent === String(v)) return; el.textContent = v; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20);
// Le prénom est obligatoire pour créer ou rejoindre une partie
function needName(inp) {
  toast('Mets ton prénom pour continuer 🙂');
  inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 500);
  inp.focus();
}
const savedName = () => { const n = LS.get('name'); return n && n !== 'Hôte' ? n : ''; };

/* =========================================================
   État
   ========================================================= */
const params = new URLSearchParams(location.search);
const joinCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const G = { code: null, room: null, isHost: false, joined: false };
const H = { // données locales de l'hôte
  me: null, mode: null, tsrc: 'album', pmode: 'choose',
  artist: null, albums: [], A: null, B: null, teamA: [], teamB: [], tAlbum: null, tPlaylist: null, pop: [],
  useSpotify: false, playlists: null, previews: {}, device: '', seq: 0, chronoT: null, revealing: false, bt: [], cats: new Set(['rapfr'])
};

/* =========================================================
   Démarrage
   ========================================================= */
async function boot() {
  if (!R.configured()) { fatal('Configuration manquante', 'Remplis la config Firebase dans <code>js/config.js</code> (voir README.md).'); return; }
  if (joinCode) return bootGuest();
  document.body.classList.add('host');
  const err = await SP.handleRedirect();
  if (err) toast(err);
  try { await R.init(false); } catch (e) { fatal('Firebase', 'Connexion à Firebase impossible : ' + esc(e.message)); return; }
  renderHome();
  show('home');
}

async function bootGuest() {
  document.body.classList.add('guest');
  try { await R.init(true); } catch (e) { fatal('Connexion impossible', esc(e.message)); return; }
  const meta = await R.getOnce(joinCode, 'meta');
  if (!meta) { fatal('Salon introuvable', 'Le code <b>' + esc(joinCode) + '</b> ne correspond à aucun salon ouvert. Vérifie le lien.'); return; }
  if (await R.amBanned(joinCode)) { fatal('Accès refusé', "L'hôte t'a retiré de ce salon."); return; }
  if (await R.getOnce(joinCode, 'players/' + R.me())) { enter(joinCode); return; }
  $('#joinCode').textContent = joinCode;
  $('#gname').value = savedName();
  show('join');
}

$('#joinForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = cleanName($('#gname').value);
  if (!name) return needName($('#gname'));
  LS.set('name', name);
  unlockAudio();
  try { await R.join(joinCode, name, false); enter(joinCode); }
  catch (err) { toast('Impossible de rejoindre : ' + err.message); }
});

/* =========================================================
   Accueil hôte
   ========================================================= */
$('#codeIn').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); });
$('#codeForm').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('#codeIn').value;
  if (!/^[A-Z0-9]{5}$/.test(c)) { toast('Le code fait 5 caractères (lettres et chiffres).'); $('#codeIn').classList.add('shake'); setTimeout(() => $('#codeIn').classList.remove('shake'), 500); return; }
  location.href = BASE + '?room=' + c;
});
async function renderHome() {
  $('#redir').textContent = SP.REDIRECT;
  $('#cfgPanel').classList.add('hide');
  vis('ownKeyOn', SP.ownKey());
  H.useSpotify = false; H.me = null;
  if (SP.clientId() && SP.loggedIn()) {
    try { H.me = await SP.sp('/me'); H.useSpotify = true; }
    catch (e) {
      if (e.status === 403) {
        toast(SP.ownKey() ? "Spotify refuse ta clé : vérifie que ton compte est Premium et que l'adresse de redirection est bien ajoutée dans ton app." : "Ce compte Spotify n'est pas encore autorisé sur Vinyl Clash. Utilise ta propre clé Spotify (juste en dessous), ou joue avec Deezer !");
        if (!SP.ownKey()) setTimeout(openOwnKey, 0);
      }
      SP.logout();
    }
  }
  vis('spOff', !H.useSpotify); vis('spOn', H.useSpotify); vis('dzBox', !H.useSpotify); renderDzBox();
  $('#who').textContent = H.me ? '🎧 ' + (H.me.display_name || H.me.id) : '';
  $('#hname').value = savedName() || (H.me?.display_name || '').split(' ')[0];
  const last = LS.get('room');
  if (last) {
    const meta = await R.getOnce(last, 'meta');
    if (meta && meta.host === R.me()) { $('#resumeBtn').textContent = 'Reprendre le salon ' + last; $('#resumeBtn').classList.remove('hide'); }
  }
}
function openOwnKey() {
  $('#redir').textContent = SP.REDIRECT;
  $('#cfgPanel').classList.remove('hide');
  $('#cfgPanel').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
}
$('#ownKeyBtn').onclick = openOwnKey;
$('#copyRedir').onclick = async () => {
  try { await navigator.clipboard.writeText(SP.REDIRECT); toast('Adresse copiée !'); }
  catch { toast('Sélectionne et copie l\'adresse.'); }
};
$('#saveCid').onclick = () => {
  const v = $('#cid').value.trim().replace(/\s+/g, '');
  if (!/^[0-9a-f]{32}$/i.test(v)) { toast('Ça ne ressemble pas à un Client ID (32 caractères).'); return; }
  SP.setClientId(v); SP.logout(); SP.login();
};
$('#ownKeyOff').onclick = () => { SP.clearClientId(); SP.logout(); renderHome(); toast('Clé Spotify perso retirée.'); };
$('#loginBtn').onclick = () => { if (!SP.clientId()) { openOwnKey(); return; } SP.login(); };
$('#logoutBtn').onclick = () => { SP.logout(); renderHome(); };
$('#createBtn').onclick = async () => {
  const name = cleanName($('#hname').value);
  if (!name) return needName($('#hname'));
  LS.set('name', name);
  $('#createBtn').disabled = true;
  try { const code = await R.create(+$('#maxP').value); await R.join(code, name, true); LS.set('room', code); enter(code); }
  catch (e) { toast('Création impossible : ' + e.message); }
  $('#createBtn').disabled = false;
};
$('#resumeBtn').onclick = async () => { const c = LS.get('room'); if (!c) return; await R.join(c, cleanName($('#hname').value) || 'Hôte', true).catch(() => {}); enter(c); };

/* =========================================================
   Entrée dans un salon
   ========================================================= */
function enter(code) {
  G.code = code; G.joined = true;
  $('#inviteLink').value = BASE + '?room=' + code;
  $('#lobbyCode').textContent = code;
  $('#codeTiles').innerHTML = [...code].map((ch, k) => `<span style="animation-delay:${k * 70}ms">${esc(ch)}</span>`).join('');
  $('#roomChip').textContent = 'Salon ' + code + ' · copier le lien';
  $('#roomChip').classList.remove('hide');
  $('#localWarn').classList.toggle('hide', !/^(127\.0\.0\.1|localhost)$/.test(location.hostname));
  if (navigator.share) $('#shareLink').classList.remove('hide');
  if (document.body.classList.contains('host')) { if (H.useSpotify) SP.initPlayer(refreshDevices, toast); document.body.classList.toggle('nosp', !H.useSpotify); initSetup(); }
  renderReactBar();
  R.watch(code, data => { G.room = data; onRoom(); }, () => { if (screen !== 'error') fatal('Salon fermé', "Ce salon n'existe plus ou tu n'y as plus accès."); });
  setInterval(tick, 150);
}
const copyLink = () => navigator.clipboard?.writeText($('#inviteLink').value).then(() => toast('Lien copié ! Envoie-le à tes potes.'), () => { $('#inviteLink').select(); toast('Sélectionne et copie le lien.'); });
$('#copyLink').onclick = copyLink;
$('#codeTiles').onclick = () => navigator.clipboard?.writeText(G.code).then(() => toast('Code ' + G.code + ' copié !'), () => {});
$('#roomChip').onclick = copyLink;
$('#shareLink').onclick = () => navigator.share({ title: 'Vinyl Clash', text: window.AB_LANG?.() === 'en' ? 'Join my music battle!' : 'Rejoins ma battle musicale !', url: $('#inviteLink').value }).catch(() => {});

/* =========================================================
   Réaction aux changements du salon
   ========================================================= */
const playersAll = () => Object.entries(G.room?.players || {}).map(([id, p]) => ({ id, ...p }));
const playersOn = () => playersAll().filter(p => p.online);
const votesOf = i => (G.room?.votes || {})[i] || {};
const st = () => G.room?.state || {};
const game = () => G.room?.game;
const isTourney = () => game()?.mode === 'tourney';
const isBT = () => ['blindtest', 'heardle', 'whosong', 'year', 'tier'].includes(game()?.mode);
const isYear = () => game()?.mode === 'year';
const isTier = () => game()?.mode === 'tier';
const isPop = () => game()?.kind === 'pop';
// Modes qui piochent leurs sons dans une source (catégories, album, playlist…)
const QUIZ = ['blindtest', 'heardle', 'popular', 'year', 'tier'];
const LAST = 5; // secondes de « dernière chance » pour changer son vote
const TIERS = ['S', 'A', 'B', 'C', 'D'];
const TLAB = ["Chef-d'œuvre", 'Excellent', 'Bien', 'Moyen', 'Bof'];
// Sons à éviter : live, remix, skits, interludes, morceaux trop courts…
const JUNK = /\b(live|en concert|unplugged|acoustic|acoustique|remix|rmx|instrumental|karaok[eé]|a cappella|demo|skit|interlude|commentary)\b/i;
const goodTrack = t => !JUNK.test(t.name || '') && !JUNK.test(t.album?.name || '') && !(t.duration_ms && t.duration_ms < 75000);
const cleanList = l => { const c = l.filter(goodTrack); return c.length >= 4 ? c : l; };
const isHeardle = () => game()?.mode === 'heardle';
const isWho = () => game()?.mode === 'whosong';
const skipsOf = i => (G.room?.skips || {})[i] || {};
const HSTEPS = [0.5, 1, 2, 4, 8, 15], HPTS = [1000, 800, 600, 400, 200, 100];
// Temps pour répondre après chaque extrait : plus l'extrait est court, plus on laisse de temps
const HWIN = [10, 8, 6, 4, 2, 2];
const HCOL = ['#1ed760', '#9be15d', '#ffd54a', '#ffa23a', '#ff6b3d', '#ff3b5c'];
const MODE_NAME = { blindtest: 'le blind test', heardle: 'le Heardle', whosong: 'la partie' };
const answersOf = i => (G.room?.answers || {})[i] || {};
const TRK = (r, side) => side === 'A' ? r.a : r.b;

function onRoom() {
  const d = G.room;
  if (!d) { fatal('Salon fermé', "L'hôte a fermé ce salon."); return; }
  G.isHost = d.meta?.host === R.me();
  if (!G.isHost && G.joined && !d.players?.[R.me()]) { fatal('Retiré du salon', "L'hôte t'a retiré de la partie."); return; }
  const max = d.meta?.max || 99;
  if (!G.isHost && G.joined) {
    const order = playersAll().sort((a, b) => (a.joined || 0) - (b.joined || 0));
    if (order.findIndex(p => p.id === R.me()) >= max) { G.joined = false; R.leave(G.code).catch(() => {}); fatal('Salon complet', `Ce salon est limité à ${max} joueurs. Demande à l'hôte d'en recréer un plus grand.`); return; }
  }
  renderPlayers();
  $('#pCount').textContent = `(${playersOn().length}/${max})`;
  const hostP = d.players?.[d.meta?.host];
  $('#hostOff').classList.toggle('hide', G.isHost || !hostP || hostP.online !== false);
  showReactions();
  const ph = st().phase || 'lobby';
  if (ph === 'lobby') { renderLobby(); show('lobby'); stopAudio(); }
  else if (ph === 'pick' && d.game) { renderPick(); show('pick'); }
  else if (ph === 'play' && d.game) { renderBattle(); show('battle'); if (!G.isHost) syncGuestAudio(); else hostCheck(); }
  else if (ph === 'result' && d.game) { const first = screen !== 'result'; renderResult(); show('result'); stopAudio(); if (first) confetti(); }
}

function renderPlayers() {
  const host = G.room?.meta?.host;
  const html = playersAll().map(p => `<span class="${p.online ? '' : 'off'}">${p.id === host ? '👑 ' : ''}${esc(p.name)}${p.id === R.me() ? ' (toi)' : ''}${G.isHost && p.id !== host ? ` <button class="kick" data-id="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">✕</button>` : ''}</span>`).join('') || '<span class="mute">Personne pour l\'instant</span>';
  if ($('#players').dataset.h !== html) { $('#players').dataset.h = html; $('#players').innerHTML = html; }
}
$('#players').addEventListener('click', e => {
  const b = e.target.closest('.kick'); if (!b || !G.isHost) return;
  R.kick(G.code, b.dataset.id).then(() => toast('Joueur retiré.')).catch(err => toast('Impossible : ' + err.message));
});
function renderLobby() {
  $('#hostPick').classList.toggle('hide', !G.isHost);
  $('#guestWait').classList.toggle('hide', G.isHost);
  if (!G.isHost) {
    const h = playersAll().find(p => p.id === G.room.meta.host);
    $('#guestWaitMsg').textContent = (h ? h.name : "L'hôte") + ' prépare la partie. Elle démarre toute seule, garde cette page ouverte.';
  }
}
$('#closeRoom').onclick = async () => {
  if (!G.isHost) return;
  await R.close(G.code).catch(e => toast(e.message));
  try { localStorage.removeItem('ab_room'); } catch (e) {}
  location.href = BASE;
};

/* =========================================================
   Hôte : préparation de la partie
   ========================================================= */
// Champ artiste avec suggestions pendant la frappe
function makePicker(root, onPick, placeholder = 'Tape le nom d\'un artiste…', multi = false) {
  root.innerHTML = `<div class="ac"><input placeholder="${esc(placeholder)}" autocomplete="off" role="combobox" aria-expanded="false"><div class="acl hide" role="listbox"></div></div><div class="picked"></div>`;
  const inp = root.querySelector('input'), list = root.querySelector('.acl'), picked = root.querySelector('.picked');
  let t, items = [], hi = -1, reqId = 0;
  const close = () => { list.classList.add('hide'); inp.setAttribute('aria-expanded', 'false'); hi = -1; };
  const render = () => {
    list.innerHTML = items.map((a, i) => `<button type="button" role="option" class="${i === hi ? 'hi' : ''}" data-i="${i}">${img(a.images) ? `<img src="${esc(img(a.images))}" alt="">` : '<span class="ph"></span>'}<span>${esc(a.name)}${a.genres?.[0] ? `<br><small class="mute">${esc(a.genres[0])}</small>` : ''}</span></button>`).join('') || '<button type="button" disabled>Aucun artiste trouvé</button>';
    list.classList.remove('hide'); inp.setAttribute('aria-expanded', 'true');
  };
  const choose = a => { close(); if (multi) { inp.value = ''; onPick(a); return; } inp.value = a.name; set(a); onPick(a); };
  const set = a => { picked.innerHTML = a ? `${img(a.images) ? `<img src="${esc(img(a.images))}" alt="">` : ''}<b>${esc(a.name)}</b>` : ''; };
  inp.addEventListener('input', () => {
    clearTimeout(t); const q = inp.value.trim();
    if (q.length < 2) { close(); return; }
    t = setTimeout(async () => { const my = ++reqId; try { const r = await SRC().searchArtists(q); if (my !== reqId) return; items = r; hi = -1; render(); } catch (e) { close(); } }, 220);
  });
  inp.addEventListener('keydown', e => {
    if (list.classList.contains('hide')) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(items.length - 1, hi + 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, hi - 1); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); const a = items[hi < 0 ? 0 : hi]; if (a) choose(a); }
    else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', e => { const b = e.target.closest('button[data-i]'); if (b) { e.preventDefault(); choose(items[+b.dataset.i]); } });
  inp.addEventListener('blur', () => setTimeout(close, 150));
  return {
    set: a => { inp.value = a ? a.name : ''; set(a); },
    team: list => { picked.innerHTML = list.map(a => `<span class="chip">${img(a.images) ? `<img src="${esc(img(a.images))}" alt="">` : ''}<b>${esc(a.name)}</b><button type="button" data-rm="${esc(a.id)}" aria-label="Retirer cet artiste">✕</button></span>`).join(''); }
  };
}
let pickMain, pickA, pickB, setupReady = false;
function initSetup() {
  if (setupReady) return; setupReady = true;
  pickMain = makePicker($('#pickMain'), a => loadArtist(a));
  pickA = makePicker($('#pickA'), a => addTeam('teamA', a), 'Ajoute un artiste…', true);
  pickB = makePicker($('#pickB'), a => addTeam('teamB', a), 'Ajoute un artiste…', true);
  for (const [id, k] of [['pickA', 'teamA'], ['pickB', 'teamB']]) $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; H[k] = H[k].filter(a => a.id !== b.dataset.rm); renderTeams(); });
  const saved = LS.get('setup');
  if (saved) for (const [k, v] of Object.entries(saved)) { const el = document.getElementById(k); if (el) el.value = v; }
  refreshDevices();
  renderSetup();
}
// Artiste vs Artiste : jusqu'à 4 artistes par équipe
function addTeam(k, a) {
  const other = k === 'teamA' ? H.teamB : H.teamA;
  if (H[k].some(x => x.id === a.id)) return;
  if (other.some(x => x.id === a.id)) { toast("Déjà dans l'autre équipe."); return; }
  if (H[k].length >= 4) { toast('Équipe pleine (4 artistes max).'); return; }
  H[k] = [...H[k], a]; renderTeams();
}
function renderTeams() { pickA.team(H.teamA); pickB.team(H.teamB); renderSetup(); }
const needAlbums = () => H.mode === 'albums' || (H.mode === 'tourney' && H.tsrc === 'album');
$('#modes').addEventListener('click', e => { const b = e.target.closest('.mode'); if (!b) return; const m = b.dataset.mode; if (QUIZ.includes(m) && !QUIZ.includes(H.mode)) H.tsrc = m === 'tier' ? 'album' : 'cat'; if (m === 'year' && H.tsrc === 'album') H.tsrc = 'cat'; H.mode = m; renderSetup(); if (H.artist && needAlbums() && !H.albums.length) fetchAlbums(); else renderAlbums(); });
$('#tsrc').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; H.tsrc = b.dataset.v; renderSetup(); if (H.tsrc === 'playlist' || H.tsrc === 'mix') loadPlaylists(); if (H.artist && needAlbums() && !H.albums.length) fetchAlbums(); else renderAlbums(); });
$('#pmode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; H.pmode = b.dataset.v; if (H.pmode === 'random') { H.A = H.B = null; } if (H.pmode === 'one') H.B = null; renderAlbums(); renderSetup(); });
$('#fromPls').addEventListener('toggle', () => { if ($('#fromPls').open) loadPlaylists(); });

const vis = (id, on) => $('#' + id).classList.toggle('hide', !on);
const SRC = () => H.useSpotify ? SP : DZ; // source musicale : Spotify si connecté, sinon Deezer sans compte
function renderCats() {
  $('#cats').innerHTML = CATEGORIES.map(c => `<button class="cat ${H.cats.has(c.id) ? 'on' : ''}" data-id="${c.id}">${esc(c.label)}</button>`).join('');
}
$('#cats').addEventListener('click', e => {
  const b = e.target.closest('.cat'); if (!b) return;
  if (H.cats.has(b.dataset.id)) H.cats.delete(b.dataset.id); else H.cats.add(b.dataset.id);
  renderSetup();
});
function canLaunch() {
  if (H.mode === 'albums') return !!H.artist && H.albums.length >= 2 && (H.pmode === 'random' || (H.pmode === 'one' && H.A) || (H.A && H.B));
  if (H.mode === 'artists') return H.teamA.length > 0 && H.teamB.length > 0;
  if (H.mode === 'whosong') return true;
  const quiz = QUIZ.includes(H.mode);
  if (quiz && H.tsrc === 'cat') return H.cats.size > 0;
  if (H.mode === 'tourney' || quiz) return H.tsrc === 'album' ? !!H.tAlbum : H.tsrc === 'artist' ? !!H.artist : H.tsrc === 'mix' ? quiz : !!H.tPlaylist;
  return false;
}
function renderSetup() {
  for (const b of $$('.mode')) b.classList.toggle('on', b.dataset.mode === H.mode);
  for (const b of $$('#tsrc button')) b.classList.toggle('on', b.dataset.v === H.tsrc);
  for (const b of $$('#pmode button')) b.classList.toggle('on', b.dataset.v === H.pmode);
  const m = H.mode, bt = m === 'blindtest' || m === 'heardle', quiz = QUIZ.includes(m), who = m === 'whosong', t = m === 'tourney' || quiz;
  if (!quiz && (H.tsrc === 'mix' || H.tsrc === 'cat')) H.tsrc = 'playlist';
  if (m === 'year' && H.tsrc === 'album') H.tsrc = 'cat';
  vis('pTSource', t); vis('tsizeWrap', m === 'tourney'); vis('mixTab', quiz); vis('catTab', quiz); vis('albumTab', m !== 'year');
  vis('pCats', quiz && H.tsrc === 'cat');
  if (quiz && H.tsrc === 'cat') renderCats();
  vis('pArtist', m === 'albums' || (t && (H.tsrc === 'album' || H.tsrc === 'artist')));
  $('#pArtistTitle').textContent = t ? '3. Choisis l\'artiste' : '2. Choisis l\'artiste';
  vis('pArtists', m === 'artists');
  vis('pPlaylist', t && H.tsrc === 'playlist');
  vis('pAlbums', !!H.artist && (m === 'albums' || (t && H.tsrc === 'album')));
  $('#pAlbumsTitle').textContent = t ? '4. Choisis l\'album' : '3. Les albums';
  vis('pmode', m === 'albums'); vis('slots', m === 'albums');
  vis('roundsWrap', m !== 'tourney' && !who); vis('revealWrap', !t && !who); vis('orderWrap', m === 'albums');
  vis('timerWrap', ['albums', 'artists', 'tourney', 'popular'].includes(m)); vis('blindWrap', ['albums', 'artists', 'tourney'].includes(m));
  for (const e of $$('.btOpt')) e.classList.toggle('hide', !bt);
  for (const e of $$('.wsOpt')) e.classList.toggle('hide', !who);
  $('#dur').parentElement.classList.toggle('hide', m === 'heardle');
  $('#startAt').parentElement.classList.toggle('hide', m === 'heardle' || who);
  $('#durLbl').textContent = bt || m === 'year' ? 'Temps pour répondre' : m === 'tier' ? 'Temps pour classer' : who ? 'Écoute par son' : 'Écoute par morceau';
  vis('optPanel', !!m && canLaunch());
  $('#launchBtn').disabled = !canLaunch();
  if (m === 'albums') renderSlots();
}
async function loadPlaylists() {
  if (H.playlists) return;
  H.playlists = [];
  if (!H.useSpotify) { H.playlists = LS.get('dzPls') || []; renderPlaylists(); refreshDzUser(); return; }
  try {
    const pls = await SP.myPlaylists();
    const mine = pls.filter(p => p.owner?.id === H.me?.id);
    H.playlists = mine.length ? mine : pls;
  } catch (e) { toast('Impossible de charger tes playlists : ' + e.message); }
  renderPlaylists();
}
function renderPlaylists() {
  const html = H.playlists.length ? H.playlists.map(p => `<button class="pl" data-id="${esc(p.id)}">${img(p.images) ? `<img src="${esc(img(p.images))}" alt="" loading="lazy">` : '<div class="ph"></div>'}${esc(p.name)}</button>`).join('') : `<span class="mute">${H.useSpotify ? 'Aucune playlist à toi.' : 'Ajoute ton compte Deezer sur l\'accueil, ou colle le lien d\'une playlist ci-dessus.'}</span>`;
  $('#pls').innerHTML = html; $('#tpls').innerHTML = html;
  $('#artPl').innerHTML = '<option value="">toutes mes playlists</option>' + H.playlists.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  renderSetup();
}
/* ---------- Compte Deezer (sans connexion : profil public retrouvé par pseudo) ---------- */
function renderDzBox() {
  const u = LS.get('dzUser');
  vis('dzOff', !u); vis('dzOn', !!u);
  if (u) { $('#dzName').textContent = u.name; const n = (LS.get('dzPls') || []).length; $('#dzCount').textContent = n ? `${n} playlist${n > 1 ? 's' : ''} publique${n > 1 ? 's' : ''} trouvée${n > 1 ? 's' : ''}.` : 'Aucune playlist publique trouvée.'; }
}
function mergeDzPls(found) {
  const map = new Map((LS.get('dzPls') || []).map(p => [p.id, p]));
  for (const p of found) map.set(p.id, p);
  const all = [...map.values()].slice(-80);
  LS.set('dzPls', all);
  if (!H.useSpotify && H.playlists) { H.playlists = all; renderPlaylists(); }
  return all;
}
async function useDzUser(u) {
  $('#dzUsers').innerHTML = '<span class="mute small">Recherche…</span>';
  try {
    if (!u.name || u.name.startsWith('Profil ')) u = await DZ.getUser(u.id).catch(() => u);
    const found = await DZ.userPlaylists(u.id);
    LS.set('dzUser', u); mergeDzPls(found);
    $('#dzUsers').innerHTML = ''; $('#dzUserQ').value = '';
    toast(found.length ? `Compte Deezer enregistré ! (${found.length} playlist${found.length > 1 ? 's' : ''})` : 'Compte enregistré, mais aucune playlist publique pour l\'instant.');
  } catch (err) { $('#dzUsers').innerHTML = ''; toast('Deezer non joignable pour le moment.'); }
  renderDzBox();
}
async function refreshDzUser() {
  const u = LS.get('dzUser'); if (!u) return;
  try { mergeDzPls(await DZ.userPlaylists(u.id)); renderDzBox(); } catch { }
}
let dzUsersFound = [];
$('#dzForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('#dzUserQ').value.trim(); if (!q) return;
  const m = q.match(/deezer\.com\/(?:[a-z]{2}\/)?(?:profile|user)\/(\d+)/i);
  if (m) return useDzUser({ id: m[1], name: 'Profil ' + m[1], img: '' });
  if (/deezer\.page\.link|link\.deezer\.com/i.test(q)) { toast('Ce lien court ne marche pas ici : tape plutôt ton pseudo Deezer.'); return; }
  $('#dzUsers').innerHTML = '<span class="mute small">Recherche…</span>';
  try { dzUsersFound = await DZ.searchUsers(q); }
  catch { dzUsersFound = []; }
  $('#dzUsers').innerHTML = dzUsersFound.length
    ? '<p class="mute small">C\'est toi ? Touche ton profil :</p>' + dzUsersFound.map((u, k) => `<button type="button" class="dzu" data-k="${k}">${u.img ? `<img src="${esc(u.img)}" alt="">` : '<span class="ph"></span>'}<span>${esc(u.name)}</span></button>`).join('')
    : '<span class="mute small">Aucun profil Deezer trouvé avec ce nom.</span>';
});
$('#dzUsers').addEventListener('click', e => { const b = e.target.closest('.dzu'); if (b) useDzUser(dzUsersFound[+b.dataset.k]); });
$('#dzLogout').onclick = () => { LS.set('dzUser', null); LS.set('dzPls', []); if (!H.useSpotify) H.playlists = null; renderDzBox(); };

for (const f of $$('.dzlink')) f.addEventListener('submit', async e => {
  e.preventDefault();
  const inp = f.querySelector('input'), btn = f.querySelector('button');
  btn.disabled = true;
  try {
    const found = await DZ.playlistsFromLink(inp.value);
    const map = new Map((H.playlists || []).map(p => [p.id, p]));
    for (const p of found) map.set(p.id, p);
    H.playlists = [...map.values()]; LS.set('dzPls', H.playlists.slice(-60));
    inp.value = ''; renderPlaylists(); toast(found.length > 1 ? `${found.length} playlists ajoutées !` : 'Playlist ajoutée !');
  } catch (err) { toast('Impossible de charger : ' + err.message); }
  btn.disabled = false;
});
$('#pls').addEventListener('click', async e => {
  const b = e.target.closest('.pl'); if (!b) return;
  for (const x of $$('#pls .pl')) x.classList.toggle('on', x === b);
  $('#artists').innerHTML = '<span class="mute">Lecture de la playlist…</span>';
  try {
    const m = new Map();
    for (const t of await SRC().playlistTracks(b.dataset.id)) for (const a of t.artists || []) { if (!a.id) continue; const c = m.get(a.id) || { id: a.id, name: a.name, n: 0 }; c.n++; m.set(a.id, c); }
    const arr = [...m.values()].sort((x, y) => y.n - x.n);
    $('#artists').innerHTML = arr.length ? arr.map(a => `<button data-id="${esc(a.id)}" data-name="${esc(a.name)}">${esc(a.name)} <small>${a.n}</small></button>`).join('') : '<span class="mute">Rien de lisible ici.</span>';
  } catch (err) { $('#artists').innerHTML = '<span class="mute">Lecture impossible (' + esc(err.message) + ').</span>'; }
});
$('#artists').addEventListener('click', async e => {
  const b = e.target.closest('button[data-id]'); if (!b) return;
  let a = { id: b.dataset.id, name: b.dataset.name };
  try { a = await SRC().getArtist(a.id); } catch (err) {}
  pickMain.set(a); loadArtist(a);
});
$('#pArtists').addEventListener('pointerenter', () => loadPlaylists(), { once: true });
$('#randArt').onclick = async () => {
  const btn = $('#randArt'); btn.disabled = true; btn.textContent = '🎲 Tirage…';
  try {
    await loadPlaylists();
    let pls = $('#artPl').value ? [H.playlists.find(p => p.id === $('#artPl').value)] : shuffle([...H.playlists]).slice(0, 4);
    const counts = new Map();
    for (const pl of pls.filter(Boolean)) for (const t of await SRC().playlistTracks(pl.id).catch(() => [])) for (const a of t.artists || []) if (a.id) counts.set(a.id, (counts.get(a.id) || 0) + 1);
    const ids = shuffle([...counts.keys()]);
    if (ids.length < 2) throw new Error("pas assez d'artistes différents dans cette playlist");
    const [a, b] = await Promise.all(ids.slice(0, 2).map(id => SRC().getArtist(id)));
    H.teamA = [a]; H.teamB = [b]; renderTeams();
  } catch (e) { toast('Tirage impossible : ' + e.message); }
  btn.disabled = false; btn.textContent = '🎲 2 artistes au hasard';
};
$('#tpls').addEventListener('click', e => {
  const b = e.target.closest('.pl'); if (!b) return;
  for (const x of $$('#tpls .pl')) x.classList.toggle('on', x === b);
  H.tPlaylist = H.playlists.find(p => p.id === b.dataset.id); renderSetup();
});

async function loadArtist(a) {
  H.artist = a; H.A = H.B = H.tAlbum = null; H.albums = [];
  renderSetup();
  if (H.mode === 'tourney' && H.tsrc === 'artist') return;
  $('#albums').innerHTML = '<span class="mute">Chargement des albums…</span>';
  vis('pAlbums', true);
  await fetchAlbums();
  $('#pAlbums').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function fetchAlbums() {
  try { H.albums = await SRC().artistAlbums(H.artist.id, $('#withSingles').checked); }
  catch (e) { $('#albums').innerHTML = '<span class="mute">Impossible de charger les albums (' + esc(e.message) + ').</span>'; return; }
  renderAlbums(); renderSetup();
}
$('#withSingles').onchange = fetchAlbums;
function renderAlbums() {
  const random = H.mode === 'albums' && H.pmode === 'random';
  vis('albums', !random);
  const sel = a => H.mode === 'tourney' ? (H.tAlbum?.id === a.id ? 'selA' : '') : `${H.A?.id === a.id ? 'selA' : ''} ${H.B?.id === a.id ? 'selB' : ''}`;
  $('#albums').innerHTML = H.albums.length ? H.albums.map(a => `<button class="alb ${sel(a)}" data-id="${esc(a.id)}"><img src="${esc(img(a.images))}" alt="" loading="lazy">${esc(a.name)}<small>${esc((a.release_date || '').slice(0, 4))}${a.total_tracks ? ` · ${a.total_tracks} titres` : ''}</small></button>`).join('')
    : '<p class="mute">Aucun album. Coche « Inclure singles et EP ».</p>';
}
const slotHTML = (a, l) => a ? `<img src="${esc(img(a.images))}" alt=""><div><b>${esc(a.name)}</b><small>${esc((a.release_date || '').slice(0, 4))}${a.total_tracks ? ` · ${a.total_tracks} titres` : ''}</small></div>` : `<span class="mute">${l}</span>`;
function renderSlots() {
  const sur = '🎲 Surprise !';
  const sa = H.pmode === 'random', sb = H.pmode !== 'choose';
  $('#slotA').innerHTML = sa ? sur : slotHTML(H.A, 'Clique un album');
  $('#slotB').innerHTML = sb ? sur : slotHTML(H.B, 'Clique un 2e album');
  $('#slotA').className = 'slot a' + (sa ? ' surprise' : H.A ? ' on' : '');
  $('#slotB').className = 'slot b' + (sb ? ' surprise' : H.B ? ' on' : '');
}
$('#albums').addEventListener('click', e => {
  const b = e.target.closest('.alb'); if (!b) return;
  const a = H.albums.find(x => x.id === b.dataset.id);
  if (H.mode === 'tourney') H.tAlbum = a;
  else if (H.pmode === 'one') H.A = H.A?.id === a.id ? null : a;
  else if (H.A?.id === a.id) H.A = null; else if (H.B?.id === a.id) H.B = null; else if (!H.A) H.A = a; else H.B = a;
  renderAlbums(); renderSetup();
  if (canLaunch()) $('#optPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$('#slotA').onclick = () => { if (H.pmode !== 'random') { H.A = null; renderAlbums(); renderSetup(); } };
$('#slotB').onclick = () => { if (H.pmode === 'choose') { H.B = null; renderAlbums(); renderSetup(); } };

async function refreshDevices() {
  const sel = $('#device'); const cur = sel.value || LS.get('device');
  let devs = []; if (H.useSpotify) try { devs = await SP.devices(); } catch (e) {}
  const opts = [];
  if (SP.sdkDevice()) opts.push({ id: SP.sdkDevice(), name: 'Ce navigateur (Spotify)' });
  for (const d of devs) if (d.id && d.id !== SP.sdkDevice()) opts.push({ id: d.id, name: d.name + ' (Spotify)' });
  opts.push({ id: '', name: H.useSpotify ? 'Extraits 30 s (sans Spotify)' : 'Extraits 30 s' });
  sel.innerHTML = opts.map(o => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('');
  if (opts.some(o => o.id === cur)) sel.value = cur;
}
$('#refreshDev').onclick = refreshDevices;
$('#device').onchange = () => LS.set('device', $('#device').value);

/* =========================================================
   Hôte : construction et lancement de la partie
   ========================================================= */
const pack = (t, pv) => ({
  name: t.name, num: t.track_number || null, uri: t.uri, ms: t.duration_ms || 0, preview: pv || null,
  img: img(t.album?.images, true), sub: t.album?.name || '', artist: t.artists?.[0]?.name || ''
});
const STAGE = n => n === 1 ? 'Finale' : n === 2 ? 'Demi-finale' : n === 4 ? 'Quart de finale' : n === 8 ? 'Huitième de finale' : 'Tour';
const pairUp = (list, stage) => { const out = []; for (let i = 0; i + 1 < list.length; i += 2) out.push({ a: list[i], b: list[i + 1], stage }); return out; };
const dedupe = list => { const s = new Set(); return list.filter(t => { const k = t.name.toLowerCase().replace(/\s*[\(\[-].*$/, '').trim(); if (s.has(k)) return false; s.add(k); return true; }); };

// Tire au hasard n morceaux en privilégiant ceux qui ont un extrait audio pour les invités
async function withPreviews(list, n, keep) {
  const todo = keep ? [...list] : shuffle([...list]), ok = [], ko = [];
  const worker = async () => {
    while (todo.length && ok.length < n) {
      const t = todo.shift();
      if (!(t.id in H.previews)) H.previews[t.id] = t._preview || await findPreview(t.artists?.[0]?.name || '', t.name, t.album?.name || '');
      (H.previews[t.id] ? ok : ko).push(t);
      $('#launchMsg').textContent = `Je cherche des morceaux avec du son… ${Math.min(ok.length, n)}/${n}`;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return ok.slice(0, n).concat(ko).slice(0, n);
}

async function buildGame() {
  const nWanted = v => v === 'all' ? 99 : +v;
  const settings = { dur: +$('#dur').value, chrono: +$('#timer').value, revealEach: $('#reveal').value === 'each', startAt: $('#startAt').value, blind: $('#blind').value === '1' };
  if (H.mode === 'albums') {
    let A = H.A, B = H.B;
    if (H.pmode === 'random') [A, B] = shuffle([...H.albums]).slice(0, 2);
    if (H.pmode === 'one') B = pick(H.albums.filter(x => x.id !== A.id));
    let [{ tracks: tA, album: fa }, { tracks: tB, album: fb }] = await Promise.all([SRC().albumTracks(A.id), SRC().albumTracks(B.id)]);
    tA = cleanList(tA); tB = cleanList(tB); // sans skits ni interludes
    const n = Math.min(tA.length, tB.length), want = Math.min(n, nWanted($('#rounds').value));
    let ia = [...Array(n).keys()], ib;
    if ($('#order').value === 'rand') { shuffle(ia); ib = shuffle([...ia]); }
    else { if (want < n) ia = shuffle(ia).slice(0, want).sort((x, y) => x - y); ib = ia; }
    const rounds = ia.slice(0, want).map((k, j) => ({ a: tA[k], b: tB[ib[j]] }));
    return { mode: 'versus', kind: 'albums', title: H.artist.name, sideA: { name: fa.name, img: img(fa.images, true) }, sideB: { name: fb.name, img: img(fb.images, true) }, rounds, settings };
  }
  if (H.mode === 'artists') {
    $('#launchMsg').textContent = 'Je cherche leurs plus gros titres…';
    // Chaque équipe : les tubes de chaque artiste, mélangés à tour de rôle
    const team = async list => {
      const ls = await Promise.all(list.map(a => hits(a).then(l => shuffle(dedupe(cleanList(l)).slice(0, 25))).catch(() => [])));
      const out = []; for (let k = 0; ls.some(l => l.length); k++) for (const l of ls) if (l.length) out.push(l.shift());
      return out;
    };
    const [pA, pB] = await Promise.all([team(H.teamA), team(H.teamB)]);
    const n = Math.min(pA.length, pB.length, nWanted($('#rounds').value));
    if (n < 1) throw new Error('Pas assez de morceaux trouvés.');
    const a = await withPreviews(pA, n, true), b = await withPreviews(pB, n, true);
    const nm = l => l.map(x => x.name).join(' + ');
    return { mode: 'versus', kind: 'artists', title: nm(H.teamA) + ' vs ' + nm(H.teamB), sideA: { name: nm(H.teamA), img: img(H.teamA[0].images, true) }, sideB: { name: nm(H.teamB), img: img(H.teamB[0].images, true) }, rounds: a.map((t, i) => ({ a: t, b: b[i] })), settings };
  }
  // Tournoi et blind test : même choix de source
  let pool, title;
  if (H.tsrc === 'cat') {
    $('#launchMsg').textContent = 'Je prépare les meilleurs titres…';
    pool = await categoryPool([...H.cats], n => { $('#launchMsg').textContent = `Je prépare les meilleurs titres… (${n})`; });
    for (const t of pool) H.previews[t.id] = t._preview;
    title = CATEGORIES.filter(c => H.cats.has(c.id)).map(c => c.label.replace(/^\S+\s/, '')).join(' + ');
  } else if (H.tsrc === 'mix') {
    $('#launchMsg').textContent = 'Je mélange tes playlists…';
    await loadPlaylists();
    const pls = shuffle([...H.playlists]).slice(0, 6);
    pool = (await Promise.all(pls.map(p => SRC().playlistTracks(p.id).catch(() => [])))).flat(); title = 'Mes playlists';
  } else if (H.tsrc === 'album') { pool = (await SRC().albumTracks(H.tAlbum.id)).tracks; title = H.tAlbum.name; }
  else if (H.tsrc === 'artist') { $('#launchMsg').textContent = 'Je cherche ses plus gros titres…'; pool = (await hits(H.artist)).slice(0, 40); title = H.artist.name; }
  else { pool = await SRC().playlistTracks(H.tPlaylist.id); title = H.tPlaylist.name; }
  pool = dedupe(cleanList(pool));
  if (H.mode === 'blindtest' || H.mode === 'heardle') return buildBlindTest(pool, title, settings);
  if (H.mode === 'year') return buildYear(pool, title, settings);
  if (H.mode === 'tier') return buildTier(pool, title, settings);
  if (H.mode === 'popular') return buildPopular(pool, title, settings);
  let size = +$('#tsize').value;
  while (size > pool.length) size /= 2;
  if (size < 2) throw new Error('Pas assez de morceaux pour un tournoi.');
  const entrants = shuffle(await withPreviews(pool, size));
  return { mode: 'tourney', title, size, rounds: pairUp(entrants, 0), settings: { ...settings, revealEach: true } };
}

const normTxt = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Retrouve le morceau sur Spotify pour que l'hôte l'entende en entier (sinon : extrait)
async function mapToSpotify(list) {
  const todo = list.filter(t => !t.uri);
  const worker = async () => { while (todo.length) { const t = todo.shift(); try { const d = await SP.sp('/search?' + new URLSearchParams({ q: `track:"${t.name}" artist:"${t.artists[0].name}"`, type: 'track', limit: 1 })); t.uri = d.tracks?.items?.[0]?.uri || null; } catch (e) {} } };
  await Promise.all([worker(), worker(), worker()]);
}
// Les plus gros titres d'un artiste : classement Deezer (même connecté à Spotify)
async function hits(a) {
  if (!H.useSpotify) return DZ.artistPool(a.id);
  const r = await DZ.searchArtists(a.name).catch(() => []);
  const m = r.find(x => normTxt(x.name) === normTxt(a.name)) || r[0];
  return m ? DZ.artistPool(m.id) : SP.artistPool(a.id);
}
// Lance fn sur chaque élément, 4 à la fois
async function each(list, fn) { const todo = [...list]; const w = async () => { while (todo.length) await fn(todo.shift()); }; await Promise.all([w(), w(), w(), w()]); }

/* ---------- Devine l'année ---------- */
const BADREL = /\b(remaster(ed)?|deluxe|anniversary|best of|greatest hits|anthology|collection|essential|hits|édition|edition)\b/i;
async function yearOf(t) {
  if (t._year !== undefined) return t._year;
  let d = t.album?.release_date || '';
  if (!d && String(t.id).startsWith('dz')) { try { d = (await jsonp('https://api.deezer.com/track/' + String(t.id).slice(2) + '?output=jsonp')).release_date || ''; } catch (e) {} }
  const y = +String(d).slice(0, 4);
  return (t._year = y >= 1940 && y <= new Date().getFullYear() ? y : null);
}
async function buildYear(pool, title, settings) {
  const n = Math.min(pool.length, $('#rounds').value === 'all' ? 30 : +$('#rounds').value);
  const cand = shuffle(pool.filter(t => !BADREL.test(t.album?.name || ''))).slice(0, n * 3), got = [];
  let done = 0;
  await each(cand, async t => { if (got.length >= n * 2) return; if (await yearOf(t)) got.push(t); done++; $('#launchMsg').textContent = `Je cherche les années de sortie… ${Math.min(got.length, n)}/${n}`; });
  if (got.length < 3) throw new Error('Pas assez de morceaux avec une année de sortie.');
  const picked = (await withPreviews(got, n)).filter(t => H.previews[t.id]);
  if (!picked.length) throw new Error('Aucun extrait audio trouvé pour ces morceaux.');
  if (H.device) await mapToSpotify(picked);
  const now = new Date().getFullYear();
  H.bt = [];
  const rounds = picked.map(t => {
    const y = t._year, ys = [y];
    for (const d of shuffle([-12, -8, -5, -3, 3, 5, 8, 12])) { const v = y + d; if (ys.length < 4 && v >= 1950 && v <= now && !ys.some(x => Math.abs(x - v) < 2)) ys.push(v); }
    const opts = ys.sort((a, b) => a - b).map(String);
    const full = pack(t, H.previews[t.id]); full.sub = (full.sub ? full.sub + ' · ' : '') + y;
    H.bt.push({ ans: opts.indexOf(String(y)), a: full });
    return { a: { uri: full.uri, preview: full.preview, ms: full.ms }, opts, kind: 'year' };
  });
  return { mode: 'year', title, rounds, settings: { ...settings, revealEach: true, chrono: 0, blind: true, speed: $('#btSpeed').value === '1' } };
}

/* ---------- Tier list ---------- */
async function buildTier(pool, title, settings) {
  const n = Math.min(pool.length, $('#rounds').value === 'all' ? 20 : +$('#rounds').value);
  if (n < 3) throw new Error('Il faut au moins 3 morceaux pour une tier list.');
  const picked = await withPreviews(pool, n, H.tsrc === 'album'); // un album : dans l'ordre des pistes
  if (H.device) await mapToSpotify(picked);
  H.bt = [];
  const rounds = picked.map(t => ({ a: pack(t, H.previews[t.id]), opts: TIERS, kind: 'tier', ans: -1 }));
  return { mode: 'tier', title, rounds, settings: { ...settings, revealEach: true, chrono: 0, blind: false } };
}

/* ---------- Le plus écouté ? ---------- */
async function rankOf(t) {
  if (t._rank != null) return t._rank;
  try { const d = await jsonp('https://api.deezer.com/search?' + new URLSearchParams({ q: `artist:"${t.artists?.[0]?.name || ''}" track:"${t.name}"`, limit: 1, output: 'jsonp' })); t._rank = d.data?.[0]?.rank || 0; }
  catch (e) { t._rank = 0; }
  return t._rank;
}
async function buildPopular(pool, title, settings) {
  const want = Math.min(Math.floor(pool.length / 2), $('#rounds').value === 'all' ? 15 : +$('#rounds').value);
  if (want < 1) throw new Error('Pas assez de morceaux.');
  const list = await withPreviews(pool, Math.min(pool.length, want * 2 + 8));
  let done = 0;
  await each(list, async t => { await rankOf(t); done++; $('#launchMsg').textContent = `Je vérifie la popularité… ${done}/${list.length}`; });
  const ok = shuffle(list.filter(t => t._rank > 0)), used = new Set(), rounds = [];
  // Des duels avec un vrai écart de popularité (score Deezer), pour que ce ne soit pas du pile ou face
  for (const gap of [40000, 20000, 5000, 1]) for (const a of ok) {
    if (rounds.length >= want || used.has(a.id)) continue;
    const b = ok.find(x => !used.has(x.id) && x.id !== a.id && Math.abs(x._rank - a._rank) >= gap);
    if (!b) continue;
    used.add(a.id); used.add(b.id); rounds.push({ a, b });
  }
  if (!rounds.length) throw new Error('Impossible de trouver la popularité de ces morceaux.');
  H.bt = []; H.pop = rounds.map(r => r.a._rank > r.b._rank ? 'a' : 'b');
  return { mode: 'versus', kind: 'pop', title, sideA: { name: '◀', img: '' }, sideB: { name: '▶', img: '' }, rounds, settings: { ...settings, revealEach: true, blind: false } };
}

async function buildBlindTest(pool, title, settings) {
  if (pool.length < 3) throw new Error('Il faut au moins 3 morceaux pour un blind test.');
  const n = Math.min(pool.length, $('#rounds').value === 'all' ? 30 : +$('#rounds').value);
  const k = +$('#btOpts').value, guess = $('#btGuess').value;
  const picked = (await withPreviews(pool, n)).filter(t => H.previews[t.id]);
  if (!picked.length) throw new Error('Aucun extrait audio trouvé pour ces morceaux.');
  const artistOf = t => t.artists?.[0]?.name || '';
  if (H.device && H.mode !== 'heardle') await mapToSpotify(picked);
  const allArtists = [...new Set(pool.map(artistOf).filter(Boolean))];
  H.bt = [];
  const rounds = picked.map(t => {
    let kind = guess, correct, others;
    if (kind === 'artist' && allArtists.length >= k) {
      correct = artistOf(t);
      others = shuffle(allArtists.filter(a => normTxt(a) !== normTxt(correct))).slice(0, k - 1);
    } else {
      if (kind === 'artist') kind = 'title';
      const lab = x => kind === 'both' ? `${x.name} — ${artistOf(x)}` : x.name;
      correct = lab(t);
      const seen = new Set([normTxt(t.name)]);
      others = shuffle(pool.filter(x => x.id !== t.id)).filter(x => { const key = normTxt(x.name); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, k - 1).map(lab);
    }
    const opts = shuffle([correct, ...others]);
    const full = pack(t, H.previews[t.id]);
    H.bt.push({ ans: opts.indexOf(correct), a: full });
    // Nom, artiste et pochette ne sont envoyés qu'à la révélation (anti-triche)
    return { a: { uri: full.uri, preview: full.preview, ms: full.ms }, opts, kind };
  });
  return { mode: H.mode === 'heardle' ? 'heardle' : 'blindtest', title, rounds, settings: { ...settings, revealEach: true, chrono: 0, blind: true, speed: $('#btSpeed').value === '1', guess } };
}

async function launch() {
  const btn = $('#launchBtn'); btn.disabled = true;
  LS.set('setup', Object.fromEntries(['rounds', 'dur', 'timer', 'reveal', 'order', 'blind', 'startAt', 'tsize', 'btGuess', 'btOpts', 'btSpeed', 'wsN'].map(k => [k, $('#' + k).value])));
  try {
    await SP.activate();
    H.device = $('#device').value;
    if (H.mode === 'whosong') {
      await R.clearPicks(G.code); await R.clearAnswers(G.code); await R.clearVotes(G.code); await R.setPlay(G.code, null);
      await R.setGame(G.code, { id: Date.now(), mode: 'whosong', title: 'Qui a choisi ce son ?', n: +$('#wsN').value, settings: { dur: +$('#dur').value, startAt: '0', revealEach: true, chrono: 0, blind: true } });
      await R.setState(G.code, { phase: 'pick', step: null, chronoEnd: null });
      btn.disabled = false; return;
    }
    $('#launchMsg').textContent = 'Chargement des titres…';
    const g = await buildGame();
    if (g.mode === 'versus' || g.mode === 'tourney') {
    const tracks = g.rounds.flatMap(r => [r.a, r.b]);
    if (H.device) await mapToSpotify(tracks.filter(t => !t.uri));
    let done = 0;
    const todo = [...tracks];
    const worker = async () => { while (todo.length) { const t = todo.shift(); if (!(t.id in H.previews)) H.previews[t.id] = t._preview || await findPreview(t.artists?.[0]?.name || '', t.name, t.album?.name || ''); done++; $('#launchMsg').textContent = `Préparation des extraits ${done}/${tracks.length}…`; } };
    await Promise.all([worker(), worker(), worker(), worker()]);
    g.rounds = g.rounds.map(r => ({ a: pack(r.a, H.previews[r.a.id]), b: pack(r.b, H.previews[r.b.id]), stage: r.stage ?? null }));
    }
    g.id = Date.now();
    if (['blindtest', 'heardle', 'year'].includes(g.mode)) LS.set('bt_' + g.id, H.bt);
    if (g.kind === 'pop') LS.set('pop_' + g.id, H.pop);
    await R.clearVotes(G.code);
    await R.clearAnswers(G.code);
    await R.clearSkips(G.code);
    await R.setPlay(G.code, null);
    await R.setGame(G.code, g);
    $('#launchMsg').textContent = '';
    startRound(0);
  } catch (e) { toast('Erreur au lancement : ' + e.message); $('#launchMsg').textContent = ''; }
  btn.disabled = !canLaunch();
}
$('#launchBtn').onclick = launch;

/* =========================================================
   Hôte : moteur de partie
   ========================================================= */
const S = () => game().settings;
function startPos(t) {
  const v = S().startAt, len = S().dur * 1000;
  const p = v === 'mid' ? t.ms / 2 - len / 2 : v === 'rand' ? 20000 + Math.random() * Math.max(0, t.ms - len - 40000) : (+v) * 1000;
  return Math.max(0, Math.min(p, t.ms - len - 1000));
}
function hostStopAudio() { if (H.device) SP.pause(H.device); stopAudio(); }
async function hostPlay(i, side, my) {
  const t = TRK(game().rounds[i], side), dur = S().dur;
  await R.setPlay(G.code, { round: i, side, at: R.TS, dur });
  if (H.device) { try { await SP.play(H.device, t.uri, startPos(t)); } catch (e) { toast(e.status === 404 ? "Appareil Spotify introuvable : ouvre Spotify dessus, ou choisis « Extraits 30 s »." : 'Lecture Spotify impossible : ' + e.message); } }
  else playPreview(t.preview, 0, dur);
  await sleep(dur * 1000);
  if (my === H.seq) hostStopAudio();
}
async function runListen(i, my) {
  if (my == null) my = ++H.seq;
  clearTimeout(H.chronoT); clearTimeout(H.lastT); H.revealing = false;
  await R.setState(G.code, { step: 'listen', chronoEnd: null, last: null });
  await hostPlay(i, 'A', my); if (my !== H.seq) return;
  await sleep(500); if (my !== H.seq) return;
  await hostPlay(i, 'B', my); if (my !== H.seq) return;
  await R.setPlay(G.code, null);
  const c = S().chrono;
  await R.setState(G.code, { step: 'vote', chronoEnd: c ? R.now() + c * 1000 : null });
  if (c) H.chronoT = setTimeout(timeUp, c * 1000);
}
async function startRound(i) {
  const my = ++H.seq; clearTimeout(H.chronoT); clearTimeout(H.autoT); clearTimeout(H.lastT); H.revealing = false; stopAudio();
  await R.setPlay(G.code, null);
  H.liveSig = ''; H.hurry = null;
  await R.setState(G.code, { phase: 'play', round: i, rk: String(i), step: 'intro', chronoEnd: R.now() + 3200, nextAt: null, hurry: false, stage: 0, found: null, miss: null, last: null });
  await sleep(3200);
  if (my === H.seq) (isHeardle() ? runHeardle(i, my) : isBT() ? runBlind(i, my) : runListen(i, my));
}
// Heardle : extraits de plus en plus longs, tant que tout le monde n'a pas répondu
const doneOf = i => { const a = answersOf(i); return playersOn().every(p => a[p.id]); };
const skippedAll = (i, s) => { const a = answersOf(i), k = skipsOf(i); return playersOn().filter(p => !a[p.id]).every(p => (k[p.id] ?? -1) >= s); };
const HURRY = 15, AUTO_NEXT = 10;
// Bouton « Passer » : quand tous les joueurs sauf un veulent passer, on passe (le dernier ne marque pas)
const skipCount = i => Object.keys(skipsOf(i)).filter(id => playersOn().some(p => p.id === id)).length;
const skipNeed = () => Math.max(1, playersOn().length - 1);
// Attend ms millisecondes, ou moins si cond() devient vraie ; renvoie false si la manche a été interrompue
async function waitFor(ms, my, cond) { const end = Date.now() + ms; while (Date.now() < end) { await sleep(150); if (my !== H.seq) return false; if (cond && cond()) break; } return my === H.seq; }
async function runHeardle(i, my) {
  const t = game().rounds[i].a;
  H.hurry = null;
  const over = () => doneOf(i) || (H.hurry && Date.now() >= H.hurry);
  for (let s = 0; s < HSTEPS.length; s++) {
    if (my !== H.seq) return;
    const len = HSTEPS[s], start = R.now();
    await R.setState(G.code, { step: 'listen', stage: s, startAt: start, chronoEnd: H.hurry ? st().chronoEnd : null });
    await R.setPlay(G.code, { round: i, side: 'A', at: R.TS, dur: len, start: true });
    playClip(t.preview, len);
    if (!await waitFor(len * 1000 + 400, my, over)) return;
    if (over()) break;
    const win = HWIN[s];
    if (!H.hurry) await R.setState(G.code, { chronoEnd: R.now() + win * 1000 });
    if (!await waitFor(win * 1000, my, () => over() || skippedAll(i, s))) return;
    if (over()) break;
  }
  if (my === H.seq) reveal();
}
// Dès qu'un joueur trouve, les autres n'ont plus que HURRY secondes
function heardleCheck() {
  const s = st(), i = s.round;
  if (s.step !== 'listen') return;
  const key = (H.bt[i] || (LS.get('bt_' + game().id) || [])[i] || {}).ans;
  if (key == null) return;
  const all = Object.entries(answersOf(i)).sort((a, b) => (a[1].t || 0) - (b[1].t || 0));
  const found = all.filter(([, a]) => a.c === key).map(([id, a]) => ({ id, s: a.s ?? 0 }));
  const miss = all.filter(([, a]) => a.c !== key).map(([id]) => id);
  const sig = JSON.stringify([found, miss]);
  if (sig === H.liveSig) return;
  H.liveSig = sig;
  const upd = { found, miss };
  if (found.length && !H.hurry) { H.hurry = Date.now() + HURRY * 1000; upd.chronoEnd = R.now() + HURRY * 1000; upd.hurry = true; }
  R.setState(G.code, upd);
}
async function runBlind(i, my) {
  const t = game().rounds[i].a, dur = S().dur, start = R.now();
  await R.setState(G.code, { step: 'listen', startAt: start, chronoEnd: start + dur * 1000 });
  await R.setPlay(G.code, { round: i, side: 'A', at: R.TS, dur });
  if (H.device && t.uri) SP.play(H.device, t.uri, startPos(t)).catch(e => toast('Lecture Spotify impossible : ' + e.message));
  else { if (H.device) SP.pause(H.device); playPreview(t.preview, 0, dur); }
  H.chronoT = setTimeout(() => { if (my === H.seq) timeUp(); }, dur * 1000);
}
function stopAll() { H.seq++; clearTimeout(H.chronoT); hostStopAudio(); R.setPlay(G.code, null); }
const mustReveal = () => S().revealEach || isTourney() || isBT();
async function reveal() {
  stopAll();
  const i = st().round;
  if (isTourney()) {
    const vs = Object.values(votesOf(i)); const a = vs.filter(v => v === 'A').length, b = vs.filter(v => v === 'B').length;
    await R.setWinner(G.code, i, a > b ? 'a' : b > a ? 'b' : pick(['a', 'b']));
  }
  if (isPop()) { const w = (H.pop.length ? H.pop : LS.get('pop_' + game().id) || [])[i]; if (w) await R.setWinner(G.code, i, w); }
  if (isBT()) {
    const keys = H.bt.length ? H.bt : (LS.get('bt_' + game().id) || []);
    const k = keys[i] || { ans: -1, a: game().rounds[i].a };
    await R.setRoundInfo(G.code, i, { ans: k.ans, a: k.a, st: st().startAt || R.now(), ...(k.owner ? { owner: k.owner } : {}) });
  }
  if (isHeardle()) {
    const t = game().rounds[i].a, last = i >= game().rounds.length - 1;
    await R.setState(G.code, { step: 'shown', chronoEnd: null, hurry: false, nextAt: last ? null : R.now() + AUTO_NEXT * 1000 });
    await R.setPlay(G.code, { round: i, side: 'A', at: R.TS, dur: 30, start: true, full: true });
    playClip(t.preview, 30);
    if (!last) { const my = H.seq; H.autoT = setTimeout(() => { if (my === H.seq && st().step === 'shown' && st().round === i) next(); }, AUTO_NEXT * 1000); }
    return;
  }
  const lastR = i >= game().rounds.length - 1, auto = isBT() && !lastR;
  await R.setState(G.code, { step: 'shown', chronoEnd: null, last: null, nextAt: auto ? R.now() + AUTO_NEXT * 1000 : null });
  if (auto) { const my = H.seq; H.autoT = setTimeout(() => { if (my === H.seq && st().step === 'shown' && st().round === i) next(); }, AUTO_NEXT * 1000); }
}
async function timeUp() {
  if (isHeardle()) return;
  if (isBT()) { if (st().step === 'listen') reveal(); return; }
  if (st().step !== 'vote') return;
  if (mustReveal()) reveal(); else { clearTimeout(H.chronoT); await R.setState(G.code, { step: 'locked', chronoEnd: null }); }
}
const allVoted = () => { const v = votesOf(st().round); const on = playersOn(); return on.length > 0 && on.every(p => v[p.id]); };
const allAnswered = () => {
  const v = answersOf(st().round); const owner = isWho() ? (H.bt[st().round] || {}).owner : null;
  const on = playersOn().filter(p => p.id !== owner); return on.length > 0 && on.every(p => v[p.id]);
};
function hostCheck() {
  if (isHeardle()) { heardleCheck(); return; }
  if (isBT()) {
    if (st().step === 'listen' && H.skipped !== st().round && skipCount(st().round) >= skipNeed()) { H.skipped = st().round; clearTimeout(H.lastT); reveal(); return; }
    // Tout le monde a répondu : encore 5 s pour changer sa réponse, puis révélation
    if (st().step === 'listen' && allAnswered() && !H.revealing) {
      H.revealing = true;
      const i = st().round, my = H.seq;
      R.setState(G.code, { last: R.now() + LAST * 1000 });
      clearTimeout(H.lastT);
      H.lastT = setTimeout(() => { if (my === H.seq && st().step === 'listen' && st().round === i) reveal(); }, LAST * 1000);
    }
    return;
  }
  // Tout le monde a voté : encore 5 s pour changer d'avis, puis révélation
  if (st().step === 'vote' && allVoted() && !H.revealing) {
    H.revealing = true; clearTimeout(H.chronoT);
    const i = st().round, my = H.seq;
    R.setState(G.code, { last: R.now() + LAST * 1000, chronoEnd: null });
    clearTimeout(H.lastT);
    H.lastT = setTimeout(() => {
      if (my !== H.seq || st().step !== 'vote' || st().round !== i) return;
      if (mustReveal()) reveal(); else R.setState(G.code, { step: 'locked', chronoEnd: null, last: null });
    }, LAST * 1000);
  }
}
async function next() {
  const s = st(), g = game(), i = s.round;
  if (['intro', 'listen', 'vote'].includes(s.step) && mustReveal()) { reveal(); return; }
  if (i < g.rounds.length - 1) return startRound(i + 1);
  if (isTourney()) {
    const stage = g.rounds[i].stage, inStage = g.rounds.filter(r => r.stage === stage);
    if (inStage.length > 1) {
      const winners = inStage.map(r => r.w === 'b' ? r.b : r.a);
      await R.setRounds(G.code, [...g.rounds, ...pairUp(winners, stage + 1)]);
      return startRound(i + 1);
    }
  }
  stopAll();
  await R.setState(G.code, { phase: 'result', step: null, chronoEnd: null });
}
$('#nextBtn').onclick = () => { if (G.isHost) next(); };
$('#replayBtn').onclick = () => {
  if (!G.isHost) return;
  if (isHeardle()) { const s = st(); playClip(game().rounds[s.round].a.preview, HSTEPS[s.stage || 0]); return; }
  if (isBT()) { const t = game().rounds[st().round].a; if (H.device && t.uri) SP.play(H.device, t.uri, startPos(t)).catch(() => {}); else playPreview(t.preview, 0, S().dur); return; }
  if (st().step !== 'shown') runListen(st().round);
};
$('#stopBtn').onclick = () => { if (G.isHost) stopAll(); };
$('#againBtn').onclick = () => { if (G.isHost && canLaunch()) launch(); else if (G.isHost) R.setState(G.code, { phase: 'lobby' }); };
$('#otherBtn').onclick = () => { if (G.isHost) R.setState(G.code, { phase: 'lobby' }); };

/* =========================================================
   Audio (invités, ou hôte sans Spotify)
   ========================================================= */
const au = new Audio(); au.preload = 'auto';
let auStopT = null, lastPlayKey = '';
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function unlockAudio() { au.src = SILENT; au.play().then(() => au.pause()).catch(() => {}); }
function playPreview(url, offset, len) {
  clearTimeout(auStopT);
  if (!url || !/^https:\/\//.test(url)) { au.pause(); return; }
  au.src = url + (offset > 0.5 ? '#t=' + offset.toFixed(1) : ''); au.dataset.u = '';
  au.play().then(() => $('#unlockBtn').classList.add('hide')).catch(() => $('#unlockBtn').classList.remove('hide'));
  auStopT = setTimeout(() => au.pause(), len * 1000);
}
function stopAudio() { clearTimeout(auStopT); au.pause(); }
// Joue les `len` premières secondes de l'extrait (Heardle). Le chrono démarre quand le son sort vraiment.
function playClip(url, len) {
  clearTimeout(auStopT);
  if (!url || !/^https:\/\//.test(url)) return;
  if (au.dataset.u !== url) { au.src = url; au.dataset.u = url; }
  try { au.currentTime = 0; } catch (e) {}
  const arm = () => { clearTimeout(auStopT); auStopT = setTimeout(() => au.pause(), len * 1000); };
  au.addEventListener('playing', arm, { once: true });
  au.play().then(() => $('#unlockBtn').classList.add('hide')).catch(() => $('#unlockBtn').classList.remove('hide'));
}
function preload(url) { if (url && /^https:\/\//.test(url) && au.dataset.u !== url) { au.src = url; au.dataset.u = url; au.load(); } }
$('#unlockBtn').onclick = () => { au.play().then(() => $('#unlockBtn').classList.add('hide')).catch(() => {}); };
function syncGuestAudio() {
  const p = G.room.play;
  const key = p && p.side ? p.round + p.side + p.at : 'none';
  if (key === lastPlayKey) return;
  lastPlayKey = key;
  if (!p || !p.side) { stopAudio(); return; }
  const t = game().rounds[p.round] && TRK(game().rounds[p.round], p.side);
  if (p.start) { if (t) playClip(t.preview, p.dur); return; }
  const el = Math.max(0, (R.now() - p.at) / 1000);
  if (t && el < p.dur) playPreview(t.preview, el, p.dur - el); else stopAudio();
}

/* =========================================================
   Rendu de la partie
   ========================================================= */
let duelKey = '';
const hidden = () => S().blind && st().step !== 'shown';
function sideHTML(side, t) {
  const g = game(), tour = isTourney(), pop = isPop();
  const tag = g.kind === 'albums' && t.num ? `Piste ${t.num}` : side === 'A' ? '◀' : '▶';
  return `<div class="side ${side}" id="side${side}">
    <div class="cover"><img src="${esc(t.img || (side === 'A' ? g.sideA?.img : g.sideB?.img) || '')}" alt=""><span class="tag">${esc(tag)}</span></div>
    <div><h3 class="tname"></h3><div class="alb-n tsub"></div></div>
    <div class="play"><button class="pbtn" data-side="${side}" aria-label="Réécouter cet extrait">▶</button><div class="prog"><i id="prog${side}"></i></div></div>
    ${t.preview ? '' : '<span class="nop">🔇 Aucun extrait trouvé pour ce titre : les invités ne l\'entendront pas</span>'}
    <button class="vbtn" data-side="${side}">${side === 'A' ? '◀ ' : ''}${pop ? "C'est le plus écouté" : 'Je préfère celle-ci'}${side === 'B' ? ' ▶' : ''}</button>
    <div class="picks" id="picks${side}"></div>${tour || pop ? `<span class="badge hide" id="win${side}">${pop ? '🔥 Le plus écouté' : '✔ Qualifié'}</span>` : ''}</div>`;
}
function scoreSoFar() {
  const s = st(), g = game(); let A = 0, B = 0;
  g.rounds.forEach((r, i) => {
    if (i > s.round || (i === s.round && s.step !== 'shown')) return;
    for (const v of Object.values(votesOf(i))) { if (v === 'A') A++; if (v === 'B') B++; }
  });
  return { A, B };
}
const STEP = { intro: '⏳ Prêts ?', listen: '🎧 Écoute…', vote: '🗳️ À vous de voter !', shown: '👀 Révélation', locked: '🔒 Votes enregistrés' };
function stageInfo(i) {
  const g = game(), r = g.rounds[i], inStage = g.rounds.filter(x => x.stage === r.stage);
  return { name: STAGE(inStage.length), idx: inStage.indexOf(r) + 1, n: inStage.length };
}
// Le plus écouté ? : 100 pts par bonne réponse
function popBoard() {
  const g = game(), s = st(), tot = {};
  for (const p of playersAll()) tot[p.id] = { p, pts: 0, good: 0, last: 0 };
  g.rounds.forEach((r, i) => {
    if (!r.w) return;
    for (const [id, v] of Object.entries(votesOf(i))) if (tot[id] && v === r.w.toUpperCase()) { tot[id].pts += 100; tot[id].good++; if (i === s.round) tot[id].last = 100; }
  });
  return Object.values(tot).filter(x => x.p.online || x.pts).sort((a, b) => b.pts - a.pts);
}
function renderBattle() {
  const g = game(), s = st(), i = s.round ?? 0, r = g.rounds[i];
  if (!r) return;
  const bt = isBT();
  vis('duel', !bt); vis('bt', bt); vis('reacts', true);
  $('#keysHint').innerHTML = bt ? 'Réponds avec les boutons ou les touches 1 à 5. <span class="hostOnly">Entrée = suivant.</span>' : 'Vote avec les boutons ou les touches A / Z (← / →). <span class="hostOnly">Entrée = suivant.</span>';
  if (bt) return renderBT(g, s, i, r);
  const tour = isTourney(), pop = isPop();
  const key = g.id + ':' + i;
  if (key !== duelKey) { duelKey = key; $('#duel').innerHTML = sideHTML('A', r.a) + sideHTML('B', r.b); }
  const blind = hidden();
  for (const sd of ['A', 'B']) {
    const t = TRK(r, sd), el = $('#side' + sd);
    el.querySelector('.tname').textContent = blind ? 'Titre mystère' : t.name;
    el.querySelector('.tsub').textContent = blind ? (tour ? '???' : (sd === 'A' ? g.sideA : g.sideB).name) : (g.kind === 'artists' || tour || pop ? t.artist + ' · ' + t.sub : t.sub);
    el.querySelector('.cover').classList.toggle('blur', blind && tour);
  }
  if (tour) {
    const si = stageInfo(i);
    $('#nameA').textContent = g.title; $('#nameB').textContent = `${g.size} titres`;
    $('#ptsA').textContent = ''; $('#ptsB').textContent = '';
    $('#roundLbl').textContent = `${si.name}${si.n > 1 ? ` · match ${si.idx}/${si.n}` : ''}`;
    $('#roundBar').style.width = (i / (g.size - 1) * 100) + '%';
  } else if (pop) {
    const me = popBoard().find(x => x.p.id === R.me());
    $('#nameA').textContent = 'Le plus écouté ?'; $('#nameB').textContent = 'Ton score';
    $('#ptsA').textContent = ''; bump('#ptsB', me ? me.pts : 0);
    $('#roundLbl').textContent = `Manche ${i + 1} / ${g.rounds.length}`;
    $('#roundBar').style.width = (i / g.rounds.length * 100) + '%';
  } else {
    $('#nameA').textContent = g.sideA.name; $('#nameB').textContent = g.sideB.name;
    const sc = scoreSoFar(), hide = !g.settings.revealEach;
    bump('#ptsA', hide ? '?' : sc.A); bump('#ptsB', hide ? '?' : sc.B);
    $('#roundLbl').textContent = `Manche ${i + 1} / ${g.rounds.length}`;
    $('#roundBar').style.width = (i / g.rounds.length * 100) + '%';
  }
  $('#stepLbl').textContent = s.last && s.step === 'vote' ? '✅ Tout le monde a voté !' : (pop && s.step === 'vote' ? '🔥 Lequel est le plus écouté ?' : STEP[s.step] || '');
  const v = votesOf(i), mine = v[R.me()], open = s.step === 'listen' || s.step === 'vote', shown = s.step === 'shown';
  for (const b of $$('.vbtn')) { b.classList.toggle('on', mine === b.dataset.side); b.disabled = !open; }
  for (const sd of ['A', 'B']) {
    $('#side' + sd).classList.toggle('mine', mine === sd);
    const who = playersAll().filter(p => v[p.id] === sd);
    $('#picks' + sd).innerHTML = shown ? (who.length ? who.map(p => `<span>♥ ${esc(p.name)}</span>`).join('') : '<span class="none">personne</span>') : '';
    if (tour || pop) { const w = r.w === (sd === 'A' ? 'a' : 'b'); $('#win' + sd).classList.toggle('hide', !(shown && w)); $('#side' + sd).classList.toggle('lost', shown && !!r.w && !w); }
  }
  $('#status').innerHTML = playersOn().map(p => {
    const d = !!v[p.id];
    const txt = shown ? (d ? (v[p.id] === 'A' ? '◀' : '▶') : 'pas de vote') : (d ? '✓ a voté' : (open ? '…' : s.step === 'intro' ? '' : 'trop tard'));
    return `<span class="${d ? 'done' : ''}">${esc(p.name)} ${txt}</span>`;
  }).join('');
  const lastVs = !tour && i === g.rounds.length - 1;
  const finalT = tour && stageInfo(i).n === 1;
  $('#nextBtn').textContent = (['intro', 'listen', 'vote'].includes(s.step) && mustReveal()) ? 'Révéler 👀' : (lastVs || finalT ? 'Résultat 🏆' : tour && i === g.rounds.length - 1 ? 'Tour suivant →' : 'Manche suivante →');
}
function tick() {
  if (!G.room || st().phase !== 'play') { $('#intro').classList.add('hide'); lastBeep = ''; return; }
  const p = G.room.play, now = R.now(), s = st();
  if (isBT()) {
    const nb = $('#nextBtn');
    if (s.step === 'shown' && s.nextAt) {
      const left = Math.max(0, Math.ceil((s.nextAt - now) / 1000));
      nb.textContent = `${nb.dataset.base || 'Suivant'} (${left})`;
      $('#chrono').textContent = `Prochaine manche dans ${left} s`; $('#chrono').classList.remove('low');
    }
    const el = $('#btProg');
    if (el && s.step === 'listen' && s.chronoEnd) el.style.width = Math.min(100, (now - s.startAt) / (s.chronoEnd - s.startAt) * 100) + '%';
    if (s.step === 'listen' && s.chronoEnd) { const left = Math.ceil((s.chronoEnd - now) / 1000); $('#chrono').textContent = left > 0 ? '⏱ ' + left : 'Temps écoulé !'; $('#chrono').classList.toggle('low', left <= 3); if (left <= 5 && left >= 0) beepAt('bt' + s.round + ':' + left, left); }
    else if (!(s.step === 'shown' && s.nextAt)) { $('#chrono').textContent = ''; }
  }
  for (const sd of ['A', 'B']) {
    const on = p && p.side === sd && now < p.at + p.dur * 1000;
    const el = document.getElementById('prog' + sd), side = document.getElementById('side' + sd);
    if (el) el.style.width = on ? Math.min(100, (now - p.at) / (p.dur * 10)) + '%' : '0';
    if (side) side.classList.toggle('playing', !!on);
  }
  const c = $('#chrono');
  if (s.chronoEnd && s.step === 'vote') { const left = Math.ceil((s.chronoEnd - now) / 1000); c.textContent = left > 0 ? '⏱ ' + left : 'Temps écoulé !'; c.classList.toggle('low', left <= 3); if (left >= 0) beepAt('v' + s.round + ':' + left, left); }
  else if (!isBT()) { c.textContent = ''; c.classList.remove('low'); }
  if (s.last && (s.step === 'vote' || (isBT() && s.step === 'listen'))) { const left = Math.max(0, Math.ceil((s.last - now) / 1000)); c.textContent = `⏳ Dernière chance : ${left} s pour changer d'avis`; c.classList.add('low'); }
  const intro = s.step === 'intro' && s.chronoEnd && now < s.chronoEnd;
  $('#intro').classList.toggle('hide', !intro);
  if (intro && game()) {
    const g = game(), i = s.round;
    $('#introK').textContent = isTourney() ? stageInfo(i).name : `Manche ${i + 1} / ${g.rounds.length}`;
    const n = Math.max(1, Math.ceil((s.chronoEnd - now) / 1000));
    $('#introN').textContent = n;
    $('#introS').textContent = isTourney() ? `Match ${stageInfo(i).idx} sur ${stageInfo(i).n}` : isPop() ? 'Lequel cartonne le plus ?' : isYear() ? 'Sorti en quelle année ?' : isTier() ? 'Prépare ton classement…' : isHeardle() ? '0,5 seconde pour trouver… concentre-toi !' : isWho() ? 'Qui a bien pu choisir ce son ?' : isBT() ? 'Tiens-toi prêt à répondre…' : 'Écoute bien les deux…';
    beepAt('i' + s.round + ':' + n, n, true);
  }
}
function myVote(side) {
  const s = st();
  if (s.phase !== 'play' || !(s.step === 'listen' || s.step === 'vote')) return;
  R.vote(G.code, s.round, side).catch(e => toast('Vote non enregistré : ' + e.message));
}
$('#duel').addEventListener('click', e => {
  const vb = e.target.closest('.vbtn'); if (vb) { myVote(vb.dataset.side); return; }
  const pb = e.target.closest('.pbtn');
  if (pb) {
    const t = TRK(game().rounds[st().round], pb.dataset.side);
    if (G.isHost && H.device) { const my = ++H.seq; SP.play(H.device, t.uri, startPos(t)).catch(() => {}); setTimeout(() => { if (my === H.seq) SP.pause(H.device); }, S().dur * 1000); }
    else playPreview(t.preview, 0, S().dur);
  }
});
document.addEventListener('keydown', e => {
  if (screen !== 'battle' || e.target?.closest?.('input,select,textarea')) return;
  const k = e.key.toLowerCase();
  if (isBT()) {
    if (k === 'p' || k === ' ') { e.preventDefault(); mySkip(); return; }
    const idx = /^[1-9]$/.test(k) ? +k - 1 : ['a', 'z', 'e', 'r', 't', '&', 'é', '"', "'", '('].indexOf(k) % 5;
    if (idx >= 0 && !['enter'].includes(k)) { e.preventDefault(); myAnswer(idx); return; }
    if (k === 'enter' && G.isHost) { e.preventDefault(); next(); }
    return;
  }
  if (k === 'a' || k === 'arrowleft') { e.preventDefault(); myVote('A'); }
  else if (k === 'z' || k === 'arrowright') { e.preventDefault(); myVote('B'); }
  else if (k === 'enter' && G.isHost) { e.preventDefault(); next(); }
});

/* =========================================================
   Blind test : rendu et réponses
   ========================================================= */
function btPoints(i, ans, id) {
  const r = game().rounds[i];
  if (!ans || r.ans == null || r.ans < 0) return 0;
  if (isYear() && ans.c !== r.ans) { const d = Math.abs(+r.opts[ans.c] - +r.opts[r.ans]); return d <= 3 ? 50 : d <= 5 ? 25 : 0; } // presque !
  if (ans.c !== r.ans) return 0;
  if (isHeardle()) {
    const first = Object.entries(answersOf(i)).filter(([, a]) => a.c === r.ans).sort((a, b) => (a[1].t || 0) - (b[1].t || 0))[0];
    return (HPTS[ans.s] ?? 0) + (first && first[0] === id ? 100 : 0);
  }
  if (isWho()) return id && id === r.owner ? 0 : 100;
  if (!S().speed) return 100;
  const span = S().dur * 1000, el = Math.max(0, ans.t - (r.st || ans.t));
  return 100 + Math.round(100 * Math.max(0, 1 - el / span));
}
function btBoard() {
  const g = game(), tot = {};
  for (const p of playersAll()) tot[p.id] = { p, pts: 0, good: 0, last: 0, firsts: 0 };
  g.rounds.forEach((r, i) => {
    if (r.ans == null) return;
    for (const [id, a] of Object.entries(answersOf(i))) { if (!tot[id]) continue; const pts = btPoints(i, a, id); tot[id].pts += pts; if (a.c === r.ans) tot[id].good++; if (i === st().round) tot[id].last = pts; }
    if (isHeardle()) { const f = Object.entries(answersOf(i)).filter(([, a]) => a.c === r.ans).sort((a, b) => (a[1].t || 0) - (b[1].t || 0))[0]; if (f && tot[f[0]]) tot[f[0]].firsts++; }
    if (isWho() && r.owner && tot[r.owner]) { // bluff : 50 pts par joueur trompé
      const fooled = Object.entries(answersOf(i)).filter(([id, a]) => id !== r.owner && a.c !== r.ans).length;
      tot[r.owner].pts += fooled * 50; tot[r.owner].bluff = (tot[r.owner].bluff || 0) + fooled;
      if (i === st().round) tot[r.owner].last += fooled * 50;
    }
  });
  return Object.values(tot).filter(x => x.p.online || x.pts).sort((a, b) => b.pts - a.pts);
}
function renderBT(g, s, i, r) {
  const shown = s.step === 'shown' && r.ans != null, ans = answersOf(i), mine = ans[R.me()];
  const myPick = isWho() && (LS.get('mypicks_' + R.me()) || []).includes(r.a.preview);
  const open = s.step === 'listen' && (!mine || !isHeardle()) && !myPick, tier = isTier(); // on peut changer sa réponse (sauf Heardle)
  const stg = s.stage || 0;
  const lbl = isWho() ? 'Qui a choisi ce son ?' : { title: 'Quel est ce titre ?', artist: 'Qui chante ?', both: 'Quel est ce morceau ?', year: 'En quelle année est sorti ce son ?', tier: 'Classe ce son !' }[r.kind] || 'Quel est ce morceau ?';
  $('#nameA').textContent = (isHeardle() ? 'Heardle · ' : isWho() ? '' : isYear() ? "Devine l'année · " : tier ? 'Tier list · ' : 'Blind test · ') + g.title; $('#nameB').textContent = tier ? '' : 'Ton score';
  const board = tier ? [] : btBoard(), me = board.find(x => x.p.id === R.me());
  $('#ptsA').textContent = ''; if (tier) $('#ptsB').textContent = ''; else bump('#ptsB', me ? me.pts : 0);
  $('#roundLbl').textContent = `Morceau ${i + 1} / ${g.rounds.length}`;
  $('#roundBar').style.width = (i / g.rounds.length * 100) + '%';
  $('#stepLbl').textContent = s.step === 'intro' ? '⏳ Prêts ?' : s.step === 'listen' ? (s.last ? '✅ Tout le monde a répondu !' : '🎧 ' + lbl) : '👀 Réponse';
  const key = g.id + ':' + i;
  if ($('#bt').dataset.key !== key) {
    $('#bt').dataset.key = key;
    // Téléphone : à chaque nouveau morceau, on remonte pour tout avoir sous les yeux
    if (innerWidth <= 700) $('#battle .score').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
    $('#bt').innerHTML = `<div class="btcard"><div class="cover blur" id="btCover"><img alt=""><span class="q">?</span></div><h3 id="btTitle">???</h3><div class="mute small" id="btSub"></div><div class="btprog"><i id="btProg"></i></div>${r.a.preview ? '' : '<span class="nop">🔇 Pas d\'extrait pour les invités</span>'}</div>
      <div>${isHeardle() ? '<div id="hbar"></div>' : ''}${isWho() ? '<div id="whoMine"></div>' : ''}${isHeardle() ? '<div class="hbtns"><button class="hbtn replay" id="hReplay"><span>▶</span>Réécouter</button><button class="hbtn skip" id="hSkip"><span>⏭</span>Extrait plus long</button></div><div class="hurry hide" id="hurry"></div>' : ''}<div class="opts5${tier ? ' tiers' : ''}" id="btOpts5">${r.opts.map((o, k) => `<button class="opt" data-k="${k}">${tier ? `<span class="k tl t${k}">${esc(o)}</span><span class="lab">${esc(TLAB[k] || '')}</span>` : `<span class="k">${k < 9 ? k + 1 : ''}</span><span class="lab">${esc(o)}</span>`}<span class="who"></span></button>`).join('')}</div>${isHeardle() ? '' : '<div class="skipbar" id="skipBar"><button type="button" class="ghost" id="btSkip">⏭ Passer au son suivant</button><span class="mute small" id="skipN"></span></div>'}<div class="board" id="btBoard"></div></div>`;
    if (isHeardle()) preload(r.a.preview);
  }
  if (isHeardle()) {
    $('#hbar').innerHTML = `<div class="hsteps">${HSTEPS.map((x, k) => `<span class="${k < stg ? 'past' : k === stg ? 'now' : ''}" style="background:${HCOL[k]};--c:${HCOL[k]}"></span>`).join('')}</div>
      <div class="hlabel" style="--c:${HCOL[stg]}"><span>🎧 Extrait : <b>${String(HSTEPS[stg]).replace('.', ',')} s</b></span><span>⏱ ${HWIN[stg]} s pour répondre · vaut <b>${HPTS[stg]} pts</b></span></div>`;
    const skipped = (skipsOf(i)[R.me()] ?? -1) >= stg;
    $('#hSkip').disabled = !open || skipped || stg >= HSTEPS.length - 1;
    $('#hSkip').innerHTML = skipped ? '<span>⏳</span>En attente des autres…' : stg >= HSTEPS.length - 1 ? '<span>⏭</span>Dernier extrait' : `<span>⏭</span>Extrait plus long (${String(HSTEPS[stg + 1]).replace('.', ',')} s)`;
    $('#hReplay').disabled = s.step !== 'listen' && s.step !== 'shown';
    $('#hReplay').innerHTML = s.step === 'shown' ? '<span>▶</span>Réécouter le morceau' : `<span>▶</span>Réécouter (${String(HSTEPS[stg]).replace('.', ',')} s)`;
    const found = s.found || [], nameOf = id => playersAll().find(p => p.id === id)?.name || '?';
    const iFound = found.some(f => f.id === R.me());
    $('#hurry').classList.toggle('hide', !(found.length && s.step === 'listen'));
    if (found.length) {
      const f0 = found[0], more = found.length - 1;
      $('#hurry').innerHTML = `🥇 <b>${esc(nameOf(f0.id))}</b> a trouvé en ${String(HSTEPS[f0.s]).replace('.', ',')} s !${more ? ` (+${more} autre${more > 1 ? 's' : ''})` : ''} ` + (iFound ? (f0.id === R.me() ? '· Bravo, t\'es le plus rapide ⚡' : '· Toi aussi ✅') : mine ? '' : '· Dépêche-toi ⏱');
    }
  }
  if (isWho()) $('#whoMine').innerHTML = myPick && !shown ? '<div class="mine-song">🤫 C\'est ton son ! Ne dis rien… tu gagnes 50 pts par joueur qui se trompe.</div>' : '';
  const see = shown || tier; // tier list : on voit tout de suite le morceau
  $('#btCover').classList.toggle('blur', !see);
  const im = $('#btCover img'); if (see && r.a.img && im.getAttribute('src') !== r.a.img) im.src = r.a.img; if (!see) im.removeAttribute('src');
  $('#btCover .q').classList.toggle('hide', see);
  $('#btTitle').textContent = see ? r.a.name : '???';
  $('#btSub').textContent = see ? `${r.a.artist} · ${r.a.sub}` : '';
  if (shown) $('#btProg').style.width = '100%';
  vis('btBoard', !tier);
  if (!isHeardle()) {
    const skipped = skipsOf(i)[R.me()] != null, canSkip = s.step === 'listen' && (!!mine || myPick) && !skipped;
    vis('skipBar', s.step === 'listen');
    $('#btSkip').disabled = !canSkip;
    $('#btSkip').textContent = skipped ? '⏳ En attente des autres…' : '⏭ Passer au son suivant';
    $('#skipN').textContent = skipCount(i) ? `⏭ ${skipCount(i)}/${playersOn().length} veulent passer` : (mine || myPick ? '' : 'Réponds pour pouvoir passer');
  }
  $$('#btOpts5 .opt').forEach((b, k) => {
    b.disabled = !open;
    b.classList.toggle('mine', mine?.c === k && !shown);
    b.classList.toggle('good', shown && k === r.ans);
    b.classList.toggle('bad', shown && !tier && mine?.c === k && k !== r.ans);
    b.classList.toggle('pickd', tier && mine?.c === k);
    const who = shown ? playersAll().filter(p => ans[p.id]?.c === k) : [];
    const firstId = isHeardle() && shown ? Object.entries(ans).filter(([, a]) => a.c === r.ans).sort((a, b) => (a[1].t || 0) - (b[1].t || 0))[0]?.[0] : null;
    b.querySelector('.who').innerHTML = who.map(p => { const sg = ans[p.id]?.s; return `<span${isHeardle() && sg != null ? ` style="background:${HCOL[sg]};color:#120e1a"` : ''}>${p.id === firstId ? '🥇 ' : ''}${esc(p.name)}${isHeardle() && sg != null ? ' · ' + String(HSTEPS[sg]).replace('.', ',') + ' s' : ''}</span>`; }).join('');
  });
  $('#btBoard').innerHTML = board.map((x, n) => `<div><b>${n + 1}</b><span>${esc(x.p.name)}${x.p.id === R.me() ? ' (toi)' : ''}</span>${shown && x.last ? `<span class="gain">+${x.last}</span>` : ''}<span class="pts">${x.pts} pts</span></div>`).join('');
  if (isHeardle() && !shown) {
    const found = s.found || [], miss = s.miss || [];
    $('#status').innerHTML = playersOn().map(p => {
      const f = found.findIndex(x => x.id === p.id);
      if (f >= 0) return `<span class="done" style="border-color:${HCOL[found[f].s]};color:${HCOL[found[f].s]}">${f === 0 ? '🥇' : '✅'} ${esc(p.name)} · ${String(HSTEPS[found[f].s]).replace('.', ',')} s</span>`;
      if (miss.includes(p.id)) return `<span class="miss">❌ ${esc(p.name)} raté</span>`;
      if (ans[p.id]) return `<span>${esc(p.name)} ✓ a répondu</span>`;
      return `<span>${esc(p.name)} ${(skipsOf(i)[p.id] ?? -1) >= stg ? '⏭ passe' : '🎧 cherche…'}</span>`;
    }).join('');
  } else
  $('#status').innerHTML = shown ? (isWho() && r.owner ? `<span class="done">🎉 C'était le son de ${esc(playersAll().find(p => p.id === r.owner)?.name || '?')}</span>` : '') : playersOn().map(p => `<span class="${ans[p.id] ? 'done' : ''}">${esc(p.name)} ${ans[p.id] ? '✓ a répondu' : (isHeardle() && (skipsOf(i)[p.id] ?? -1) >= stg ? '⏭ passe' : '…')}${!isHeardle() && skipsOf(i)[p.id] != null ? '<b class="sk"> ⏭</b>' : ''}</span>`).join('');
  $('#nextBtn').textContent = s.step !== 'shown' ? 'Révéler 👀' : i === g.rounds.length - 1 ? (tier ? 'Voir la tier list 🏅' : 'Résultat 🏆') : (isWho() ? 'Son suivant →' : 'Morceau suivant →');
  $('#nextBtn').dataset.base = $('#nextBtn').textContent;
}
function myAnswer(k) {
  const s = st(), r = game()?.rounds[s.round];
  const prev = answersOf(s.round)[R.me()];
  if (s.phase !== 'play' || s.step !== 'listen' || !r || k >= r.opts.length || (prev && (isHeardle() || prev.c === k))) return;
  if (isWho() && (LS.get('mypicks_' + R.me()) || []).includes(r.a.preview)) return;
  (isHeardle() ? R.answerAt(G.code, s.round, k, s.stage || 0) : R.answer(G.code, s.round, k)).catch(e => toast('Réponse non enregistrée : ' + e.message));
}
function mySkip() { const s = st(); if (isHeardle() && s.step === 'listen' && !answersOf(s.round)[R.me()]) R.skip(G.code, s.round, s.stage || 0).catch(() => {}); }
$('#bt').addEventListener('click', e => {
  const b = e.target.closest('.opt'); if (b) { myAnswer(+b.dataset.k); return; }
  if (e.target.closest('#hSkip')) mySkip();
  if (e.target.closest('#btSkip')) { const s = st(); if (s.step === 'listen' && skipsOf(s.round)[R.me()] == null) R.skip(G.code, s.round, s.stage || 0).catch(e => toast('Impossible : ' + e.message)); }
  if (e.target.closest('#hReplay')) { const s = st(); playClip(game().rounds[s.round].a.preview, s.step === 'shown' ? 30 : HSTEPS[s.stage || 0]); }
});

/* =========================================================
   Qui a choisi ce son : choix secrets (recherche Deezer, sans compte)
   ========================================================= */
let myPicks = [], dzItems = [], dzT, pickGame = null;
const picksOf = () => G.room?.picks || {};
const dzSong = t => ({ name: (t.title_short || t.title || '').slice(0, 150), artist: (t.artist?.name || '').slice(0, 100), img: t.album?.cover_big || t.album?.cover_medium || '', sub: (t.album?.title || '').slice(0, 150), preview: t.preview });
function renderPick() {
  const g = game();
  if (pickGame !== g.id) { pickGame = g.id; myPicks = []; LS.set('mypicks_' + R.me(), []); $('#dzRes').innerHTML = ''; $('#dzQ').value = ''; }
  const n = g.n || 3;
  $('#pickIntro').textContent = `Ajoute ${n} morceaux que tu adores. Personne ne voit tes choix : les autres devront deviner qu'ils viennent de toi !`;
  $('#myN').textContent = `(${myPicks.length}/${n})`;
  $('#myPicks').innerHTML = myPicks.length ? myPicks.map((t, k) => `<div class="dzrow"><img src="${esc(t.img)}" alt=""><div class="t"><b>${esc(t.name)}</b><span>${esc(t.artist)}</span></div><button class="ghost" data-rm="${k}" aria-label="Retirer">✕</button></div>`).join('') : '<p class="mute">Rien pour l\'instant : cherche un son ci-dessus.</p>';
  const pk = picksOf();
  const ready = playersOn().map(p => { const c = Object.keys(pk[p.id] || {}).length; return `<span class="${c >= n ? 'done' : ''}">${esc(p.name)} ${c >= n ? '✓ prêt' : c + '/' + n}</span>`; });
  $('#pickStatus').innerHTML = ready.join('');
  const total = Object.values(pk).reduce((a, x) => a + Object.keys(x || {}).length, 0);
  const pickers = Object.keys(pk).filter(id => Object.keys(pk[id] || {}).length).length;
  $('#pickGo').disabled = pickers < 2 || total < 2;
  $('#pickMsg').textContent = G.isHost ? (pickers < 2 ? 'Il faut au moins 2 joueurs avec des sons.' : `${total} sons au total. Tu peux lancer quand tout le monde est prêt.`) : "L'hôte lancera quand tout le monde est prêt.";
  for (const b of $$('#dzRes [data-add]')) b.disabled = myPicks.length >= n;
}
$('#dzQ').addEventListener('input', () => {
  clearTimeout(dzT); const q = $('#dzQ').value.trim();
  if (q.length < 2) { $('#dzRes').innerHTML = ''; return; }
  dzT = setTimeout(async () => {
    try {
      const d = await jsonp('https://api.deezer.com/search?' + new URLSearchParams({ q, limit: 8, output: 'jsonp' }));
      dzItems = (d.data || []).filter(t => t.preview).map(dzSong);
      const full = myPicks.length >= (game()?.n || 3);
      $('#dzRes').innerHTML = dzItems.map((t, k) => `<div class="dzrow"><img src="${esc(t.img)}" alt=""><div class="t"><b>${esc(t.name)}</b><span>${esc(t.artist)}</span></div><button class="ghost" data-play="${k}" aria-label="Écouter">▶</button><button data-add="${k}" ${full ? 'disabled' : ''}>Ajouter</button></div>`).join('') || '<p class="mute">Aucun résultat.</p>';
    } catch (e) { $('#dzRes').innerHTML = '<p class="mute">Recherche impossible pour le moment.</p>'; }
  }, 250);
});
$('#dzForm').addEventListener('submit', e => e.preventDefault());
async function savePicks() {
  LS.set('mypicks_' + R.me(), myPicks.map(t => t.preview));
  try { await R.setPicks(G.code, myPicks); } catch (e) { toast('Choix non enregistré : ' + e.message); }
  renderPick();
}
$('#dzRes').addEventListener('click', e => {
  const pl = e.target.closest('[data-play]'); if (pl) { playClip(dzItems[+pl.dataset.play].preview, 10); return; }
  const ad = e.target.closest('[data-add]'); if (!ad) return;
  const t = dzItems[+ad.dataset.add];
  if (myPicks.length >= (game()?.n || 3) || myPicks.some(x => x.preview === t.preview)) return;
  myPicks.push(t); stopAudio(); savePicks();
});
$('#myPicks').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; myPicks.splice(+b.dataset.rm, 1); savePicks(); });
$('#pickGo').onclick = async () => {
  if (!G.isHost) return;
  const btn = $('#pickGo'); btn.disabled = true;
  try {
    const pk = picksOf(), g = game();
    const who = playersAll().filter(p => Object.keys(pk[p.id] || {}).length).slice(0, 12).map(p => ({ id: p.id, name: p.name }));
    const entries = shuffle(who.flatMap(p => Object.values(pk[p.id] || {}).filter(t => t && t.preview).map(t => ({ owner: p.id, t }))));
    const songs = entries.map(e => ({ name: e.t.name, artists: [{ name: e.t.artist }], uri: null }));
    if (H.device) { $('#pickMsg').textContent = 'Je retrouve les sons sur Spotify…'; await mapToSpotify(songs); }
    H.bt = entries.map((e, k) => ({ ans: who.findIndex(w => w.id === e.owner), owner: e.owner, a: { name: e.t.name, artist: e.t.artist, img: e.t.img, sub: e.t.sub, preview: e.t.preview, uri: songs[k].uri, ms: 30000 } }));
    const rounds = H.bt.map(x => ({ a: { uri: x.a.uri, preview: x.a.preview, ms: 30000 }, opts: who.map(w => w.name), kind: 'who' }));
    LS.set('bt_' + g.id, H.bt);
    await R.setGame(G.code, { ...g, rounds });
    await R.clearPicks(G.code);
    await R.clearAnswers(G.code);
    await R.clearSkips(G.code);
    startRound(0);
  } catch (e) { toast('Lancement impossible : ' + e.message); }
  btn.disabled = false;
};

/* =========================================================
   Sons : tic-tac du compte à rebours
   ========================================================= */
let actx = null, lastBeep = '', ticksOn = LS.get('ticks') !== false;
const ensureCtx = () => { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} };
document.addEventListener('pointerdown', ensureCtx); document.addEventListener('keydown', ensureCtx);
function beep(freq, len = 0.07, vol = 0.18, type = 'square') {
  if (!ticksOn || !actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + len + 0.02);
}
function beepAt(key, left, intro) {
  if (key === lastBeep) return;
  lastBeep = key;
  if (intro) { beep(left <= 1 ? 1320 : 880, 0.09, 0.15, 'sine'); return; }
  if (left === 0) beep(220, 0.35, 0.2, 'sawtooth');
  else beep(left <= 3 ? 1000 : 700, 0.05, left <= 3 ? 0.2 : 0.12);
}
const renderTickBtn = () => { $('#tickBtn').textContent = ticksOn ? '🔔 Tic-tac' : '🔕 Tic-tac'; $('#tickBtn').setAttribute('aria-pressed', String(ticksOn)); };
$('#tickBtn').onclick = () => { ticksOn = !ticksOn; LS.set('ticks', ticksOn); ensureCtx(); renderTickBtn(); if (ticksOn) beep(880, 0.08, 0.15, 'sine'); };
renderTickBtn();

/* =========================================================
   Réactions
   ========================================================= */
const EMOJIS = ['🔥', '😍', '💃', '😴', '🤮', '😂'];
function renderReactBar() { $('#reacts').innerHTML = EMOJIS.map(e => `<button data-e="${e}" aria-label="Réagir ${e}">${e}</button>`).join(''); }
let lastReact = 0;
$('#reacts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || Date.now() - lastReact < 800) return;
  lastReact = Date.now(); R.react(G.code, b.dataset.e).catch(() => {});
});
const seenReact = {};
function showReactions() {
  const rx = G.room?.reactions || {}, now = R.now();
  for (const [id, r] of Object.entries(rx)) {
    if (!r || !EMOJIS.includes(r.e) || seenReact[id] === r.at) continue;
    const fresh = seenReact[id] !== undefined || now - r.at < 3000;
    seenReact[id] = r.at;
    if (!fresh || REDUCED) continue;
    const p = G.room.players?.[id];
    const el = document.createElement('div'); el.className = 'fl';
    el.style.left = (10 + Math.random() * 80) + 'vw';
    el.innerHTML = `<b>${r.e}</b><small>${esc(p?.name || '')}</small>`;
    $('#floats').appendChild(el); setTimeout(() => el.remove(), 2700);
  }
}

/* =========================================================
   Résultats
   ========================================================= */
function voterStats() {
  const g = game(), ps = playersAll();
  const voters = ps.filter(p => g.rounds.some((r, i) => votesOf(i)[p.id]));
  const pairs = [];
  for (let x = 0; x < voters.length; x++) for (let y = x + 1; y < voters.length; y++) {
    let both = 0, same = 0;
    g.rounds.forEach((r, i) => { const a = votesOf(i)[voters[x].id], b = votesOf(i)[voters[y].id]; if (a && b) { both++; if (a === b) same++; } });
    if (both) pairs.push({ a: voters[x], b: voters[y], pct: Math.round(same / both * 100) });
  }
  pairs.sort((p, q) => q.pct - p.pct);
  return { voters, pairs };
}
function compatHTML(pairs) {
  if (!pairs.length) return '';
  const best = pairs[0], worst = pairs[pairs.length - 1];
  let h = `<div class="panel"><h3>💞 Âmes sœurs musicales</h3><p><b>${esc(best.a.name)}</b> & <b>${esc(best.b.name)}</b> : ${best.pct} % d'accord</p>`;
  if (pairs.length > 1) h += `<p class="mute">Le duo le plus opposé : ${esc(worst.a.name)} & ${esc(worst.b.name)} (${worst.pct} %)</p>`;
  if (pairs.length > 1) h += '<div class="bars">' + pairs.map(p => `<div class="row nowrap"><span class="grow small">${esc(p.a.name)} & ${esc(p.b.name)}</span><span class="small"><b>${p.pct} %</b></span></div>`).join('') + '</div>';
  return h + '</div>';
}
function renderResult() {
  const g = game();
  const { voters, pairs } = voterStats();
  if (g.mode === 'tourney') return renderTourneyResult(g, voters, pairs);
  if (['blindtest', 'heardle', 'whosong', 'year'].includes(g.mode)) return renderBTResult(g);
  if (g.mode === 'tier') return renderTierResult(g);
  if (g.kind === 'pop') return renderPopResult(g);
  const per = voters.map(p => { let A = 0, B = 0; g.rounds.forEach((r, i) => { const v = votesOf(i)[p.id]; if (v === 'A') A++; if (v === 'B') B++; }); return { ...p, A, B }; });
  const tot = per.reduce((s, p) => ({ A: s.A + p.A, B: s.B + p.B }), { A: 0, B: 0 });
  const tie = tot.A === tot.B, w = tot.A > tot.B ? g.sideA : g.sideB;
  $('#resTitle').innerHTML = tie ? 'Égalité parfaite !' : `🏆 <span class="${tot.A > tot.B ? 'dA' : 'dB'}">${esc(w.name)}</span> l'emporte`;
  $('#resSub').innerHTML = `${esc(g.title)} · ${g.rounds.length} manches · ${voters.length} joueur${voters.length > 1 ? 's' : ''}`;
  const card = (a, n, c) => `<div class="wcard ${c}"><img src="${esc(a.img)}" alt=""><div class="n">${n}</div><b>${esc(a.name)}</b></div>`;
  $('#resCards').innerHTML = card(g.sideA, tot.A, tot.A > tot.B ? 'best' : '') + card(g.sideB, tot.B, tot.B > tot.A ? 'best' : '');
  let html = voters.length > 1 ? per.map(p => { const pw = p.A === p.B ? 'égalité' : (p.A > p.B ? g.sideA.name : g.sideB.name); return `<div class="panel"><h3>${esc(p.name)}</h3><p><span class="dA">${p.A}</span> – <span class="dB">${p.B}</span> · préfère <b>${esc(pw)}</b></p></div>`; }).join('') : '';
  html += compatHTML(pairs);
  if (voters.length >= 2) {
    const split = g.rounds.filter((r, i) => { const vs = Object.values(votesOf(i)); return vs.includes('A') && vs.includes('B'); });
    html += `<div class="panel"><h3>⚔️ Les manches qui divisent</h3><p>${split.length ? split.slice(0, 6).map(r => `${esc(r.a.name)} <span class="mute">vs</span> ${esc(r.b.name)}`).join('<br>') : 'Aucune, accord parfait !'}</p></div>`;
  }
  $('#resPlayers').innerHTML = html;
  $('#resHistTitle').textContent = 'Le détail des manches';
  const cell = v => v ? `<td class="${v === 'A' ? 'dA' : 'dB'}">${v === 'A' ? '◀' : '▶'}</td>` : '<td class="mute">—</td>';
  $('#resHist').innerHTML = `<table class="hist"><tr><th>#</th><th class="dA">${esc(g.sideA.name)}</th><th class="dB">${esc(g.sideB.name)}</th>${voters.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr>` +
    g.rounds.map((r, i) => { const v = votesOf(i); return `<tr><td>${i + 1}</td><td class="${Object.values(v).includes('A') ? 'w' : ''}">${esc(r.a.name)}</td><td class="${Object.values(v).includes('B') ? 'w' : ''}">${esc(r.b.name)}</td>${voters.map(p => cell(v[p.id])).join('')}</tr>`; }).join('') + '</table>';
}
function renderTourneyResult(g, voters, pairs) {
  const fin = g.rounds[g.rounds.length - 1];
  const champ = fin.w === 'b' ? fin.b : fin.a, second = fin.w === 'b' ? fin.a : fin.b;
  $('#resTitle').innerHTML = '🏆 Le champion est…';
  $('#resSub').innerHTML = `Tournoi « ${esc(g.title)} » · ${g.size} titres · ${voters.length} joueur${voters.length > 1 ? 's' : ''}`;
  $('#resCards').innerHTML = `<div class="champ" style="grid-column:1/-1"><img src="${esc(champ.img)}" alt=""><div><h3>${esc(champ.name)}</h3><p class="mute">${esc(champ.artist)} · ${esc(champ.sub)}</p><p>Finaliste : <b>${esc(second.name)}</b></p></div></div>`;
  $('#resPlayers').innerHTML = compatHTML(pairs);
  $('#resHistTitle').textContent = 'Le tableau du tournoi';
  const stages = [...new Set(g.rounds.map(r => r.stage))];
  $('#resHist').innerHTML = '<div class="bracket">' + stages.map(sg => {
    const rs = g.rounds.filter(r => r.stage === sg);
    return `<div class="col"><h4>${STAGE(rs.length)}</h4>${rs.map(r => `<div class="m"><div class="${r.w === 'a' ? 'w' : ''}">${esc(r.a.name)}</div><div class="${r.w === 'b' ? 'w' : ''}">${esc(r.b.name)}</div></div>`).join('')}</div>`;
  }).join('') + '</div>';
}

function podiumHTML(board, n) {
  const pod = [board[1], board[0], board[2]];
  return `<div class="podium" style="grid-column:1/-1">${pod.map((x, k) => x ? `<div class="p${[2, 1, 3][k]}"><div class="m">${['🥈', '🥇', '🥉'][k]}</div><div class="n">${esc(x.p.name)}</div><div>${x.pts} pts · ${x.good}/${n}</div></div>` : '<div style="visibility:hidden"></div>').join('')}</div>`;
}
function renderPopResult(g) {
  const board = popBoard(), top = board[0];
  $('#resTitle').innerHTML = top && top.pts ? `🏆 ${esc(top.p.name)} a le meilleur flair !` : 'Fin de la partie';
  $('#resSub').innerHTML = `${esc(g.title)} · ${g.rounds.length} manches · ${board.length} joueur${board.length > 1 ? 's' : ''}`;
  $('#resCards').innerHTML = podiumHTML(board, g.rounds.length);
  $('#resPlayers').innerHTML = `<div class="panel"><h3>Classement</h3><div class="board">${board.map((x, n) => `<div><b>${n + 1}</b><span>${esc(x.p.name)}</span><span class="mute small">${x.good} bonne${x.good > 1 ? 's' : ''} réponse${x.good > 1 ? 's' : ''}</span><span class="pts">${x.pts} pts</span></div>`).join('')}</div></div>`;
  $('#resHistTitle').textContent = 'Les duels';
  $('#resHist').innerHTML = '<table class="hist"><tr><th>#</th><th>Le plus écouté</th><th>Contre</th><th>Trouvé par</th></tr>' + g.rounds.map((r, i) => {
    const w = r.w === 'b' ? r.b : r.a, l = r.w === 'b' ? r.a : r.b, ok = playersAll().filter(p => votesOf(i)[p.id] === (r.w || '').toUpperCase());
    return `<tr><td>${i + 1}</td><td class="w"><b>${esc(w.name)}</b><br><span class="mute">${esc(w.artist)}</span></td><td>${esc(l.name)}<br><span class="mute">${esc(l.artist)}</span></td><td>${ok.length ? ok.map(p => esc(p.name)).join(', ') : '<span class="mute">personne 😬</span>'}</td></tr>`;
  }).join('') + '</table>';
}
function renderTierResult(g) {
  const ps = playersAll();
  const rows = g.rounds.map((r, i) => {
    const v = Object.values(answersOf(i)).map(a => a.c).filter(c => c >= 0 && c < TIERS.length);
    return { r, n: v.length, avg: v.length ? v.reduce((s, c) => s + c, 0) / v.length : 2, mn: Math.min(...v), mx: Math.max(...v) };
  }).filter(x => x.n);
  $('#resTitle').innerHTML = '🏅 La tier list du groupe';
  const voters = ps.filter(p => g.rounds.some((r, i) => answersOf(i)[p.id]));
  $('#resSub').innerHTML = `${esc(g.title)} · ${g.rounds.length} morceaux · ${voters.length} joueur${voters.length > 1 ? 's' : ''}`;
  $('#resCards').innerHTML = `<div class="tierlist" style="grid-column:1/-1">${TIERS.map((T, k) => {
    const items = rows.filter(x => Math.min(TIERS.length - 1, Math.round(x.avg)) === k).sort((a, b) => a.avg - b.avg);
    return `<div class="trow"><b class="tl t${k}">${T}</b><div class="titems">${items.map(x => `<div class="ti"><img src="${esc(x.r.a.img)}" alt="" loading="lazy"><span>${esc(x.r.a.name)}</span></div>`).join('') || '<span class="mute small">—</span>'}</div></div>`;
  }).join('')}</div>`;
  const best = [...rows].sort((a, b) => a.avg - b.avg)[0], fight = [...rows].sort((a, b) => (b.mx - b.mn) - (a.mx - a.mn))[0];
  $('#resPlayers').innerHTML = (best ? `<div class="panel"><h3>👑 Le chouchou du groupe</h3><p><b class="tname">${esc(best.r.a.name)}</b> <span class="mute tsub">${esc(best.r.a.artist)}</span></p></div>` : '')
    + (fight && fight.mx - fight.mn >= 2 ? `<div class="panel"><h3>⚔️ Le son qui divise</h3><p><b class="tname">${esc(fight.r.a.name)}</b> : notes de <b class="tl sm t${fight.mn}">${TIERS[fight.mn]}</b> à <b class="tl sm t${fight.mx}">${TIERS[fight.mx]}</b></p></div>` : '');
  $('#resHistTitle').textContent = 'Les notes de chacun';
  $('#resHist').innerHTML = `<table class="hist"><tr><th>#</th><th>Morceau</th>${voters.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr>` + g.rounds.map((r, i) => `<tr><td>${i + 1}</td><td><b>${esc(r.a.name)}</b><br><span class="mute">${esc(r.a.artist)}</span></td>${voters.map(p => { const c = answersOf(i)[p.id]?.c; return c >= 0 ? `<td><b class="tl sm t${c}">${TIERS[c]}</b></td>` : '<td class="mute">—</td>'; }).join('')}</tr>`).join('') + '</table>';
}
function renderBTResult(g) {
  const board = btBoard().filter(x => x.pts || x.p.online);
  const top = board[0];
  $('#resTitle').innerHTML = top ? `🏆 ${esc(top.p.name)} gagne ${MODE_NAME[g.mode] || 'la partie'} !` : 'Fin de la partie';
  $('#resSub').innerHTML = `${esc(g.title)} · ${g.rounds.length} morceaux · ${board.length} joueur${board.length > 1 ? 's' : ''}`;
  const pod = [board[1], board[0], board[2]];
  $('#resCards').innerHTML = `<div class="podium" style="grid-column:1/-1">${pod.map((x, k) => x ? `<div class="p${[2, 1, 3][k]}"><div class="m">${['🥈', '🥇', '🥉'][k]}</div><div class="n">${esc(x.p.name)}</div><div>${x.pts} pts · ${x.good}/${g.rounds.length}</div></div>` : '<div style="visibility:hidden"></div>').join('')}</div>`;
  const bluffer = isWho() ? [...board].sort((a, b) => (b.bluff || 0) - (a.bluff || 0))[0] : null;
  const fastest = isHeardle() ? [...board].sort((a, b) => b.firsts - a.firsts)[0] : null;
  $('#resPlayers').innerHTML = (fastest && fastest.firsts ? `<div class="panel"><h3>⚡ La gâchette la plus rapide</h3><p><b>${esc(fastest.p.name)}</b> a trouvé en premier ${fastest.firsts} fois.</p></div>` : '') + (bluffer && bluffer.bluff ? `<div class="panel"><h3>🎭 Meilleur bluffeur</h3><p><b>${esc(bluffer.p.name)}</b> a trompé les autres ${bluffer.bluff} fois.</p></div>` : '') + `<div class="panel"><h3>Classement</h3><div class="board">${board.map((x, n) => `<div><b>${n + 1}</b><span>${esc(x.p.name)}</span><span class="mute small">${x.good} bonne${x.good > 1 ? 's' : ''} réponse${x.good > 1 ? 's' : ''}</span><span class="pts">${x.pts} pts</span></div>`).join('')}</div></div>`;
  $('#resHistTitle').textContent = 'Les morceaux';
  $('#resHist').innerHTML = '<table class="hist"><tr><th>#</th><th>Morceau</th><th>Trouvé par</th></tr>' + g.rounds.map((r, i) => {
    const found = playersAll().filter(p => answersOf(i)[p.id]?.c === r.ans && p.id !== r.owner);
    const ownerN = isWho() ? ` · choisi par <b>${esc(playersAll().find(p => p.id === r.owner)?.name || '?')}</b>` : '';
    return `<tr><td>${i + 1}</td><td><b>${esc(r.a.name)}</b><br><span class="mute">${esc(r.a.artist)}</span>${ownerN}</td><td>${found.length ? found.map(p => esc(p.name)).join(', ') : '<span class="mute">personne 😬</span>'}</td></tr>`;
  }).join('') + '</table>';
}

/* Confettis */
function confetti() {
  if (REDUCED) return;
  const cv = $('#confetti'), cx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ff4f8b', '#38d0ff', '#ffd54a', '#1ed760', '#ffffff'];
  const P = Array.from({ length: 140 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, s: 4 + Math.random() * 6, r: Math.random() * 6, c: pick(cols) }));
  const t0 = performance.now();
  const step = t => {
    cx.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) { p.x += p.vx; p.y += p.vy; p.r += 0.1; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore(); }
    if (t - t0 < 3500) requestAnimationFrame(step); else cx.clearRect(0, 0, cv.width, cv.height);
  };
  requestAnimationFrame(step);
}

// Easter egg : le petit léopard caché en bas de l'écran annonce les nouveautés (une différente à chaque clic)
const NEWS = [
  ["Au blind test, ceux qui ont déjà répondu peuvent appuyer sur « Passer », et le morceau suivant démarre tout seul au bout de 10 secondes.", 'In the blind test, players who have already answered can hit “Skip”, and the next song starts on its own after 10 seconds.'],
  ["Tu peux maintenant changer ta réponse ou ton vote, et quand tout le monde a choisi, il te reste encore 5 secondes de dernière chance.", 'You can now change your answer or your vote, and once everyone has picked, you still get 5 seconds of last chance.'],
  ["Trois nouveaux jeux sont arrivés : « Le plus écouté ? », « Devine l'année » et une Tier list pour classer les sons entre amis.", 'Three new games are here: “Most streamed?”, “Guess the year” and a Tier list to rank songs with your friends.'],
  ["Artiste vs Artiste se joue maintenant en équipes, avec jusqu'à 4 artistes de chaque côté et uniquement leurs plus gros tubes.", 'Artist vs Artist is now played in teams, with up to 4 artists on each side and only their biggest hits.'],
  ["Fini les albums live, les remix et les interludes : les parties ne gardent plus que les vrais morceaux studio.", 'No more live albums, remixes or interludes: games now only keep the real studio tracks.']
];
{
  const leo = $('#leo'); let t, k = -1;
  leo.addEventListener('click', () => {
    k = (k + 1) % NEWS.length;
    const en = window.AB_LANG?.() === 'en';
    $('#leoMsg').innerHTML = `<b>🐾 ${en ? "What's new?" : 'Quoi de neuf ?'} (${k + 1}/${NEWS.length})</b><br>${esc(NEWS[k][en ? 1 : 0])}`;
    leo.classList.add('out'); clearTimeout(t);
    try { ensureCtx(); [660, 880, 1320].forEach((f, k) => setTimeout(() => beep(f, 0.08, 0.12, 'sine'), k * 90)); } catch (e) {}
    t = setTimeout(() => leo.classList.remove('out'), 10000);
  });
}

boot();
