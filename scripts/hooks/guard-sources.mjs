// PreToolUse hook: official sources in sources/ are verbatim government alerts. Never edit them.
import { readEvent } from './read-event.mjs';

const { paths } = await readEvent();
const hit = paths.find((p) => /(^|[\\/])sources[\\/]/.test(p));
if (hit) {
  process.stderr.write(
    `Blocked: ${hit} is a verbatim copy of an official alert that drills cite. ` +
      'Do not edit files in sources/. Write your drill under apps/<app>/drills/ instead.\n',
  );
  process.exit(2);
}
process.exit(0);
