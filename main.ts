// Timberworks hand-in program (Node 22, standard library only).
//
// The entry is a static physics sandbox game: game/index.html plus the ES
// modules under game/src/, with the Matter.js engine vendored as a minified
// file under game/vendor/. This program copies game/ and screenshots/ beside
// itself into the grader's /output (MAKEFUN_OUTPUT_DIR locally) and writes
// /output/dossier.json with the kit library's buildDossier, so the dossier
// the judge reads is exactly the one the gate rebuilds.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The sealed gate's caps: dossier text, screenshot count and size, and the
// game tree's entry count, byte total and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log('timberworks: dossier.json written (' + dossier.length + ' bytes, ' + shots.length + ' screenshots)');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('timberworks: buildDossier refused this entry: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
