// Connexion Spotify (PKCE), appels Web API et lecteur Web Playback SDK — utilisé par l'hôte uniquement.
import { CONFIG } from './config.js';

const LS = {
  get: k => { try { return JSON.parse(localStorage.getItem('ab_' + k)); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem('ab_' + k, JSON.stringify(v)); } catch (e) {} },
  del: k => { try { localStorage.removeItem('ab_' + k); } catch (e) {} }
};

export const REDIRECT = location.origin + location.pathname.replace(/index\.html$/, '');
const SCOPES = 'playlist-read-private playlist-read-collaborative streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state';

const okId = c => !!c && /^[0-9a-f]{32}$/i.test(c);
// Clé Spotify perso (enregistrée sur l'appareil) en priorité, sinon celle du site
export const clientId = () => okId(LS.get('cid')) ? LS.get('cid') : (okId(CONFIG.spotifyClientId) ? CONFIG.spotifyClientId : null);
export const ownKey = () => okId(LS.get('cid'));
export const setClientId = v => LS.set('cid', v);
export const clearClientId = () => LS.del('cid');
export const loggedIn = () => !!LS.get('tok');
export const logout = () => LS.del('tok');

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64u(a).slice(0, n); };

export async function login() {
  const v = rnd(64);
  LS.set('verifier', v);
  const ch = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    response_type: 'code', client_id: clientId(), scope: SCOPES,
    code_challenge_method: 'S256', code_challenge: ch, redirect_uri: REDIRECT
  });
}

async function tokenReq(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), ...params })
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || d.error || 'auth');
  const old = LS.get('tok') || {};
  const tok = { access: d.access_token, refresh: d.refresh_token || old.refresh, exp: Date.now() + d.expires_in * 1000 };
  LS.set('tok', tok);
  return tok;
}

// À appeler au chargement : termine la connexion si Spotify nous renvoie un ?code=
export async function handleRedirect() {
  const qs = new URLSearchParams(location.search);
  let err = null;
  if (qs.get('error')) err = 'Connexion refusée : ' + qs.get('error');
  if (qs.get('code')) {
    try {
      await tokenReq({ grant_type: 'authorization_code', code: qs.get('code'), redirect_uri: REDIRECT, code_verifier: LS.get('verifier') });
    } catch (e) { err = 'Échec de connexion Spotify : ' + e.message; }
  }
  if (qs.get('code') || qs.get('error')) history.replaceState(null, '', REDIRECT);
  return err;
}

export async function getToken() {
  let t = LS.get('tok');
  if (!t) throw new Error('nologin');
  if (Date.now() > t.exp - 60000) t = await tokenReq({ grant_type: 'refresh_token', refresh_token: t.refresh });
  return t.access;
}

export async function sp(path, opt = {}, retry = true) {
  const url = path.startsWith('http') ? path : 'https://api.spotify.com/v1' + path;
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + await getToken(), 'Content-Type': 'application/json' } });
  if (r.status === 401 && retry) { const t = LS.get('tok'); if (t) { t.exp = 0; LS.set('tok', t); } return sp(path, opt, false); }
  if (r.status === 204 || r.status === 202) return null;
  const txt = await r.text();
  let d = null; try { d = txt ? JSON.parse(txt) : null; } catch (e) {}
  if (!r.ok) { const e = new Error(d?.error?.message || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  return d;
}

export async function all(path) {
  let out = [], next = path;
  while (next) { const d = await sp(next); out = out.concat(d.items || []); next = d.next; }
  return out;
}

const withAlbum = (t, al) => ({ ...t, album: t.album || { id: al.id, name: al.name, images: al.images, release_date: al.release_date } });

export async function albumTracks(id) {
  const d = await sp('/albums/' + id);
  let tr = d.tracks.items || [], next = d.tracks.next;
  while (next) { const p = await sp(next); tr = tr.concat(p.items || []); next = p.next; }
  tr = tr.map(t => withAlbum(t, d)).sort((x, y) => (x.disc_number - y.disc_number) || (x.track_number - y.track_number));
  return { album: d, tracks: tr };
}

export const searchArtists = async q => ((await sp('/search?' + new URLSearchParams({ q, type: 'artist', limit: 8 }))).artists?.items) || [];

const BADALB = /\b(live|en concert|unplugged|remix(es)?|karaok[eé]|instrumental|best of|greatest hits|anthology|commentary)\b/i; // albums live, remix, compilations…
// Albums d'un artiste, sans doublons (deluxe, remaster…) ni albums live
export async function artistAlbums(id, singles) {
  const l = await all(`/artists/${id}/albums?` + new URLSearchParams({ include_groups: singles ? 'album,single' : 'album', limit: 10 }));
  const seen = new Map();
  for (const a of l) {
    if (BADALB.test(a.name)) continue;
    const k = a.name.toLowerCase().replace(/\s*[\(\[].*?[\)\]]\s*/g, ' ').replace(/\s*-\s*(deluxe|remaster|expanded|édition|edition).*$/i, '').trim();
    const p = seen.get(k); if (!p || a.total_tracks > p.total_tracks) seen.set(k, a);
  }
  return [...seen.values()].sort((x, y) => (x.release_date || '').localeCompare(y.release_date || ''));
}

// Morceaux tirés de plusieurs albums d'un artiste
export async function artistPool(id, maxAlbums = 6) {
  const albums = await artistAlbums(id, false);
  const pick = albums.sort(() => Math.random() - 0.5).slice(0, maxAlbums);
  const lists = await Promise.all(pick.map(a => albumTracks(a.id).then(r => r.tracks).catch(() => [])));
  const seen = new Set();
  return lists.flat().filter(t => { const k = t.name.toLowerCase().replace(/\s*[\(\[-].*$/, '').trim(); if (seen.has(k)) return false; seen.add(k); return true; });
}

export const myPlaylists = async () => (await all('/me/playlists?limit=50')).filter(Boolean);
export async function playlistTracks(id) {
  const items = await all(`/playlists/${id}/items?limit=50`);
  return items.map(it => it.item || it.track).filter(t => t && t.type === 'track' && t.uri && !t.is_local);
}

export const devices = async () => ((await sp('/me/player/devices'))?.devices) || [];
export const play = (dev, uri, pos) => sp('/me/player/play?device_id=' + encodeURIComponent(dev), { method: 'PUT', body: JSON.stringify({ uris: [uri], position_ms: Math.round(pos) }) });
export const pause = dev => sp('/me/player/pause?device_id=' + encodeURIComponent(dev), { method: 'PUT' }).catch(() => {});

// Lecteur dans le navigateur (Premium requis)
let player = null, sdkId = null;
export const sdkDevice = () => sdkId;
export function initPlayer(onChange, onError) {
  if (player || window.Spotify) return;
  window.onSpotifyWebPlaybackSDKReady = () => {
    player = new Spotify.Player({ name: 'Vinyl Clash', getOAuthToken: cb => { getToken().then(cb).catch(() => {}); }, volume: 0.8 });
    player.addListener('ready', ({ device_id }) => { sdkId = device_id; onChange(); });
    player.addListener('not_ready', () => { sdkId = null; onChange(); });
    player.addListener('account_error', () => onError("Lecture dans le navigateur refusée : il faut un compte Premium."));
    player.addListener('initialization_error', ({ message }) => onError('Lecteur navigateur indisponible (' + message + '). Choisis ton appli Spotify dans « Jouer sur ».'));
    player.addListener('authentication_error', ({ message }) => onError("Erreur d'authentification du lecteur : " + message));
    player.connect();
  };
  const s = document.createElement('script');
  s.src = 'https://sdk.scdn.co/spotify-player.js';
  document.body.appendChild(s);
}
export async function activate() { try { if (player?.activateElement) await player.activateElement(); } catch (e) {} }
export const getArtist = id => sp('/artists/' + id);
