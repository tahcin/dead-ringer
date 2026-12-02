// Shared helper for Kiro hook scripts: read the hook event JSON from STDIN
// and collect every file path mentioned anywhere in it.
export async function readEvent() {
  let raw = '';
  if (!process.stdin.isTTY) {
    for await (const chunk of process.stdin) raw += chunk;
  }
  let event = {};
  try { event = raw ? JSON.parse(raw) : {}; } catch { event = {}; }
  const paths = new Set();
  const walk = (v) => {
    if (typeof v === 'string') {
      if (/[\\/]|\.\w+$/.test(v) && v.length < 500 && !v.includes('\n')) paths.add(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(event.tool_input ?? event);
  return { event, paths: [...paths] };
}
