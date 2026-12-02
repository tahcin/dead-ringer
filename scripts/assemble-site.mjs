// Assemble one static site: the landing page at /, each app under /<app>/.
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('site', 'dist', { recursive: true });
for (const app of readdirSync('apps')) {
  const out = `apps/${app}/dist`;
  if (existsSync(out)) cpSync(out, `dist/${app}`, { recursive: true });
}
console.log('Assembled dist/ with', readdirSync('dist').join(', '));
