// PostFileSave hook: validate the drill file(s) the agent just wrote.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readEvent } from './read-event.mjs';

const { paths } = await readEvent();
const drills = paths.filter((p) => /drills[\\/].*\.json$/.test(p) && existsSync(p));
const args = ['skeleton/src/validator/cli.ts', ...(drills.length ? drills : [])];
const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
if (r.status === 0) {
  process.stdout.write(r.stdout);
  process.exit(0);
}
process.stderr.write(
  'The Dead Ringer validator rejected this drill. Fix every error below, then save again.\n' +
    (r.stdout || '') + (r.stderr || ''),
);
process.exit(1);
