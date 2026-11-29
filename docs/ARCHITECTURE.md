# Architecture

```
LifeTrace/
├── frontend/   Application React + TypeScript (Vite)
├── backend/    Firebase : règles de sécurité, index, hébergement
├── docs/       Documentation
└── scripts/    Installation et diagnostic (setup, doctor)
```

L'application est « serverless » : le navigateur parle directement à Firebase. Le dossier `backend/` contient donc
tout ce qui s'exécute côté serveur (règles Firestore, hébergement) ; il se déploie avec la CLI Firebase.

## Frontend (`frontend/src`)

| Dossier | Rôle |
|---|---|
| `app/` | Point d'entrée : routes, fournisseurs |
| `config/` | Initialisation Firebase (Auth, Firestore, App Check) |
| `features/auth` | Connexion / inscription |
| `features/dashboard` | Tableau de bord |
| `features/memories` | Souvenirs : liste, création, envoi des fichiers, recherche |
| `features/story` | « Mon histoire » : récit d'une journée |
| `features/assistant` | Assistant IA (questions, synthèses) |
| `features/account` | Compte et diagnostic Gemini Nano |
| `features/offline` | File d'attente hors-ligne et synchronisation |
| `ai/` | Services IA : Gemini Nano, Gemini Cloud, règles locales, anonymisation |
| `shared/` | Composants UI, mise en page, notifications, utilitaires, types |
| `styles/` | `base.css`, `components.css`, `theme.css` |

Convention de nommage : composants en `PascalCase.tsx` ; services `nom.service.ts` ; contextes `nom.context.ts` ;
types `nom.types.ts`.

## Routage de l'IA

| Contenu | Où il est analysé | Détail |
|---|---|---|
| Notes | Local | Gemini Nano ; sinon règles locales. Jamais envoyées au Cloud. |
| PDF (avec texte) | Local | Texte extrait dans le navigateur, puis même chemin que les notes. |
| Images, audio, vidéo, PDF scanné | Cloud | Gemini Cloud multimodal (fichiers ≤ 14 Mo). |
| « Mon histoire » | Cloud | Reçoit uniquement les résumés, e-mails/téléphones/montants anonymisés. |

Chaque analyse est enregistrée dans `memory.analysis` (résumé, catégorie, tags, date, personnes, lieux, tâches, route).

## Hors-ligne

Les souvenirs créés sans Internet sont enregistrés localement (cache Firestore + IndexedDB) puis synchronisés.
Notes et PDF sont analysés sans connexion (Nano ou règles locales). Les fichiers médias attendent le retour
d'Internet pour l'envoi et l'analyse Cloud.
