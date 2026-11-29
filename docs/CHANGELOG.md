# Life Trace — changements

## Firebase (`src/services/firebase.ts`)
- Config lue depuis `.env` (voir `.env.example`), valeurs du projet `life-trace-4291d` en secours.
- App Check initialisé avant Firebase AI / Firestore (jeton de debug en dev ; `VITE_APPCHECK_ENABLED=false` pour couper).
- Auth : session persistante. Firestore : cache hors-ligne multi-onglets.
- Ajouts : `firestore.rules`, `firebase.json`, `.env.example`.
- Non modifiés : `aiService.ts`, `useHybridAI.ts`, types, services Firestore/Auth/Cloudinary.

## Corrections
Pages alignées sur les vrais contextes/hooks (elles ne compilaient pas). Dates des souvenirs corrigées.

## Interface
Thème sombre/clair, aurora, palette Ctrl/⌘+K, dashboard (Pulse, orbe IA, composition, timeline), navigation mobile.
Styles : `src/styles/modern.css`.

## Pipeline IA hybride + « Mon histoire »
- `src/services/analysisService.ts` (nouveau) : à la création d'un souvenir, analyse automatique.
  - **Notes + PDF (texte)** → Gemini Nano local. Si Nano est indisponible : repli Cloud **après anonymisation** (e-mails, téléphones, montants), signalé dans l'interface.
  - **Images, audio, vidéo** (et PDF scannés) → Gemini Cloud multimodal (fichiers ≤ 14 Mo).
  - Résultat enregistré dans `memory.analysis` : résumé, catégorie, tags, date de l'événement, personnes, lieux, tâches, route utilisée.
- `src/services/storyService.ts` (nouveau) : relie les souvenirs d'un jour en un récit chronologique (Cloud, texte anonymisé, citations [n]) ; repli hors-ligne sans IA.
- `src/pages/StoryPage.tsx` (nouveau, route `/story`) : recherche « hier », « vendredi dernier », « 12 novembre »…, récit, fil conducteur (personnes/lieux récurrents), chronologie avec liens entre événements.
- Reliés au reste : Dashboard (une date dans la question → histoire du jour), palette Ctrl/⌘+K, recherche de souvenirs (inclut résumés, personnes, lieux, texte des PDF), cartes souvenirs (entités + bouton « Analyser » pour les anciens).
- Fichiers existants modifiés (additif) : `types/memory.ts`, `MemoriesContext.tsx`, `hooks/useMemorySearch.ts`. `aiService.ts` et `useHybridAI.ts` restent identiques.
- Dépendance ajoutée : `pdfjs-dist`.

## Version structurée
- Dépôt séparé en `frontend/`, `backend/`, `docs/`, `scripts/`. Frontend organisé par fonctionnalité, fichiers renommés (voir `docs/ARCHITECTURE.md`).
- Interface épurée : plus d'explications ni de marque de hackathon ; page « Confidentialité » devenue « Compte ».
- Notes et PDF : Gemini Nano, sinon règles locales (jamais le Cloud). Images, audio, vidéo : Gemini Cloud.
- Scripts `npm run setup` / `npm run doctor`, configuration `.env` complète, jeton App Check partagé.
- Suppression des anciens fichiers racine de `src` (`memories.ts`, `upload.ts`, `ai.ts`, …) devenus doublons.
- Retrait de Vite DevTools (pastille ronde et raccourci Ctrl+K détourné).
