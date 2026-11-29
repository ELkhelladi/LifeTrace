#!/usr/bin/env node
/** Diagnostic de la machine : npm run doctor */
import { execSync } from "node:child_process";
import { existsSync, statfsSync } from "node:fs";
import os from "node:os";
import { dirname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const GB = 1024 ** 3;
const results = [];
const add = (level, label, detail) => results.push({ level, label, detail });
const icon = { ok: "✓", warn: "!", fail: "✗" };

// Node
const [major, minor] = process.versions.node.split(".").map(Number);
const nodeOk = major > 20 || (major === 20 && minor >= 19);
add(nodeOk ? "ok" : "fail", "Node.js", `${process.versions.node}${nodeOk ? "" : " — installez Node 22 LTS (https://nodejs.org)"}`);

// Projet
add(existsSync(join(root, "frontend", "node_modules")) ? "ok" : "fail", "Dépendances", existsSync(join(root, "frontend", "node_modules")) ? "installées" : "manquantes — lancez : npm run setup");
add(existsSync(join(root, "frontend", ".env")) ? "ok" : "warn", "Configuration .env", existsSync(join(root, "frontend", ".env")) ? "présente" : "absente — npm run setup la crée");

// Machine
const ramGb = os.totalmem() / GB;
let freeGb = null;
try {
  const s = statfsSync(parse(os.homedir()).root);
  freeGb = (s.bavail * s.bsize) / GB;
} catch { /* indisponible */ }
add("ok", "Système", `${os.type()} ${os.release()} · ${os.cpus().length} cœurs · ${ramGb.toFixed(1)} Go de RAM`);

// Chrome
const chromePaths = {
  win32: [
    join(process.env.PROGRAMFILES ?? "C:\\Program Files", "Google/Chrome/Application/chrome.exe"),
    join(process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)", "Google/Chrome/Application/chrome.exe"),
    join(process.env.LOCALAPPDATA ?? "", "Google/Chrome/Application/chrome.exe"),
  ],
  darwin: ["/Applications/Google Chrome.app"],
  linux: [],
}[process.platform] ?? [];
let chromeFound = chromePaths.some((p) => existsSync(p));
if (!chromeFound && process.platform === "linux") {
  try { execSync("which google-chrome", { stdio: "ignore" }); chromeFound = true; } catch { /* absent */ }
}
add(chromeFound ? "ok" : "warn", "Google Chrome", chromeFound ? "installé (vérifiez la version dans chrome://version — 138 ou plus)" : "introuvable — Gemini Nano n'existe que dans Chrome ordinateur");

// Gemini Nano
const nano = [];
if (freeGb !== null) {
  if (freeGb >= 22) add("ok", "Espace disque (Nano)", `${freeGb.toFixed(0)} Go libres (22 Go requis)`);
  else { add("fail", "Espace disque (Nano)", `${freeGb.toFixed(0)} Go libres — Chrome exige 22 Go pour installer Gemini Nano`); nano.push("espace disque"); }
}
if (ramGb < 16) {
  add("warn", "Mémoire (Nano)", `${ramGb.toFixed(1)} Go : sans carte graphique de plus de 4 Go de VRAM, Chrome refuse Nano en mode processeur (16 Go requis)`);
  nano.push("mémoire");
} else add("ok", "Mémoire (Nano)", "suffisante pour le mode processeur");

console.log("\nLife Trace — diagnostic\n");
for (const r of results) console.log(` ${icon[r.level]}  ${r.label.padEnd(22)} ${r.detail}`);

console.log("\nGemini Nano (IA locale pour notes et PDF)");
if (nano.length === 0) {
  console.log("  Votre machine semble compatible. Suivez docs/GEMINI-NANO.md pour l'activer dans Chrome.");
} else {
  console.log(`  Limite probable : ${nano.join(", ")}.`);
  if (nano.includes("espace disque")) console.log("  Libérez de la place sur le disque de Chrome (22 Go) : aucun réglage ne contourne cette limite.");
  if (nano.includes("mémoire")) console.log("  Mémoire : essayez l'option « BypassPerfRequirement » décrite dans docs/GEMINI-NANO.md (sans garantie).");
  console.log("  Si Nano reste indisponible, l'application fonctionne quand même : notes et PDF sont");
  console.log("  analysés par des règles locales (sans Internet, sans envoi de données) et affichés comme tels.");
}
console.log("");
process.exit(results.some((r) => r.level === "fail" && r.label !== "Espace disque (Nano)") ? 1 : 0);
