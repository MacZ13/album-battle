/* Traduction FR → EN de l'interface.
   Le site est écrit en français ; en anglais, chaque texte affiché est
   remplacé à la volée (textes fixes, messages, boutons, infobulles).
   Choix de langue : bouton FR/EN en haut, mémorisé sur l'appareil. */
(() => {
  const KEY = 'ab_lang';
  let lang;
  try { lang = localStorage.getItem(KEY); } catch { }
  if (lang !== 'fr' && lang !== 'en') lang = /^fr\b/i.test(navigator.language || 'fr') ? 'fr' : 'en';

  /* ---------- Textes exacts ---------- */
  const D = new Map(Object.entries({
    // En-tête et accueil
    "Copier le lien d'invitation": 'Copy the invite link',
    "⚠️ L'hôte s'est déconnecté. La partie reprendra dès son retour.": '⚠️ The host disconnected. The game will resume when they’re back.',
    "Crée un salon, envoie le lien à tes potes et faites s'affronter des albums, des artistes ou tout un tournoi de titres. Votes secrets, chrono, révélation.": 'Create a room, send the link to your friends and pit albums, artists or a whole song tournament against each other. Secret votes, timer, big reveal.',
    '🔑 Rejoindre une partie': '🔑 Join a game',
    "Ton pote t'a donné un code ? Tape-le ici.": 'Got a code from a friend? Type it here.',
    'Code du salon': 'Room code',
    'Rejoindre': 'Join',
    'Aucun compte nécessaire.': 'No account needed.',
    '🎮 Créer un salon': '🎮 Create a room',
    "Tu es l'hôte : tu choisis le jeu et la musique. Pas besoin de compte !": 'You’re the host: you pick the game and the music. No account needed!',
    'Sur': 'On', ', ouvre ton app.': ', open your app.', 'Dans': 'In', ', ajoute :': ', add:',
    'Colle le': 'Paste the', 'ici :': 'here:', 'Client ID (32 caractères)': 'Client ID (32 characters)',
    'Enregistrer': 'Save', 'Ton prénom': 'Your name', 'Joueurs max': 'Max players',
    'Créer le salon et obtenir un code': 'Create the room and get a code',
    'Bonus : tu as Spotify Premium ?': 'Bonus: got Spotify Premium?',
    'Connecte-toi pour piocher dans': 'Log in to pick from', 'tes playlists Spotify': 'your Spotify playlists',
    'et entendre les': 'and hear', 'morceaux en entier': 'full tracks',
    '. Sans compte : catalogue Deezer, playlists Deezer publiques et extraits de 30 s.': '. Without an account: Deezer catalog, public Deezer playlists and 30-second previews.',
    'Se connecter à Spotify (optionnel)': 'Log in with Spotify (optional)',
    '✅ Spotify Premium connecté': '✅ Spotify Premium connected',
    "Tes playlists et les morceaux complets sont activés pour toi. Tes invités, eux, n'ont besoin de rien.": 'Your playlists and full tracks are on for you. Your guests don’t need anything.',
    'Se déconnecter de Spotify': 'Log out of Spotify',
    "L'hôte crée un salon et reçoit un code": 'The host creates a room and gets a code',
    'Les amis tapent le code sur le site': 'Friends type the code on the site',
    'Battles, blind test, votes secrets… que le meilleur gagne': 'Battles, blind tests, secret votes… may the best one win',
    'Tu es invité·e !': 'You’re invited!', 'Salon': 'Room',
    '. Pas besoin de compte : choisis juste un prénom.': '. No account needed: just pick a name.',
    'Rejoindre la partie 🎧': 'Join the game 🎧',
    'Monte le son : tu entendras chaque morceau en extrait de 30 s sur ton appareil.': 'Turn the sound up: you’ll hear each track as a 30-second preview on your device.',
    'Code du salon : donne-le à tes amis': 'Room code: give it to your friends',
    'Copier le code': 'Copy the code',
    'Ils vont sur le site, cliquent sur': 'They go to the site, click', 'et tapent ce code.': 'and type this code.',
    'Ou envoie directement le lien': 'Or send the link directly', 'Copier': 'Copy', 'Partager': 'Share',
    '⚠️ Test local (127.0.0.1) : seuls les appareils de cet ordi peuvent rejoindre. En ligne, ça marchera partout.': '⚠️ Local test (127.0.0.1): only devices on this computer can join. Online, it works everywhere.',
    'Joueurs': 'Players', 'En attente…': 'Waiting…',
    'Vote avec les gros boutons ou les touches A / Z': 'Vote with the big buttons or the A / Z keys',
    "Les votes restent secrets jusqu'à la révélation": 'Votes stay secret until the reveal',
    "Balance des réactions pendant l'écoute": 'Send reactions while listening',
    // Choix du jeu
    '1. Choisis un mode de jeu': '1. Pick a game mode',
    "Deux albums d'un artiste, piste contre piste.": 'Two albums by one artist, track against track.',
    '🎤 Artiste vs Artiste': '🎤 Artist vs Artist',
    'Deux artistes, des morceaux tirés au hasard.': 'Two artists, random tracks.',
    '🏆 Tournoi de titres': '🏆 Song tournament',
    "4, 8 ou 16 morceaux, élimination directe jusqu'au champion.": '4, 8 or 16 tracks, knockout until there’s a champion.',
    'Un morceau, 5 propositions : trouve le bon, le plus vite possible.': 'One track, 5 choices: find the right one as fast as you can.',
    '0,5 s de son pour trouver le titre. Pas trouvé ? 1 s, 2 s… mais ça rapporte moins.': '0.5 s of sound to guess the title. Not yet? 1 s, 2 s… but it’s worth less.',
    '🤫 Qui a choisi ce son ?': '🤫 Who picked this song?',
    'Chacun ajoute ses sons en secret, puis on devine qui a mis quoi. Bluff autorisé.': 'Everyone secretly adds songs, then you guess who picked what. Bluffing allowed.',
    "2. D'où viennent les morceaux ?": '2. Where do the tracks come from?',
    '🎵 Catégories': '🎵 Categories', '💿 Un album': '💿 An album', '🎤 Toute la discographie': '🎤 Whole discography',
    '📃 Une de mes playlists': '📃 One of my playlists', '🔀 Toutes mes playlists': '🔀 All my playlists',
    'Taille du tournoi': 'Tournament size', '4 titres (rapide)': '4 tracks (quick)', '8 titres': '8 tracks', '16 titres': '16 tracks',
    '3. Choisis une ou plusieurs catégories': '3. Pick one or more categories',
    'Les titres les plus connus de chaque style. Combine-les pour un blind test mixte !': 'The best-known songs of each style. Combine them for a mixed blind test!',
    "2. Choisis l'artiste": '2. Pick the artist', "3. Choisis l'artiste": '3. Pick the artist', "4. Choisis l'album": '4. Pick the album',
    'Ou pioche un artiste dans tes playlists': 'Or pick an artist from your playlists',
    "Colle le lien d'une playlist ou de ton profil Deezer (public)": 'Paste a link to a Deezer playlist or your (public) Deezer profile',
    'Charger': 'Load', 'Chargement…': 'Loading…',
    '2. Choisis les deux artistes': '2. Pick the two artists', 'Côté rose': 'Pink side', 'Côté bleu': 'Blue side',
    'Ou laisse le hasard choisir dans': 'Or let chance pick from', 'toutes mes playlists': 'all my playlists',
    '🎲 2 artistes au hasard': '🎲 2 random artists', '🎲 Tirage…': '🎲 Drawing…',
    '3. Choisis la playlist': '3. Pick the playlist',
    'Sur Deezer : Partager → Copier le lien. La playlist doit être publique.': 'On Deezer: Share → Copy link. The playlist must be public.',
    '3. Les albums': '3. The albums', '✋ Je choisis les deux': '✋ I pick both',
    "🎲 J'en choisis un, l'autre est une surprise": '🎲 I pick one, the other is a surprise',
    '🎲🎲 Deux albums surprise': '🎲🎲 Two surprise albums',
    'Inclure singles et EP': 'Include singles and EPs',
    'Règles': 'Rules', 'Manches': 'Rounds', 'Écoute par morceau': 'Listening per track', 'Écoute par son': 'Listening per song',
    'Temps pour répondre': 'Time to answer', 'Temps pour voter': 'Time to vote', 'Pas de chrono': 'No timer',
    'Révéler les votes': 'Reveal votes', 'Après chaque manche': 'After each round', 'À la fin (suspense)': 'At the end (suspense)',
    'Ordre': 'Order', 'Piste n vs piste n': 'Track n vs track n', 'Aléatoire': 'Random',
    'Mode aveugle': 'Blind mode', 'Non': 'No', 'Titres cachés jusqu\'au vote': 'Titles hidden until the vote',
    'Démarrer à (toi)': 'Start at (you)', 'Début': 'Start', 'Milieu': 'Middle', 'Au hasard': 'Random',
    'Sons par joueur': 'Songs per player', "Ce qu'il faut trouver": 'What to find', 'Le titre': 'The title',
    "L'artiste": 'The artist', 'Titre + artiste': 'Title + artist', 'Propositions': 'Choices', '3 (facile)': '3 (easy)',
    'Points': 'Points', 'Bonus de rapidité': 'Speed bonus', '100 pts par bonne réponse': '100 pts per right answer',
    'Le son sort où, chez toi ?': 'Where does the sound play for you?', 'Actualiser les appareils': 'Refresh devices',
    '🔊 Ce réglage ne concerne que toi. Tes invités entendent toujours les morceaux sur leur propre appareil (extraits de 30 s), sans compte.': '🔊 This setting only affects you. Your guests always hear the tracks on their own device (30-second previews), no account needed.',
    'Lancer la partie 🚀': 'Start the game 🚀', 'Fermer le salon': 'Close the room',
    // Qui a choisi ce son
    '🤫 Choisis tes sons en secret': '🤫 Pick your songs in secret',
    'Cherche un titre ou un artiste…': 'Search for a song or an artist…', 'Chercher un morceau': 'Search for a track',
    'Tes sons': 'Your songs', "Rien pour l'instant.": 'Nothing yet.', 'Qui est prêt ?': 'Who’s ready?',
    "C'est parti ! 🚀": 'Let’s go! 🚀', "Rien pour l'instant : cherche un son ci-dessus.": 'Nothing yet: search for a song above.',
    'Aucun résultat.': 'No results.', 'Recherche impossible pour le moment.': 'Search unavailable right now.',
    'Il faut au moins 2 joueurs avec des sons.': 'You need at least 2 players with songs.',
    "L'hôte lancera quand tout le monde est prêt.": 'The host will start when everyone is ready.',
    'Retirer': 'Remove', 'Écouter': 'Listen',
    // Partie
    '🔊 Activer le son': '🔊 Turn sound on', '▶ Réécouter': '▶ Replay', '■ Stop': '■ Stop', 'Suivant →': 'Next →', 'Suivant': 'Next',
    'Vote avec les boutons ou les touches A / Z (← / →).': 'Vote with the buttons or the A / Z keys (← / →).',
    'Réponds avec les boutons ou les touches 1 à 5.': 'Answer with the buttons or keys 1 to 5.',
    'Entrée = suivant.': 'Enter = next.',
    '⏳ Prêts ?': '⏳ Ready?', '🎧 Écoute…': '🎧 Listen…', '🗳️ À vous de voter !': '🗳️ Time to vote!', '👀 Révélation': '👀 Reveal',
    '🔒 Votes enregistrés': '🔒 Votes locked', '👀 Réponse': '👀 Answer',
    'Titre mystère': 'Mystery title', 'Réécouter cet extrait': 'Replay this clip',
    "🔇 Aucun extrait trouvé pour ce titre : les invités ne l'entendront pas": '🔇 No preview found for this track: guests won’t hear it',
    "🔇 Pas d'extrait pour les invités": '🔇 No preview for guests',
    '◀ Je préfère celle-ci': '◀ I prefer this one', 'Je préfère celle-ci ▶': 'I prefer this one ▶', '✔ Qualifié': '✔ Through',
    'personne': 'nobody', 'Révéler 👀': 'Reveal 👀', 'Résultat 🏆': 'Results 🏆', 'Tour suivant →': 'Next round →',
    'Manche suivante →': 'Next round →', 'Son suivant →': 'Next song →', 'Morceau suivant →': 'Next track →',
    'Temps écoulé !': 'Time’s up!', 'Ton score': 'Your score',
    '0,5 seconde pour trouver… concentre-toi !': '0.5 seconds to find it… focus!',
    'Qui a bien pu choisir ce son ?': 'Who could have picked this song?',
    'Tiens-toi prêt à répondre…': 'Get ready to answer…', 'Écoute bien les deux…': 'Listen carefully to both…',
    'Qui a choisi ce son ?': 'Who picked this song?', 'Quel est ce titre ?': 'What’s this song?',
    'Qui chante ?': 'Who’s singing?', 'Quel est ce morceau ?': 'What’s this track?',
    '🎧 Qui a choisi ce son ?': '🎧 Who picked this song?', '🎧 Quel est ce titre ?': '🎧 What’s this song?',
    '🎧 Qui chante ?': '🎧 Who’s singing?', '🎧 Quel est ce morceau ?': '🎧 What’s this track?',
    '🎧 Extrait :': '🎧 Clip:', 'En attente des autres…': 'Waiting for the others…', 'Dernier extrait': 'Last clip',
    'Extrait plus long': 'Longer clip', 'Réécouter': 'Replay', 'Réécouter le morceau': 'Replay the track',
    "🤫 C'est ton son ! Ne dis rien… tu gagnes 50 pts par joueur qui se trompe.": '🤫 It’s your song! Say nothing… you get 50 pts for each player who gets it wrong.',
    'Finale': 'Final', 'Demi-finale': 'Semi-final', 'Quart de finale': 'Quarter-final', 'Huitième de finale': 'Round of 16', 'Tour': 'Round',
    'Mes playlists': 'My playlists',
    // Résultats
    'Le détail des manches': 'Round by round', 'Le tableau du tournoi': 'Tournament bracket', 'Les morceaux': 'The tracks',
    'Rejouer avec les mêmes réglages': 'Play again with the same settings', 'Nouvelle partie': 'New game',
    "L'hôte peut relancer une partie, reste sur cette page.": 'The host can start another game, stay on this page.',
    'Égalité parfaite !': 'Perfect tie!', "l'emporte": 'wins', 'égalité': 'tie', '· préfère': '· prefers',
    '💞 Âmes sœurs musicales': '💞 Musical soulmates', '⚔️ Les manches qui divisent': '⚔️ The most divisive rounds',
    'Aucune, accord parfait !': 'None, total agreement!', '🏆 Le champion est…': '🏆 And the champion is…',
    'Finaliste :': 'Runner-up:', 'Fin de la partie': 'Game over', '⚡ La gâchette la plus rapide': '⚡ Fastest trigger',
    '🎭 Meilleur bluffeur': '🎭 Best bluffer', 'Classement': 'Ranking', 'Morceau': 'Track', 'Trouvé par': 'Found by',
    '· choisi par': '· picked by', 'personne 😬': 'nobody 😬', 'Oups': 'Oops',
    'Hôte : Spotify · Invités : extraits publics iTunes / Deezer · Salons : Firebase': 'Host: Spotify · Guests: public iTunes / Deezer previews · Rooms: Firebase',
    // Messages
    'Salon introuvable': 'Room not found', 'Le code': 'The code',
    'ne correspond à aucun salon ouvert. Vérifie le lien.': 'doesn’t match any open room. Check the link.',
    'Accès refusé': 'Access denied', "L'hôte t'a retiré de ce salon.": 'The host removed you from this room.',
    'Le code fait 5 caractères (lettres et chiffres).': 'The code is 5 characters (letters and numbers).',
    "Ce compte Spotify n'est pas encore autorisé sur Vinyl Clash : il faut Spotify Premium et être ajouté par le créateur. Tu peux jouer sans Spotify, avec Deezer !": 'This Spotify account isn’t allowed on Vinyl Clash yet: it needs Spotify Premium and to be added by the creator. You can play without Spotify, with Deezer!',
    'Ça ne ressemble pas à un Client ID (32 caractères).': 'That doesn’t look like a Client ID (32 characters).',
    'Salon fermé': 'Room closed', "Ce salon n'existe plus ou tu n'y as plus accès.": 'This room no longer exists or you no longer have access.',
    'Lien copié ! Envoie-le à tes potes.': 'Link copied! Send it to your friends.', 'Sélectionne et copie le lien.': 'Select and copy the link.',
    "L'hôte a fermé ce salon.": 'The host closed this room.', 'Retiré du salon': 'Removed from the room',
    "L'hôte t'a retiré de la partie.": 'The host removed you from the game.', 'Salon complet': 'Room full',
    "Personne pour l'instant": 'Nobody yet', 'Joueur retiré.': 'Player removed.',
    "Tape le nom d'un artiste…": 'Type an artist’s name…', 'Aucun artiste trouvé': 'No artist found',
    'Premier artiste…': 'First artist…', 'Deuxième artiste…': 'Second artist…',
    'Aucune playlist à toi.': 'No playlists of yours.', "Colle le lien d'une playlist Deezer ci-dessus.": 'Paste a Deezer playlist link above.',
    'Playlist ajoutée !': 'Playlist added!', 'Lecture de la playlist…': 'Reading the playlist…', 'Rien de lisible ici.': 'Nothing readable here.',
    'Chargement des albums…': 'Loading albums…', 'Aucun album. Coche « Inclure singles et EP ».': 'No albums. Tick “Include singles and EPs”.',
    '🎲 Surprise !': '🎲 Surprise!', 'Album 1': 'Album 1', 'Album 2': 'Album 2',
    'Je fouille les discographies…': 'Digging through the discographies…', 'Pas assez de morceaux trouvés.': 'Not enough tracks found.',
    'Je prépare les meilleurs titres…': 'Getting the best songs ready…', 'Je mélange tes playlists…': 'Shuffling your playlists…',
    'Je fouille la discographie…': 'Digging through the discography…', 'Aucun extrait audio trouvé pour ces morceaux.': 'No audio previews found for these tracks.',
    'Chargement des titres…': 'Loading tracks…', 'Je retrouve les sons sur Spotify…': 'Finding the songs on Spotify…',
    'Appareil Spotify introuvable : ouvre Spotify dessus, ou choisis « Extraits 30 s ».': 'Spotify device not found: open Spotify on it, or choose “30 s previews”.',
    "pas assez d'artistes différents dans cette playlist": 'not enough different artists in this playlist',
    "ouvre ce lien court dans ton navigateur et copie l'adresse complète (deezer.com/…)": 'open this short link in your browser and copy the full address (deezer.com/…)',
    'lien Deezer non reconnu': 'Deezer link not recognised',
    'Lecture dans le navigateur refusée : il faut un compte Premium.': 'Playback in the browser refused: a Premium account is required.',
    'Impossible de créer un salon, réessaie.': 'Couldn’t create a room, try again.',
    'Remplis la config Firebase dans': 'Fill in the Firebase config in', '(voir README.md).': '(see README.md).',
    // Catégories
    '🔥 Hits du moment': '🔥 Current hits', '🇫🇷 Rap français': '🇫🇷 French rap', '💖 Pop internationale': '💖 International pop',
    '🥖 Pop & variété FR': '🥖 French pop', '💜 R&B & pop urbaine FR': '💜 French R&B & urban pop', '⚡ Électro & dance': '⚡ Electro & dance',
    '📼 Années 80': '📼 80s', '💿 Années 2000': '💿 2000s',
    'Clique un album': 'Click an album', 'Clique un 2e album': 'Click a 2nd album',
    'Pas assez de morceaux pour un tournoi.': 'Not enough tracks for a tournament.',
    'Il faut au moins 3 morceaux pour un blind test.': 'A blind test needs at least 3 tracks.',
    'Couper les sons des boutons': 'Mute button sounds', 'Activer les sons des boutons': 'Turn button sounds on',
    'Mets ton prénom pour continuer 🙂': 'Enter your name to continue 🙂', 'Obligatoire': 'Required',
    'Tu es sur Deezer ?': 'On Deezer?',
    'Tape ton pseudo Deezer (ou colle le lien de ton profil) pour retrouver': 'Type your Deezer username (or paste your profile link) to find',
    'tes playlists publiques': 'your public playlists', 'dans le jeu.': 'in the game.',
    'Ton pseudo ou le lien de ton profil Deezer': 'Your username or Deezer profile link', 'Chercher': 'Search',
    '✅ Deezer :': '✅ Deezer:', "Pour qu'une playlist apparaisse, elle doit être publique sur Deezer.": 'A playlist only shows up if it’s public on Deezer.',
    'Changer de compte Deezer': 'Change Deezer account', 'Recherche…': 'Searching…',
    "C'est toi ? Touche ton profil :": 'Is that you? Tap your profile:', 'Aucun profil Deezer trouvé avec ce nom.': 'No Deezer profile found with that name.',
    'Aucune playlist publique trouvée.': 'No public playlists found.',
    "Compte enregistré, mais aucune playlist publique pour l'instant.": 'Account saved, but no public playlists yet.',
    'Deezer non joignable pour le moment.': 'Can’t reach Deezer right now.',
    'Ce lien court ne marche pas ici : tape plutôt ton pseudo Deezer.': 'That short link doesn’t work here: type your Deezer username instead.',
    "Ajoute ton compte Deezer sur l'accueil, ou colle le lien d'une playlist ci-dessus.": 'Add your Deezer account on the home page, or paste a playlist link above.',
    '© 2026 Vinyl Clash · Créé par': '© 2026 Vinyl Clash · Made by',
    '🔑 Ta propre clé Spotify (gratuit, ~5 min)': '🔑 Your own Spotify key (free, ~5 min)',
    "Spotify limite chaque app à 5 comptes. Avec ta propre clé, c'est": 'Spotify limits each app to 5 accounts. With your own key, it’s', 'ton': 'your',
    ": tu te connectes avec ton compte Premium, sans attendre que quelqu'un t'ajoute.": ': you log in with your Premium account, without waiting for anyone to add you.',
    "app : tu te connectes avec ton compte Premium, sans attendre que quelqu'un t'ajoute.": 'app: you log in with your Premium account, without waiting for anyone to add you.',
    'Va sur': 'Go to', 'et connecte-toi avec ton compte': 'and log in with your', 'Clique sur': 'Click', '. Nom :': '. Name:',
    ', description :': ', description:', 'Jeu entre amis': 'Game with friends',
    ', colle cette adresse puis clique sur': ', paste this address then click', 'Coche': 'Tick', 'et': 'and',
    ', accepte les conditions, puis clique sur': ', accept the terms, then click', 'Ouvre': 'Open',
    'de ton app, copie le': 'of your app, copy the', 'et colle-le ici :': 'and paste it here:', 'Se connecter': 'Log in',
    'Ta clé reste uniquement sur ton appareil.': 'Your key stays only on your device.',
    'Spotify refuse ? Utilise ta propre clé Spotify': 'Spotify says no? Use your own Spotify key',
    '🔑 Clé Spotify perso active ·': '🔑 Personal Spotify key active ·', 'Retirer ma clé': 'Remove my key',
    'Adresse copiée !': 'Address copied!', "Sélectionne et copie l'adresse.": 'Select and copy the address.',
    'Clé Spotify perso retirée.': 'Personal Spotify key removed.',
    "Spotify refuse ta clé : vérifie que ton compte est Premium et que l'adresse de redirection est bien ajoutée dans ton app.": 'Spotify rejected your key: check that your account is Premium and that the redirect address is added in your app.',
    "Ce compte Spotify n'est pas encore autorisé sur Vinyl Clash. Utilise ta propre clé Spotify (juste en dessous), ou joue avec Deezer !": 'This Spotify account isn’t allowed on Vinyl Clash yet. Use your own Spotify key (just below), or play with Deezer!',
    'Psst…': 'Psst…', 'Un petit léopard se cache ici…': 'A little leopard is hiding here…'
  }));
  // Catégories sans emoji (dans les titres de partie)
  const CAT = { 'Hits du moment': 'Current hits', 'Rap français': 'French rap', 'Pop internationale': 'International pop', 'Pop & variété FR': 'French pop', 'R&B & pop urbaine FR': 'French R&B & urban pop', 'Électro & dance': 'Electro & dance', 'Années 80': '80s', 'Années 2000': '2000s', 'Mes playlists': 'My playlists', 'Qui a choisi ce son ?': 'Who picked this song?' };
  const title = t => t.split(' + ').map(x => CAT[x] || x).join(' + ');
  const dec = x => x.replace(',', '.');
  const pl = (n, w) => n + ' ' + w + (+n > 1 ? 's' : '');
  const MODE = { 'le blind test': 'the blind test', 'le Heardle': 'the Heardle', 'la partie': 'the game' };

  /* ---------- Textes avec des valeurs ---------- */
  const P = [
    [/^Salon (\w+) · copier le lien$/, (m, c) => `Room ${c} · copy link`],
    [/^Reprendre le salon (\w+)$/, (m, c) => `Rejoin room ${c}`],
    [/^(\d+) playlists? publiques? trouvées?\.$/, (m, n) => `${n} public playlist${+n > 1 ? 's' : ''} found.`],
    [/^Compte Deezer enregistré ! \((\d+) playlists?\)$/, (m, n) => `Deezer account saved! (${n} playlist${+n > 1 ? 's' : ''})`],
    [/^Profil (\d+)$/, (m, n) => `Profile ${n}`],
    [/^Code (\w+) copié !$/, (m, c) => `Code ${c} copied!`],
    [/^Ce salon est limité à (\d+) joueurs\. Demande à l'hôte d'en recréer un plus grand\.$/, (m, n) => `This room is limited to ${n} players. Ask the host to create a bigger one.`],
    [/^(.+) prépare la partie\. Elle démarre toute seule, garde cette page ouverte\.$/s, (m, h) => `${h === "L'hôte" ? 'The host' : h} is setting up the game. It will start on its own, keep this page open.`],
    [/^(\d+) playlists ajoutées !$/, (m, n) => `${n} playlists added!`],
    [/^Lecture impossible \((.*)\)\.$/s, (m, e) => `Couldn’t read it (${tr(e) ?? e}).`],
    [/^Impossible de charger les albums \((.*)\)\.$/s, (m, e) => `Couldn’t load the albums (${tr(e) ?? e}).`],
    [/^(.*)· (\d+) titres$/, (m, a, n) => `${a}· ${n} tracks`],
    [/^Je cherche des morceaux avec du son… (\d+)\/(\d+)$/, (m, a, b) => `Looking for tracks with audio… ${a}/${b}`],
    [/^Je prépare les meilleurs titres… \((\d+)\)$/, (m, n) => `Getting the best songs ready… (${n})`],
    [/^Préparation des extraits (\d+)\/(\d+)…$/, (m, a, b) => `Preparing previews ${a}/${b}…`],
    [/^Piste (\d+)$/, (m, n) => `Track ${n}`],
    [/^Manche (\d+) \/ (\d+)$/, (m, a, b) => `Round ${a} / ${b}`],
    [/^Morceau (\d+) \/ (\d+)$/, (m, a, b) => `Track ${a} / ${b}`],
    [/^Match (\d+) sur (\d+)$/, (m, a, b) => `Match ${a} of ${b}`],
    [/^Prochaine manche dans (\d+) s$/, (m, n) => `Next round in ${n} s`],
    [/^⏱ (\d+) s pour répondre · vaut$/, (m, n) => `⏱ ${n} s to answer · worth`],
    [/^Extrait plus long \(([\d,]+) s\)$/, (m, n) => `Longer clip (${dec(n)} s)`],
    [/^Réécouter \(([\d,]+) s\)$/, (m, n) => `Replay (${dec(n)} s)`],
    [/^(\d+),(\d+) s$/, (m, a, b) => `${a}.${b} s`],
    [/^a trouvé en ([\d,]+) s !(?: \(\+(\d+) autres?\))?\s*(·.*)?$/s, (m, s, more, end) => `found it in ${dec(s)} s!${more ? ` (+${more} other${+more > 1 ? 's' : ''})` : ''}${end ? ' ' + (end.includes('Bravo') ? '· Nice, you’re the fastest ⚡' : end.includes('Toi aussi') ? '· You too ✅' : '· Hurry up ⏱') : ''}`],
    [/^(.+) · ([\d,]+) s$/, (m, n, s) => `${n} · ${dec(s)} s`],
    [/^(.+) ✓ a voté$/, (m, n) => `${n} ✓ voted`],
    [/^(.+) pas de vote$/, (m, n) => `${n} no vote`],
    [/^(.+) trop tard$/, (m, n) => `${n} too late`],
    [/^(.+) ✓ a répondu$/, (m, n) => `${n} ✓ answered`],
    [/^(.+) ⏭ passe$/, (m, n) => `${n} ⏭ skips`],
    [/^(.+) 🎧 cherche…$/, (m, n) => `${n} 🎧 thinking…`],
    [/^❌ (.+) raté$/, (m, n) => `❌ ${n} missed`],
    [/^(.+) ✓ prêt$/, (m, n) => `${n} ✓ ready`],
    [/^(.+) \(toi\)$/, (m, n) => `${n} (you)`],
    [/^Retirer (.+)$/, (m, n) => `Remove ${n}`],
    [/^Réagir (.+)$/, (m, n) => `React ${n}`],
    [/^🎉 C'était le son de (.+)$/s, (m, n) => `🎉 It was ${n}’s song`],
    [/^Ajoute (\d+) morceaux que tu adores\. Personne ne voit tes choix : les autres devront deviner qu'ils viennent de toi !$/, (m, n) => `Add ${n} tracks you love. Nobody sees your picks: the others will have to guess they’re yours!`],
    [/^(\d+) sons au total\. Tu peux lancer quand tout le monde est prêt\.$/, (m, n) => `${n} songs in total. You can start when everyone is ready.`],
    [/^: (\d+) % d'accord$/, (m, n) => `: ${n}% agreement`],
    [/^Le duo le plus opposé : (.+) \((\d+) %\)$/s, (m, d, n) => `Most opposite pair: ${d} (${n}%)`],
    [/^Tournoi « (.*) » · (\d+) titres · (\d+) joueurs?$/s, (m, t, n, j) => `Tournament “${title(t)}” · ${n} tracks · ${pl(j, 'player')}`],
    [/^(.*) · (\d+) manches · (\d+) joueurs?$/s, (m, t, n, j) => `${title(t)} · ${n} rounds · ${pl(j, 'player')}`],
    [/^(.*) · (\d+) morceaux · (\d+) joueurs?$/s, (m, t, n, j) => `${title(t)} · ${n} tracks · ${pl(j, 'player')}`],
    [/^🏆 (.+) gagne (le blind test|le Heardle|la partie) !$/s, (m, n, w) => `🏆 ${n} wins ${MODE[w]}!`],
    [/^a trouvé en premier (\d+) fois\.$/, (m, n) => `found it first ${n} time${+n > 1 ? 's' : ''}.`],
    [/^a trompé les autres (\d+) fois\.$/, (m, n) => `fooled the others ${n} time${+n > 1 ? 's' : ''}.`],
    [/^(Blind test|Heardle) · (.*)$/s, (m, k, t) => `${k} · ${title(t)}`],
    [/^(.+) \((\d+)\)$/, (m, b, n) => D.has(b) ? `${D.get(b)} (${n})` : null],
    [/^Lecteur navigateur indisponible \((.*)\)\. Choisis ton appli Spotify dans « Jouer sur »\.$/s, (m, e) => `Browser player unavailable (${e}). Pick your Spotify app under “Play on”.`]
  ];
  // Messages d'erreur : « Préfixe : détail »
  const PRE = [
    ['Impossible de rejoindre : ', 'Couldn’t join: '], ['Création impossible : ', 'Couldn’t create: '], ['Impossible : ', 'Couldn’t do it: '],
    ['Impossible de charger tes playlists : ', 'Couldn’t load your playlists: '], ['Impossible de charger : ', 'Couldn’t load: '],
    ['Tirage impossible : ', 'Couldn’t draw: '], ['Erreur au lancement : ', 'Error at launch: '], ['Lancement impossible : ', 'Couldn’t start: '],
    ['Lecture Spotify impossible : ', 'Spotify playback failed: '], ['Vote non enregistré : ', 'Vote not saved: '],
    ['Réponse non enregistrée : ', 'Answer not saved: '], ['Choix non enregistré : ', 'Pick not saved: '],
    ['Connexion à Firebase impossible : ', 'Couldn’t connect to Firebase: '], ['Connexion refusée : ', 'Login refused: '],
    ['Échec de connexion Spotify : ', 'Spotify login failed: '], ["Erreur d'authentification du lecteur : ", 'Player authentication error: ']
  ];

  function tr(s) {
    if (D.has(s)) return D.get(s);
    for (const [re, f] of P) { const m = s.match(re); if (m) { const r = f(...m); if (r != null) return r; } }
    for (const [fr, en] of PRE) if (s.startsWith(fr)) { const rest = s.slice(fr.length); return en + (tr(rest) ?? rest); }
    return null;
  }

  /* ---------- Application sur la page ---------- */
  const SKIP = 'script,style,textarea,#leo,#leoLedge,[data-noi18n],.tname,.tsub,#btTitle,#btSub,.dzrow .t,.acl,.picked,.pl,.alb,.wcard b,.champ h3,.bracket .m,.ti span';
  /* ---------- Nouveaux modes (plus écouté, année, tier list) et équipes ---------- */
  for (const [fr, en] of Object.entries({
    'Une ou plusieurs stars par équipe, leurs plus gros titres.': 'One or more stars per team, their biggest songs.',
    '📈 Le plus écouté ?': '📈 Most streamed?',
    'Deux sons : devine lequel cartonne le plus. Bonne réponse = points.': 'Two songs: guess which one is the bigger hit. Right answer = points.',
    "📅 Devine l'année": '📅 Guess the year',
    'Un son, 4 années : trouve sa date de sortie. Plus tu es proche, plus ça rapporte.': 'One song, 4 years: find when it came out. The closer you are, the more you score.',
    'Chacun classe les sons de S à D, puis on découvre la tier list du groupe.': 'Everyone ranks the songs from S to D, then you discover the group’s tier list.',
    "🎤 Les tubes d'un artiste": '🎤 An artist’s hits',
    '2. Compose les deux équipes': '2. Build the two teams',
    "Jusqu'à 4 artistes par équipe.": 'Up to 4 artists per team.',
    'Ajoute un artiste…': 'Add an artist…', 'Retirer cet artiste': 'Remove this artist',
    "Déjà dans l'autre équipe.": 'Already in the other team.',
    'Équipe pleine (4 artistes max).': 'Team full (4 artists max).',
    'Je cherche leurs plus gros titres…': 'Looking for their biggest songs…',
    'Je cherche ses plus gros titres…': 'Looking for their biggest songs…',
    'Temps pour classer': 'Time to rank',
    'Pas assez de morceaux avec une année de sortie.': 'Not enough tracks with a release year.',
    'Il faut au moins 3 morceaux pour une tier list.': 'You need at least 3 tracks for a tier list.',
    'Pas assez de morceaux.': 'Not enough tracks.',
    'Impossible de trouver la popularité de ces morceaux.': 'Couldn’t find how popular these tracks are.',
    'Le plus écouté ?': 'Most streamed?', 'Ton score': 'Your score',
    "◀ C'est le plus écouté": '◀ This one’s more streamed', "C'est le plus écouté ▶": 'This one’s more streamed ▶',
    '🔥 Le plus écouté': '🔥 Most streamed', '🔥 Lequel est le plus écouté ?': '🔥 Which one is streamed more?',
    'Lequel cartonne le plus ?': 'Which one is the bigger hit?', 'Sorti en quelle année ?': 'Released in what year?',
    'Prépare ton classement…': 'Get your ranking ready…',
    '🎧 En quelle année est sorti ce son ?': '🎧 What year did this song come out?', '🎧 Classe ce son !': '🎧 Rank this song!',
    "Chef-d'œuvre": 'Masterpiece', 'Excellent': 'Excellent', 'Bien': 'Good', 'Moyen': 'Average', 'Bof': 'Meh',
    '✅ Tout le monde a voté !': '✅ Everyone has voted!',
    '✅ Tout le monde a répondu !': '✅ Everyone has answered!',
    '⏭ Passer au son suivant': '⏭ Skip to the next song', '⏳ En attente des autres…': '⏳ Waiting for the others…',
    'Réponds pour pouvoir passer': 'Answer first to be able to skip',
    'Voir la tier list 🏅': 'See the tier list 🏅',
    '🏅 La tier list du groupe': '🏅 The group’s tier list',
    '👑 Le chouchou du groupe': '👑 The group’s favourite', '⚔️ Le son qui divise': '⚔️ The most divisive song',
    ': notes de': ': rated from', 'à': 'to', 'Les notes de chacun': 'Everyone’s ratings',
    'Les duels': 'The match-ups', 'Le plus écouté': 'Most streamed', 'Contre': 'Against'
  })) D.set(fr, en);
  P.push(
    [/^⏳ Dernière chance : (\d+) s pour changer d'avis$/, (m, n) => `⏳ Last chance: ${n} s to change your mind`],
    [/^⏭ (\d+)\/(\d+) veulent passer$/, (m, a, b) => `⏭ ${a}/${b} want to skip`],
    [/^Je cherche les années de sortie… (\d+)\/(\d+)$/, (m, a, b) => `Looking up release years… ${a}/${b}`],
    [/^Je vérifie la popularité… (\d+)\/(\d+)$/, (m, a, b) => `Checking popularity… ${a}/${b}`],
    [/^Devine l'année · (.*)$/s, (m, t) => `Guess the year · ${tr(t) ?? t}`],
    [/^Tier list · (.*)$/s, (m, t) => `Tier list · ${tr(t) ?? t}`],
    [/^🏆 (.+) a le meilleur flair !$/s, (m, n) => `🏆 ${n} has the best ear!`]
  );
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const textMem = new WeakMap(), attrMem = new WeakMap(), htmlMem = new WeakMap();

  function doText(n) {
    const raw = n.data, t = raw.trim();
    if (!t || !/[A-Za-zÀ-ÿ]/.test(t)) return;
    const p = n.parentElement; if (!p || p.closest(SKIP) || p.closest('[data-en]')) return;
    const en = tr(t); if (en == null || en === t) return;
    const i = raw.indexOf(t), out = raw.slice(0, i) + en + raw.slice(i + t.length);
    textMem.set(n, [raw, out]); n.data = out;
  }
  function doAttrs(el) {
    if (el.closest(SKIP)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a); if (!v) continue;
      const en = tr(v.trim()); if (en == null || en === v) continue;
      const mem = attrMem.get(el) || {}; mem[a] = [v, en]; attrMem.set(el, mem); el.setAttribute(a, en);
    }
  }
  function doHTML(el) {
    if (htmlMem.has(el) && el.innerHTML === htmlMem.get(el)[1]) return;
    const fr = el.innerHTML, en = el.getAttribute('data-en');
    el.innerHTML = en; htmlMem.set(el, [fr, el.innerHTML]);
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    if (root.matches('[data-en]')) doHTML(root);
    for (const el of root.querySelectorAll('[data-en]')) doHTML(el);
    if (root.matches('[' + ATTRS.join('],[') + ']')) doAttrs(root);
    for (const el of root.querySelectorAll('[' + ATTRS.join('],[') + ']')) doAttrs(el);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) doText(n);
  }
  function restore() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const m = textMem.get(n); if (m && n.data === m[1]) n.data = m[0]; }
    for (const el of document.querySelectorAll('[' + ATTRS.join('],[') + ']')) {
      const mem = attrMem.get(el); if (!mem) continue;
      for (const a in mem) if (el.getAttribute(a) === mem[a][1]) el.setAttribute(a, mem[a][0]);
    }
    for (const el of document.querySelectorAll('[data-en]')) { const m = htmlMem.get(el); if (m && el.innerHTML === m[1]) el.innerHTML = m[0]; }
  }

  let obs = null;
  function start() {
    walk(document.body);
    obs = new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
        else for (const n of m.addedNodes) walk(n);
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function stop() { obs?.disconnect(); obs = null; restore(); }

  function apply() {
    document.documentElement.lang = lang;
    const b = document.getElementById('langBtn');
    if (b) { b.textContent = lang === 'en' ? '🇫🇷 FR' : '🇬🇧 EN'; b.setAttribute('aria-label', lang === 'en' ? 'Passer le site en français' : 'Switch the site to English'); }
    if (lang === 'en') { if (!obs) start(); } else stop();
  }
  window.AB_LANG = () => lang;
  window.AB_T = s => (lang === 'en' ? tr(s) ?? s : s);
  function init() {
    document.getElementById('langBtn')?.addEventListener('click', () => {
      lang = lang === 'en' ? 'fr' : 'en';
      try { localStorage.setItem(KEY, lang); } catch { }
      apply();
    });
    apply();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
