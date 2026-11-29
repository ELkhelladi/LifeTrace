# Activer Gemini Nano (IA locale) dans Chrome

Gemini Nano analyse les **notes et les PDF** directement sur l'ordinateur, sans Internet et sans envoyer de données.
Il n'existe que dans **Chrome pour ordinateur** (pas sur téléphone, pas dans Firefox/Safari, pas en navigation privée).

> **Si Nano est impossible sur une machine, le projet fonctionne quand même** : notes et PDF sont alors analysés par un
> moteur de règles local (aucun envoi de données, aucun Internet nécessaire). Le badge de chaque souvenir indique
> « Gemini Nano » ou « règles locales ». Rien n'est à configurer pour cela.

## 1. Prérequis (vérifiez avec `npm run doctor`)

| Élément | Exigence |
|---|---|
| Navigateur | Google Chrome ordinateur, version **138 ou plus récente** (`chrome://version`) |
| Système | Windows 10/11, macOS 13+, ou Linux |
| Disque | **22 Go libres** sur le disque où est installé le profil Chrome |
| Matériel | Carte graphique avec **plus de 4 Go de VRAM**, **ou** processeur 4 cœurs et **16 Go de RAM** |
| Réseau | Connexion non limitée pour le téléchargement initial (≈ 2 à 4 Go) |

Ces prérequis sont ceux annoncés par Google au moment de la rédaction ; ils évoluent, vérifiez
https://developer.chrome.com/docs/ai/get-started si une étape échoue.

## 2. Activation, pas à pas

1. Ouvrez Chrome et allez à `chrome://flags/#optimization-guide-on-device-model`
   → choisissez **Enabled BypassPerfRequirement** (ignore le test de puissance ; utile avec 8 Go de RAM).
2. Allez à `chrome://flags/#prompt-api-for-gemini-nano` → choisissez **Enabled**.
3. Cliquez sur **Relaunch** (relancer Chrome).
4. Allez à `chrome://components`, trouvez **Optimization Guide On Device Model** et cliquez sur
   **Check for update**. Attendez que la version ne soit plus `0.0.0.0` (le téléchargement peut durer plusieurs minutes).
5. Ouvrez Life Trace, puis la page **Compte** → **Diagnostic Gemini Nano** → lancez le test.
   Vous pouvez aussi vérifier à la main dans la console du navigateur (F12) :
   ```js
   await LanguageModel.availability()   // "available" = prêt · "downloadable" = à télécharger
   ```
6. Si le résultat est `downloadable`, cliquez sur **Activer Gemini Nano** dans la page Assistant
   (le téléchargement exige un clic de l'utilisateur).

Pour suivre l'état du modèle : `chrome://on-device-internals`.

## 3. Avec 8 Go de RAM

- L'option **BypassPerfRequirement** (étape 1) permet à Chrome d'essayer malgré tout. Cela peut fonctionner,
  mais lentement, et rien n'est garanti : fermez les autres applications pendant les tests.
- **L'espace disque (22 Go) n'est pas contournable** : si le disque est presque plein, Chrome supprime le modèle.
- Si Nano ne démarre pas, laissez le moteur de règles locales faire l'analyse : c'est le comportement prévu,
  pas une panne. Pour la démonstration, la machine qui dispose de Nano peut servir de poste principal.

## 4. Problèmes fréquents

| Symptôme | Solution |
|---|---|
| `LanguageModel` est `undefined` | Flag de l'étape 2 absent, ou Chrome pas relancé, ou version trop ancienne |
| `availability()` renvoie `unavailable` | Matériel/disque insuffisant (voir §1) ou navigation privée |
| Reste sur `downloadable` | Étape 4 non faite, ou clic « Activer Gemini Nano » manquant |
| Téléchargement bloqué | Réseau limité/VPN : essayez un autre réseau, puis « Check for update » |
