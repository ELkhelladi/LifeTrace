# Life Trace

Mémoire personnelle avec IA hybride : **Gemini Nano en local** pour les notes et les PDF, **Gemini Cloud** pour les images, l'audio et la vidéo. Les souvenirs d'une journée sont reliés en une histoire.

## Démarrage (3 commandes)

Prérequis : [Node.js 22 LTS](https://nodejs.org) et Google Chrome.

```bash
npm run setup     # installe tout et crée la configuration (aucune saisie)
npm run dev       # ouvre http://localhost:5173
npm run doctor    # (facultatif) vérifie la machine et la compatibilité de Gemini Nano
```

## Checklist pour une nouvelle machine

1. Installer **Node.js 22 LTS** et **Google Chrome** (version 138 ou plus).
2. Copier le dossier du projet, y compris `frontend/.env` (jamais publié sur Git ; modèle : `frontend/.env.example`).
3. Dans le dossier du projet : `npm run setup`, puis `npm run dev`.
4. Se connecter avec le compte de l'application (ou en créer un).
5. *(Facultatif)* Activer Gemini Nano : [docs/GEMINI-NANO.md](docs/GEMINI-NANO.md).
   Sans Nano, tout fonctionne : les notes et PDF sont analysés par des règles locales.

À faire **une seule fois** par le propriétaire du projet Firebase : voir [backend/README.md](backend/README.md)
(activer Authentication et Firestore, publier les règles, enregistrer le jeton App Check de `frontend/.env`).

## Où est analysé quoi

| Contenu | Analyse |
|---|---|
| Notes, PDF | **Local** — Gemini Nano, sinon règles locales. Jamais envoyés au Cloud. Fonctionne sans Internet. |
| Images, audio, vidéo | **Cloud** — Gemini (fichiers jusqu'à 14 Mo) |
| Histoire d'une journée | **Cloud** — à partir des résumés, données sensibles anonymisées |

## Structure

```
frontend/   application React (par fonctionnalité : auth, dashboard, memories, story, assistant, account, offline, ai)
backend/    Firebase : règles Firestore, index, hébergement
docs/       Gemini Nano, architecture, historique des changements
scripts/    setup et doctor
```

Détails : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Version de production (`frontend/dist`) |
| `npm run lint` | Vérification du code |
| `npm run deploy:rules` | Publie les règles Firestore |
| `npm run deploy:web` | Publie le site sur Firebase Hosting |
