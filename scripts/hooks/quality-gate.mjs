// Stop hook: typecheck, test and validate. Exit 1 asks Kiro to keep working on the failure.
import { spawnSync } from 'node:child_process';

const steps = [
  ['Typecheck', 'npm', ['-s', '-w', 'skeleton', 'run', 'typecheck']],
  ['Tests', 'npm', ['-s', '-w', 'skeleton', 'test', '--', '--reporter=dot']],
  ['Drill validation', process.execPath, ['skeleton/src/validator/cli.ts']],
];
const failures = [];
for (const [name, cmd, args] of steps) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) failures.push(`## ${name} failed\n${(r.stdout || '') + (r.stderr || '')}`.slice(0, 2500));
}
if (failures.length) {
  process.stderr.write('Quality gate failed. Fix these before finishing:\n\n' + failures.join('\n\n'));
  process.exit(1);
}
process.stdout.write('Quality gate passed: typecheck, tests and drill validation are green.\n');
process.exit(0);
