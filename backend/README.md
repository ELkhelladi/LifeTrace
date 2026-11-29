# Backend — Firebase

Projet Firebase : `life-trace-4291d`.

| Fichier | Rôle |
|---|---|
| `firestore.rules` | Chaque utilisateur ne lit et n'écrit que ses propres souvenirs (`userId == auth.uid`) |
| `firestore.indexes.json` | Index Firestore (aucun requis pour l'instant) |
| `firebase.json` | Configuration de déploiement (règles + hébergement du frontend) |
| `.firebaserc` | Projet par défaut |

## Déployer (depuis la racine du dépôt)

```bash
npx firebase-tools login          # une seule fois
npm run deploy:rules              # publie les règles de sécurité
npm run deploy:web                # construit le frontend et le publie sur Firebase Hosting
```

## À activer une seule fois dans la console Firebase

1. **Authentication** → méthode de connexion **E-mail / Mot de passe**.
2. **Firestore Database** → créer la base, puis `npm run deploy:rules`.
3. **AI Logic** → activer l'API Gemini Developer (utilisée pour les images, audio et vidéo).
4. **App Check** → si l'application est « imposée », ajouter le jeton de debug de `frontend/.env`
   (*Gérer les jetons de debug*) et ajouter `localhost` aux domaines de la clé reCAPTCHA.
5. **Authentication → Paramètres → Domaines autorisés** : `localhost` doit être présent (c'est le cas par défaut).
