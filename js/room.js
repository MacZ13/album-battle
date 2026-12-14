// Salons en temps réel avec Firebase Realtime Database + connexion anonyme.
import { CONFIG } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { initializeAuth, browserLocalPersistence, browserSessionPersistence, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getDatabase, ref, set, get, update, remove, onValue, onDisconnect, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

let db = null, uid = null, offset = 0, auth = null;
export const TS = serverTimestamp();
export const now = () => Date.now() + offset;
export const me = () => uid;
const R = (code, p = '') => ref(db, 'rooms/' + code + (p ? '/' + p : ''));

export const configured = () => !!(CONFIG.firebase && CONFIG.firebase.databaseURL && CONFIG.firebase.apiKey);

// guest=true : identité limitée à l'onglet (permet de tester hôte + invité sur le même ordi)
export async function init(guest) {
  const app = initializeApp(CONFIG.firebase);
  auth = initializeAuth(app, { persistence: guest ? browserSessionPersistence : browserLocalPersistence });
  db = getDatabase(app);
  const user = await new Promise(res => { const un = onAuthStateChanged(auth, u => { un(); res(u); }); });
  uid = user ? user.uid : (await signInAnonymously(auth)).user.uid;
  onValue(ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  // Téléphone : après un passage en arrière-plan, on renouvelle la connexion
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') fresh().catch(() => {}); });
  return uid;
}

// Connexion anonyme toujours valide (le jeton peut expirer quand le téléphone met l'onglet en pause)
async function fresh(force) {
  if (!auth) return;
  if (!auth.currentUser) { uid = (await signInAnonymously(auth)).user.uid; return; }
  await auth.currentUser.getIdToken(!!force);
  uid = auth.currentUser.uid;
}
const denied = e => /permission/i.test(String(e?.code || e?.message || ''));
// Réessaie une fois avec une connexion renouvelée si Firebase refuse l'accès
async function retry(fn) {
  try { await fresh(); return await fn(); }
  catch (e) {
    if (!denied(e)) throw e;
    try { await fresh(true); } catch { await auth.signOut().catch(() => {}); uid = (await signInAnonymously(auth)).user.uid; }
    return await fn();
  }
}

// Lecture ponctuelle ; renvoie null si absent ou interdit
export const getOnce = async (code, p) => { try { return (await get(R(code, p))).val(); } catch (e) { return null; } };

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const create = max => retry(() => createRoom(max));
async function createRoom(max) {
  for (let i = 0; i < 8; i++) {
    let code = '';
    for (let j = 0; j < 5; j++) code += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    if (await getOnce(code, 'meta')) continue;
    await set(R(code, 'meta'), { host: uid, created: serverTimestamp(), max: max || 8 });
    await set(R(code, 'state'), { phase: 'lobby' });
    return code;
  }
  throw new Error('Impossible de créer un salon, réessaie.');
}

let presenceOff = null;
export const join = (code, name, host) => retry(() => joinRoom(code, name, host));
async function joinRoom(code, name, host) {
  await update(R(code, 'players/' + uid), { name, host: !!host, online: true, joined: serverTimestamp() });
  if (presenceOff) presenceOff();
  presenceOff = onValue(ref(db, '.info/connected'), s => {
    if (s.val() !== true) return;
    onDisconnect(R(code, 'players/' + uid + '/online')).set(false);
    set(R(code, 'players/' + uid + '/online'), true).catch(() => {});
  });
}

export function watch(code, cb, onErr) { return onValue(R(code), s => cb(s.val()), e => onErr && onErr(e)); }

export const setGame = (code, g) => set(R(code, 'game'), g);
export const setRounds = (code, rounds) => set(R(code, 'game/rounds'), rounds);
export const setWinner = (code, i, w) => set(R(code, 'game/rounds/' + i + '/w'), w);
export const setState = (code, s) => update(R(code, 'state'), s);
export const setPlay = (code, p) => set(R(code, 'play'), p);
export const clearVotes = code => remove(R(code, 'votes'));
export const vote = (code, round, side) => set(R(code, 'votes/' + round + '/' + uid), side);
export const react = (code, e) => set(R(code, 'reactions/' + uid), { e, at: serverTimestamp() });
export async function kick(code, id) { await set(R(code, 'banned/' + id), true); await remove(R(code, 'players/' + id)); }
export const amBanned = code => getOnce(code, 'banned/' + uid);
export const close = code => remove(R(code));
// Blind test
export const answer = (code, round, c) => set(R(code, 'answers/' + round + '/' + uid), { c, t: serverTimestamp() });
export const clearAnswers = code => remove(R(code, 'answers'));
export const setRoundInfo = (code, i, info) => update(R(code, 'game/rounds/' + i), info);
export const leave = code => remove(R(code, 'players/' + uid));
// Heardle / Qui a choisi ce son
export const answerAt = (code, round, c, s) => set(R(code, 'answers/' + round + '/' + uid), { c, s, t: serverTimestamp() });
export const skip = (code, round, s) => set(R(code, 'skips/' + round + '/' + uid), s);
export const clearSkips = code => remove(R(code, 'skips'));
export const setPicks = (code, list) => set(R(code, 'picks/' + uid), list);
export const clearPicks = code => remove(R(code, 'picks'));
