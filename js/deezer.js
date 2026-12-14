// Source musicale Deezer, SANS compte : catalogue public + playlists publiques (par lien).
// Mêmes fonctions et mêmes formes de données que spotify.js, pour que le jeu marche pareil.
import { jsonp } from './itunes.js';

const api = (path, params = {}) => jsonp('https://api.deezer.com' + path + '?' + new URLSearchParams({ ...params, output: 'jsonp' })).then(d => {
  if (d && d.error) throw new Error(d.error.message || 'Deezer');
  return d;
});
const img = url => url ? [{ url }] : [];

const track = (t, al) => ({
  id: 'dz' + t.id, name: t.title_short || t.title, uri: null,
  duration_ms: (t.duration || 30) * 1000, track_number: t.track_position || null, disc_number: t.disk_number || 1,
  artists: [{ id: t.artist?.id ? 'dz' + t.artist.id : null, name: t.artist?.name || '' }],
  album: { name: al?.title || t.album?.title || '', images: img(al?.cover_xl || t.album?.cover_xl || t.album?.cover_big), release_date: al?.release_date || '' },
  _preview: t.preview || null, _rank: t.rank || null
});
const artist = a => ({ id: String(a.id), name: a.name, images: img(a.picture_xl || a.picture_big || a.picture_medium), genres: [] });

export const searchArtists = async q => ((await api('/search/artist', { q, limit: 8 })).data || []).map(artist);
export const getArtist = async id => artist(await api('/artist/' + String(id).replace(/^dz/, '')));

const BADALB = /\b(live|en concert|unplugged|remix(es)?|karaok[eé]|instrumental|best of|greatest hits|anthology|commentary)\b/i; // albums live, remix, compilations…
export async function artistAlbums(id, singles) {
  const d = await api('/artist/' + id + '/albums', { limit: 100 });
  const ok = singles ? ['album', 'ep', 'single'] : ['album'];
  const seen = new Map();
  for (const a of d.data || []) {
    if (!ok.includes(a.record_type) || BADALB.test(a.title)) continue;
    const k = a.title.toLowerCase().replace(/\s*[\(\[].*?[\)\]]\s*/g, ' ').replace(/\s*-\s*(deluxe|remaster|expanded|édition|edition).*$/i, '').trim();
    if (!seen.has(k)) seen.set(k, { id: String(a.id), name: a.title, images: img(a.cover_xl || a.cover_big), release_date: a.release_date || '', total_tracks: null });
  }
  return [...seen.values()].sort((x, y) => x.release_date.localeCompare(y.release_date));
}

export async function albumTracks(id) {
  const al = await api('/album/' + id);
  let list = al.tracks?.data || [];
  if ((al.nb_tracks || 0) > list.length) list = (await api('/album/' + id + '/tracks', { limit: 200 })).data || list;
  const tracks = list.map((t, k) => ({ ...track(t, al), track_number: t.track_position || k + 1 }))
    .sort((x, y) => (x.disc_number - y.disc_number) || (x.track_number - y.track_number));
  return { album: { id: String(al.id), name: al.title, images: img(al.cover_xl || al.cover_big) }, tracks };
}

// Les titres les plus populaires d'un artiste
export async function artistPool(id) {
  const d = await api('/artist/' + id + '/top', { limit: 50 });
  return (d.data || []).filter(t => t.readable !== false).map(t => track(t));
}

export async function playlistTracks(id) {
  const out = [];
  for (let index = 0; index < 400; index += 100) {
    const d = await api('/playlist/' + id + '/tracks', { limit: 100, index });
    out.push(...(d.data || []).filter(t => t.readable !== false).map(t => track(t)));
    if (!d.next) break;
  }
  return out;
}

const pl = p => ({ id: String(p.id), name: p.title, images: img(p.picture_xl || p.picture_big || p.picture_medium), owner: { id: p.creator?.id } });

// Lien de playlist ou de profil Deezer → liste de playlists publiques
// Profils Deezer par pseudo (pour retrouver ses playlists sans connexion)
export const searchUsers = async q => ((await api('/search/user', { q, limit: 6 })).data || []).map(u => ({ id: String(u.id), name: u.name, img: u.picture_medium || u.picture || '' }));
export const getUser = async id => { const u = await api('/user/' + id); return { id: String(u.id), name: u.name, img: u.picture_medium || '' }; };
export async function userPlaylists(id) {
  const d = await api('/user/' + id + '/playlists', { limit: 100 });
  return (d.data || []).filter(p => p.public !== false).map(pl);
}

export async function playlistsFromLink(text) {
  const s = String(text || '').trim();
  const m = s.match(/deezer\.com\/(?:[a-z]{2}\/)?(playlist|profile|user)\/(\d+)/i) || (s.match(/^\d{5,}$/) ? [null, 'playlist', s] : null);
  if (!m) {
    if (/deezer\.page\.link|link\.deezer\.com/i.test(s)) throw new Error('ouvre ce lien court dans ton navigateur et copie l\'adresse complète (deezer.com/…)');
    throw new Error('lien Deezer non reconnu');
  }
  if (m[1].toLowerCase() === 'playlist') return [pl(await api('/playlist/' + m[2]))];
  return userPlaylists(m[2]);
}

// Rien à lire côté appareils : sans compte, on joue les extraits
export const devices = async () => [];
