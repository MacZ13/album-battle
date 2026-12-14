# 🎧 Album Battle

Battles musicales entre amis, en ligne. Chacun vote en secret, chrono, révélation, et à la fin on voit qui gagne… et qui a les mêmes goûts.

**Modes de jeu**
- 💿 **Album vs Album** : deux albums d'un artiste, piste contre piste (choisis, 1 choisi + 1 surprise, ou 2 surprises).
- 🎤 **Artiste vs Artiste** : deux artistes, morceaux tirés au hasard dans leurs discographies.
- 🏆 **Tournoi de titres** : 4, 8 ou 16 morceaux (un album, toute une discographie ou une de tes playlists) en élimination directe.

**Pendant la partie** : décompte 3-2-1, votes secrets au clavier ou au doigt, chrono, mode aveugle (titres cachés), réactions emoji en direct, révélation, confettis, « âmes sœurs musicales » (% d'accord entre joueurs). L'hôte peut retirer un joueur ou fermer le salon.

- **L'hôte** se connecte avec Spotify Premium : il choisit l'artiste dans ses playlists et entend les morceaux complets.
- **Les invités** cliquent sur le lien, **sans compte** : ils entendent les mêmes morceaux en extraits de 30 s (catalogue public iTunes).
- **Les salons** sont synchronisés en temps réel avec Firebase.

Aucune installation, aucun `npm` : c'est du HTML/CSS/JS pur, directement hébergeable sur GitHub Pages.

```
album-battle/
├── index.html
├── css/style.css
├── js/
│   ├── config.js      ← tes clés (Spotify + Firebase)
│   ├── app.js         ← écrans et logique du jeu
│   ├── room.js        ← salons Firebase
│   ├── spotify.js     ← connexion et lecture Spotify
│   └── itunes.js      ← extraits 30 s pour les invités
└── firebase-rules.json
```

---

## 1. Firebase (une seule fois, ~5 min)

1. Va sur <https://console.firebase.google.com> → **Créer un projet** (nom : `album-battle`, tu peux désactiver Google Analytics).
2. Menu **Build → Authentication** → **Commencer** → onglet **Sign-in method** → active **Anonyme**.
3. Menu **Build → Realtime Database** → **Créer une base de données** → emplacement **Belgique (europe-west1)** → **mode verrouillé**.
4. Onglet **Règles** de la base : remplace tout par le contenu de `firebase-rules.json` → **Publier**.
5. Roue ⚙️ → **Paramètres du projet** → en bas, **Tes applications** → icône **</>** (Web) → nom `album-battle` → **Enregistrer**.
6. Copie l'objet `firebaseConfig` affiché dans `js/config.js` (partie `firebase`). Vérifie que `databaseURL` est bien rempli.

## 2. Spotify

Dans ton app sur <https://developer.spotify.com/dashboard> → **Settings → Edit → Redirect URIs**, ajoute :

- `http://127.0.0.1:8888/` (pour tester en local)
- `https://TON-PSEUDO.github.io/album-battle/` (une fois en ligne)

Puis colle le **Client ID** dans `js/config.js`.

## 3. Lancer en local

```bash
cd ~/Projets/album-battle
python3 -m http.server 8888 --bind 127.0.0.1
```

Ouvre **http://127.0.0.1:8888/** dans Chrome.
Pour tester un invité sur le même ordi : copie le lien du salon dans un **autre navigateur** (ou un autre onglet).

## 4. Mettre en ligne (GitHub Pages)

1. Crée un dépôt **public** `album-battle` sur GitHub et pousse le dossier.
2. Sur le dépôt : **Settings → Pages → Source : Deploy from a branch → main / (root)**.
3. Ton site sera sur `https://TON-PSEUDO.github.io/album-battle/`.
4. Firebase : **Authentication → Settings → Domaines autorisés** → ajoute `TON-PSEUDO.github.io`.
5. Spotify : ajoute l'URL du site dans les Redirect URIs (voir étape 2).

---

### Limites à connaître

- Spotify (mode développeur) : seul le propriétaire de l'app, avec Premium, peut être **hôte** (jusqu'à 5 comptes ajoutés dans *User Management*). Les invités n'ont aucune limite.
- Les extraits invités viennent d'iTunes : de rares morceaux n'ont pas d'extrait (indiqué sur la carte).
- Les clés de `config.js` sont publiques par nature ; ce sont les règles Firebase qui protègent la base :
  seuls les membres d'un salon peuvent le lire, seul l'hôte pilote la partie, chacun ne peut voter que pour lui-même,
  pendant la manche en cours, et un joueur retiré ne peut pas revenir. La page applique aussi une CSP stricte.
