// POLEHOUSE entry program (Node 22, standard library only).
// The playable game lives in game/ as static files that open offline in a
// desktop browser. This program hands the entry in: it copies game/ and
// screenshots/ next to itself into the output directory (MAKEFUN_OUTPUT_DIR
// outside the grader, /output inside it) and writes dossier.json there using
// the vendored make.fun library, unchanged, from vendor/makefun-game.ts.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: open game/index.html in Chrome, or serve game/ statically.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = (process.env.MAKEFUN_OUTPUT_DIR ?? '/output').trim() || '/output';

// Validate the entry tree before copying anything: the game entry page and
// at least one screenshot must exist beside this file, or the dossier the
// judge reads would describe an empty entry.
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) {
  console.error('missing game/index.html beside main.ts');
  process.exit(1);
}
if (!existsSync(shotsDir)) {
  console.error('missing screenshots/ beside main.ts');
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// Read back what landed in the output so a silent copy failure is caught
// here, in the local run, instead of at grading time.
for (const rel of ['game/index.html', 'game/game.js']) {
  if (!existsSync(join(out, rel))) {
    console.error('copy verification failed for', rel);
    process.exit(1);
  }
}

// Caps the scorer applies: dossier text budget, at most 4 screenshots of at
// most 256 KiB each, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
