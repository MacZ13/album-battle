// Trouve un extrait audio public de 30 s pour un morceau Spotify (pour les invités, sans compte).
// Sources : iTunes, puis Deezer en secours (très bon catalogue rap / musique française).

export function jsonp(url) {
  return new Promise((res, rej) => {
    const cb = 'cb_' + Math.random().toString(36).slice(2);
    const s = document.createElement('script');
    const clean = () => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); };
    const t = setTimeout(() => { clean(); rej(new Error('timeout')); }, 12000);
    window[cb] = d => { clean(); res(d); };
    s.onerror = () => { clean(); rej(new Error('network')); };
    s.src = url + (url.includes('?') ? '&' : '?') + 'callback=' + cb;
    document.head.appendChild(s);
  });
}

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s-\s.*$/, ' ').replace(/\b(feat|ft)\b.*$/, ' ')
  .replace(/[^a-z0-9]+/g, ' ').trim();

// Note de ressemblance entre un résultat et le morceau voulu (-1 = rejeté)
function score(nt, na, nal, rTrack, rArtist, rAlbum) {
  let s = 0;
  const rt = norm(rTrack), ra = norm(rArtist);
  if (!rt) return -1;
  if (rt === nt) s += 10;
  else if (rt.startsWith(nt) || nt.startsWith(rt)) s += 6;
  else if (rt.includes(nt) || nt.includes(rt)) s += 3;
  else return -1;
  if (ra === na) s += 5;
  else if (ra.includes(na) || na.includes(ra)) s += 3;
  else return -1;
  if (norm(rAlbum) === nal) s += 3;
  return s;
}
const best = (items, nt, na, nal, get) => {
  let b = null, bs = -1;
  for (const it of items) { const [t, a, al, url] = get(it); if (!url) continue; const s = score(nt, na, nal, t, a, al); if (s > bs) { bs = s; b = url; } }
  return b;
};

async function fromItunes(term, nt, na, nal) {
  const d = await jsonp('https://itunes.apple.com/search?' + new URLSearchParams({ term, entity: 'song', limit: 25, country: 'FR' }));
  return best(d.results || [], nt, na, nal, r => [r.trackName, r.artistName, r.collectionName, r.previewUrl]);
}
async function fromDeezer(q, nt, na, nal) {
  const d = await jsonp('https://api.deezer.com/search?' + new URLSearchParams({ q, limit: 25, output: 'jsonp' }));
  return best(d.data || [], nt, na, nal, r => [r.title, r.artist?.name, r.album?.title, r.preview]);
}

export async function findPreview(artist, track, album) {
  const nt = norm(track), na = norm(artist), nal = norm(album);
  const tries = [
    () => fromItunes(artist + ' ' + track, nt, na, nal),
    () => fromDeezer(track + ' ' + artist, nt, na, nal),
    () => fromDeezer(nt + ' ' + na, nt, na, nal),
    () => fromItunes(nt, nt, na, nal)
  ];
  for (const t of tries) { try { const u = await t(); if (u) return u; } catch (e) {} }
  return null;
}

/* ---------- Catégories du blind test (titres populaires via Deezer) ---------- */
export const CATEGORIES = [
  { id: 'hits', label: '🔥 Hits du moment', chart: true },
  { id: 'rapfr', label: '🇫🇷 Rap français', artists: ['Ninho', 'Jul', 'PNL', 'SCH', 'Damso', 'Booba', 'Nekfeu', 'Gazo', 'Tiakola', 'Orelsan', 'Niska', 'Hamza', 'Werenoi', 'Naps', 'PLK', 'Leto', 'Koba LaD', 'Soolking', 'Lacrim', 'Freeze Corleone', 'Josman', 'Zola'] },
  { id: 'rapus', label: '🎤 Rap US', artists: ['Drake', 'Kendrick Lamar', 'Travis Scott', 'Eminem', 'Kanye West', 'Future', '21 Savage', 'Lil Baby', 'J. Cole', 'Post Malone', 'Nicki Minaj', 'Cardi B', 'Pop Smoke', 'Lil Uzi Vert', 'Tyga', '50 Cent'] },
  { id: 'pop', label: '💖 Pop internationale', artists: ['Taylor Swift', 'Dua Lipa', 'The Weeknd', 'Ariana Grande', 'Billie Eilish', 'Ed Sheeran', 'Harry Styles', 'Bruno Mars', 'Olivia Rodrigo', 'Lady Gaga', 'Rihanna', 'Justin Bieber', 'Miley Cyrus', 'Sabrina Carpenter', 'Doja Cat', 'Shawn Mendes'] },
  { id: 'popfr', label: '🥖 Pop & variété FR', artists: ['Angèle', 'Stromae', 'Aya Nakamura', 'Vianney', 'Clara Luciani', 'Louane', 'Soprano', 'Indila', 'Kendji Girac', 'Zaz', 'M. Pokora', 'Slimane', 'Christophe Maé', 'Julien Doré', 'Amel Bent', 'Jain'] },
  { id: 'urbfr', label: '💜 R&B & pop urbaine FR', artists: ['Aya Nakamura', 'Tayc', 'Dadju', 'Franglish', 'Joé Dwèt Filé', 'Gims', 'Vegedream', 'Naza', 'KeBlack', 'Imen Es', 'Wejdene', 'Lynda', 'Ronisia', 'Theodora'] },
  { id: 'afro', label: '🌍 Afro', artists: ['Burna Boy', 'Wizkid', 'Davido', 'Rema', 'Tems', 'Ayra Starr', 'Asake', 'Fally Ipupa', 'CKay', 'Omah Lay', 'Black Sherif', 'Innoss\'B'] },
  { id: 'latino', label: '💃 Latino', artists: ['Bad Bunny', 'J Balvin', 'Shakira', 'Daddy Yankee', 'Karol G', 'Ozuna', 'Rosalía', 'Maluma', 'Anuel AA', 'Feid', 'Rauw Alejandro', 'Luis Fonsi'] },
  { id: 'rock', label: '🎸 Rock', artists: ['Queen', 'AC/DC', 'Nirvana', 'Linkin Park', 'Imagine Dragons', 'Arctic Monkeys', 'Red Hot Chili Peppers', 'Coldplay', 'Muse', 'The Killers', 'Green Day', 'Foo Fighters', 'Guns N\' Roses', 'Indochine'] },
  { id: 'electro', label: '⚡ Électro & dance', artists: ['David Guetta', 'Daft Punk', 'Calvin Harris', 'Avicii', 'Martin Garrix', 'Kygo', 'Swedish House Mafia', 'DJ Snake', 'Bob Sinclar', 'Major Lazer', 'Tiësto', 'Alan Walker'] },
  { id: '80s', label: '📼 Années 80', artists: ['Michael Jackson', 'Madonna', 'Prince', 'a-ha', 'Whitney Houston', 'Cyndi Lauper', 'Daniel Balavoine', 'Jean-Jacques Goldman', 'Téléphone', 'Desireless', 'Eurythmics', 'Tears for Fears', 'Bon Jovi', 'Duran Duran'] },
  { id: '2000s', label: '💿 Années 2000', artists: ['Britney Spears', 'Beyoncé', 'Usher', 'Black Eyed Peas', 'Diam\'s', 'Corneille', 'Nelly Furtado', 'Christina Aguilera', 'Justin Timberlake', 'Akon', 'Sean Paul', 'Amy Winehouse', 'Kylie Minogue', 'Lorie'] },
  { id: 'kpop', label: '🇰🇷 K-pop', artists: ['BTS', 'BLACKPINK', 'Stray Kids', 'TWICE', 'NewJeans', 'SEVENTEEN', 'EXO', 'Jung Kook', 'aespa', 'LE SSERAFIM', 'Jimin', 'ROSÉ'] }
];

const dzTrack = t => ({
  id: 'dz' + t.id, name: t.title_short || t.title, uri: null, duration_ms: (t.duration || 30) * 1000,
  artists: [{ name: t.artist?.name || '' }], album: { name: t.album?.title || '', images: [{ url: t.album?.cover_xl || t.album?.cover_big || '' }] },
  _preview: t.preview || null, _rank: t.rank || null
});
async function dzTop(name, n) {
  const a = await jsonp('https://api.deezer.com/search/artist?' + new URLSearchParams({ q: name, limit: 1, output: 'jsonp' }));
  const id = a.data?.[0]?.id; if (!id) return [];
  const top = await jsonp('https://api.deezer.com/artist/' + id + '/top?' + new URLSearchParams({ limit: n, output: 'jsonp' }));
  return (top.data || []).filter(t => t.preview && t.readable !== false).map(dzTrack);
}
// Morceaux populaires (avec extrait) pour une liste de catégories
export async function categoryPool(ids, onProgress) {
  const cats = CATEGORIES.filter(c => ids.includes(c.id));
  const jobs = [];
  for (const c of cats) {
    if (c.chart) jobs.push(() => jsonp('https://api.deezer.com/chart/0/tracks?' + new URLSearchParams({ limit: 60, output: 'jsonp' })).then(d => (d.data || []).filter(t => t.preview).map(dzTrack)));
    else { const per = Math.max(4, Math.ceil(10 / cats.length)); for (const n of [...c.artists].sort(() => Math.random() - 0.5).slice(0, per)) jobs.push(() => dzTop(n, 8)); }
  }
  let done = 0; const out = [];
  const worker = async () => { while (jobs.length) { const j = jobs.shift(); try { out.push(...await j()); } catch (e) {} done++; onProgress && onProgress(done); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
}
