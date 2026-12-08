// Neon Striker 5s — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus the ES
// modules in game/src/), which plays offline in a desktop browser with no
// network request. This program's only job is delivery: copy game/ and
// screenshots/ beside this file into the output directory (/output in the
// grader, MAKEFUN_OUTPUT_DIR anywhere else) and write dossier.json there
// with the vendored make.fun library, so the judge reads exactly the files
// that were handed in. It writes the same bytes on every run and never
// touches the output directory itself, only the entries inside it.

import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB, at most 993 entries
// and 48 MiB under game/, paths under game/ at most 1000 bytes, and the
// dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    console.error('main.ts: game/index.html is missing beside this file');
    process.exitCode = 1;
    return;
  }
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log('main.ts: handed in game/, screenshots/ and dossier.json');
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

handIn();
