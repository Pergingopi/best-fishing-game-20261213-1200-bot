// Lantern Tide — make.fun entry point (Node 22+, standard library only).
//
// The game itself is the static site in game/ (index.html + ES modules, pure
// canvas 2D and WebAudio, no library and no network). This program hands it
// in: it copies game/ and screenshots/ next to this file into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json there with the vendored make.fun library, under the scorer's
// caps. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game/
// tree, and a text budget for the dossier the judge reads.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`main.ts: ${name}/ is missing beside main.ts`);
  cpSync(from, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
copyInto('game');
copyInto('screenshots');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Lantern Tide: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
