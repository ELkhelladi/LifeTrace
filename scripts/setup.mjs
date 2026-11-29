#!/usr/bin/env node
/**
 * Installation « zéro saisie » : npm run setup
 *  1. vérifie la version de Node ;
 *  2. installe les dépendances du frontend ;
 *  3. crée frontend/.env à partir de .env.example si absent ;
 *  4. lance le diagnostic de la machine.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const frontend = join(root, "frontend");
const log = (msg = "") => console.log(msg);

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 19)) {
  log(`✗ Node ${process.versions.node} est trop ancien. Installez Node 22 LTS : https://nodejs.org`);
  process.exit(1);
}
log(`✓ Node ${process.versions.node}`);

log("\n→ Installation des dépendances (1 à 2 minutes)…");
const install = spawnSync("npm", ["install", "--no-audit", "--no-fund"], {
  cwd: frontend,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (install.status !== 0) {
  log("\n✗ npm install a échoué. Essayez : npm install --legacy-peer-deps (dans le dossier frontend).");
  process.exit(install.status ?? 1);
}

const envFile = join(frontend, ".env");
if (!existsSync(envFile)) {
  copyFileSync(join(frontend, ".env.example"), envFile);
  let content = readFileSync(envFile, "utf8");
  if (/^VITE_APPCHECK_DEBUG_TOKEN=\s*$/m.test(content)) {
    const token = randomUUID();
    content = content.replace(/^VITE_APPCHECK_DEBUG_TOKEN=\s*$/m, `VITE_APPCHECK_DEBUG_TOKEN=${token}`);
    writeFileSync(envFile, content);
    log("\n✓ frontend/.env créé.");
    log(`  Jeton App Check généré : ${token}`);
    log("  → Si App Check est « imposé » dans la console Firebase, enregistrez ce jeton une fois");
    log("    (App Check > Applications > Gérer les jetons de debug). Sinon, rien à faire.");
  }
} else {
  log("✓ frontend/.env déjà présent");
}

log("\n→ Diagnostic de la machine :\n");
spawnSync(process.execPath, [join(root, "scripts", "doctor.mjs")], { stdio: "inherit" });

log("\nTerminé. Lancez maintenant :  npm run dev");
