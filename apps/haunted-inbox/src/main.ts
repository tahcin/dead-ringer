// Haunted Inbox: a phishing and payment-fraud drill for small offices,
// built on the Dead Ringer skeleton. The skeleton owns the rules; this file
// renders a mail client and maps clicks, hovers and reports to engine calls.
import '@dead-ringer/skeleton/style.css';
import './style.css';
import {
  startRun,
  applyChoice,
  endRun,
  debrief,
  isEngineError,
  BASE_TAXONOMY,
  recordCompletion,
  getProgress,
  h,
  mount,
  icon,
  announcer,
} from '@dead-ringer/skeleton';
import type { Drill, RunState, AnyChoice, Choice, DebriefReport, Outcome } from '@dead-ringer/skeleton';

const modules = import.meta.glob<Drill>('../drills/*.json', { eager: true, import: 'default' });
const drills: Drill[] = Object.values(modules).sort((a, b) => a.title.localeCompare(b.title));

interface Targets { sender?: number; link?: number; attachment?: number; open?: number }
interface EmailContent {
  kind: 'email';
  from: { name: string; address: string };
  subject: string;
  time: string;
  preview: string;
  body: string[];
  button?: { text: string; shows: string; real: string };
  attachment?: { name: string; size: string };
  targets?: Targets;
}
interface PageContent { kind: 'page'; url: string; brand: string; heading: string; note: string }
type Content = EmailContent | PageContent;

const isInspect = (c: AnyChoice): c is Extract<AnyChoice, { inspect: true }> => 'inspect' in c && c.inspect === true;
const contentOf = (d: Drill, id: string): Content | undefined => d.nodes[id]?.content as Content | undefined;
const emailIds = (d: Drill): string[] => Object.keys(d.nodes).filter((id) => contentOf(d, id)?.kind === 'email');
/** A message is a trap if any of its choices can catch or miss a red flag. */
const isTrap = (d: Drill, id: string): boolean =>
  (d.nodes[id]?.choices ?? []).some((c) => (c.catches?.length ?? 0) > 0 || (!isInspect(c) && ((c as Choice).misses?.length ?? 0) > 0));

const app = document.getElementById('app')!;
const say = announcer();

const ICON = {
  flag: '<path d="M4 22V4a1 1 0 0 1 1-1h11l-2 4 2 4H5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="1"/><path d="m22 6-10 7L2 6"/>',
};

function route(): void {
  const m = location.hash.match(/^#\/shift\/([a-z0-9-]+)/);
  const drill = m ? drills.find((d) => d.id === m[1]) : undefined;
  document.documentElement.style.setProperty('--haunt', '0');
  if (drill) playShift(drill);
  else renderHome();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

const OUTCOME_WORDS: Record<string, string> = { safe: 'Clean shift', partial: 'Close call', scammed: 'Something got out' };

function topbar(extra?: HTMLElement): HTMLElement {
  return h(
    'header',
    { class: 'hi-top' },
    h('a', { class: 'hi-brand', href: '#/' }, h('span', { class: 'hi-brand__mark', 'aria-hidden': 'true' }), 'Haunted Inbox'),
    extra ?? h('a', { class: 'hi-top__link', href: '/' }, 'Part of Dead Ringer'),
  );
}

// ── Home ───────────────────────────────────────────────────────────────────
function renderHome(): void {
  document.title = 'Haunted Inbox: a phishing drill for small offices';
  const progress = getProgress();
  mount(
    app,
    topbar(),
    h(
      'main',
      { class: 'hi-home' },
      h(
        'div',
        { class: 'hi-hero' },
        h(
          'div',
          {},
          h('h1', {}, 'Some of these emails are scams, and your job this morning is to work out which ones.'),
      h(
        'p',
        { class: 'hi-lead' },
        "You're opening the inbox at a small design studio. Some of the emails are real and some aren't, so click a sender to see the real address and hover a button to see where it goes before you deal with each one. At the end you'll see what you caught, and nothing you do here leaves your browser.",
          ),
        ),
        h('img', { class: 'hi-hero__shot', src: `${import.meta.env.BASE_URL}inbox-shot.png`, alt: 'The fake CEO email from the Monday shift, with the real gmail address revealed as a clue', width: '858', height: '512' }),
      ),
      h(
        'ul',
        { class: 'hi-shifts', role: 'list' },
        drills.map((d) => {
          const ids = emailIds(d);
          const traps = ids.filter((id) => isTrap(d, id)).length;
          const best = progress[d.id]?.outcome as Outcome | undefined;
          return h(
            'li',
            {},
            h(
              'a',
              { class: 'hi-shift', href: `#/shift/${d.id}` },
                            h('span', { class: 'hi-shift__title' }, d.title),
              h('span', { class: 'hi-shift__facts' }, `${ids.length} emails · ${traps} of them are traps · about 4 minutes`),
              best ? h('span', { class: `hi-badge hi-badge--${best}` }, OUTCOME_WORDS[best]) : h('span', { class: 'hi-shift__go' }, 'Start the shift'),
            ),
          );
        }),
      ),
      h(
        'section',
        { class: 'hi-how' },
        h('div', {}, h('h2', {}, 'Click the sender'), h('p', {}, 'See the real address behind the display name.')),
        h('div', {}, h('h2', {}, 'Tap or hover the button'), h('p', {}, 'See where it really goes before you click it.')),
        h('div', {}, h('h2', {}, 'Report or act'), h('p', {}, 'Each red flag comes from an FTC or CISA alert, and the debrief links to the page.')),
      ),
    ),
    footer(),
  );
}

function footer(): HTMLElement {
  return h(
    'footer',
    { class: 'hi-foot' },
    h(
      'p',
      {},
      'Lantern & Lark, Copperline Supplies, DocShare and everyone in these emails are made up. Every trap is based on public guidance from CISA, the FBI and the FTC. Report real phishing to ',
      h('a', { href: 'https://reportfraud.ftc.gov/', target: '_blank', rel: 'noopener' }, 'ReportFraud.ftc.gov'),
      ' and real payment fraud to ',
      h('a', { href: 'https://www.ic3.gov/', target: '_blank', rel: 'noopener' }, 'ic3.gov'),
      '.',
    ),
  );
}

// ── A shift ────────────────────────────────────────────────────────────────
interface Action { nodeId: string; label: string }

function playShift(drill: Drill): void {
  document.title = `${drill.title} · Haunted Inbox`;
  let state: RunState = startRun(drill);
  const ids = emailIds(drill);
  const secretIds = Object.keys(drill.secrets);
  const actions: Action[] = [];
  const clues = new Map<string, string>(); // `${nodeId}:${index}` -> clue
  let lastEmailId = ids[0] ?? '';

  function choose(index: number): void {
    const node = drill.nodes[state.currentNodeId];
    const choice = node?.choices[index];
    if (!choice) return;
    const next = applyChoice(state, drill, index);
    if (isEngineError(next)) return;
    if (isInspect(choice)) {
      clues.set(`${state.currentNodeId}:${index}`, choice.clue ?? '');
      say(choice.clue ?? '');
    } else {
      actions.push({ nodeId: state.currentNodeId, label: choice.label });
    }
    state = next;
    document.documentElement.style.setProperty('--haunt', String(state.haunting));
    if (state.status === 'ended') {
      const result = endRun(state, drill);
      if (isEngineError(result)) return;
      recordCompletion(drill.id, result.outcome);
      renderDebrief(drill, mergeFlags(debrief(result, drill, BASE_TAXONOMY)), actions);
      return;
    }
    render(!isInspect(choice));
  }

  const inspectOnce = (index: number | undefined): void => {
    if (index === undefined) return;
    if (state.appliedInspects.includes(index)) return;
    choose(index);
  };

  function render(moved = false): void {
    const nodeId = state.currentNodeId;
    const node = drill.nodes[nodeId];
    const content = contentOf(drill, nodeId);
    if (!node || !content) return;
    if (content.kind === 'email') lastEmailId = nodeId;
    const position = ids.indexOf(lastEmailId);
    const revealed = new Set(state.infoRevealed);

    const list = h(
      'nav',
      { class: 'hi-list', 'aria-label': 'Inbox' },
      h('p', { class: 'hi-list__head dr-meta' }, `Inbox · ${ids.length} messages`),
      h(
        'ol',
        { role: 'list' },
        ids.map((id, i) => {
          const c = contentOf(drill, id) as EmailContent;
          const done = actions.find((a) => a.nodeId === id);
          const status = id === lastEmailId ? 'is-current' : done ? 'is-done' : i > position ? 'is-unread' : '';
          return h(
            'li',
            { class: `hi-row ${status}`, 'aria-current': id === lastEmailId ? 'true' : null },
            h('span', { class: 'hi-row__from' }, c.from.name),
            h('span', { class: 'hi-row__time dr-meta' }, c.time),
            h('span', { class: 'hi-row__subject' }, c.subject),
            h('span', { class: 'hi-row__preview' }, done ? `You chose: ${done.label}` : c.preview),
          );
        }),
      ),
    );

    const meter = h(
      'div',
      { class: 'hi-meter', 'aria-label': `${revealed.size} of ${secretIds.length} things taken from you` },
      h('span', { class: 'dr-meta' }, `Taken from you ${revealed.size}/${secretIds.length}`),
    );

    const reader = content.kind === 'email' ? renderEmail(nodeId, node.choices, content) : renderPage(node.choices, content);

    mount(
      app,
      topbar(meter),
      h(
        'main',
        { class: 'hi-shell' },
        h(
          'div',
          { class: 'hi-crumbs' },
          h('a', { class: 'hi-back', href: '#/' }, icon(ICON.back), 'All shifts'),
          h('span', { class: 'dr-meta' }, `${drill.title} · message ${Math.max(position, 0) + 1} of ${ids.length}`),
        ),
        h('div', { class: 'hi-panes' }, list, reader),
      ),
    );
    if (moved) (app.querySelector('.hi-reader h1, .hi-page h1') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  function clueFor(nodeId: string, index: number | undefined): HTMLElement | null {
    if (index === undefined) return null;
    const text = clues.get(`${nodeId}:${index}`);
    return text ? h('p', { class: 'hi-clue', role: 'note' }, h('span', { class: 'hi-clue__tag dr-meta' }, 'Clue'), text) : null;
  }

  function renderEmail(nodeId: string, choices: AnyChoice[], c: EmailContent): HTMLElement {
    const t = c.targets ?? {};
    const senderSeen = t.sender !== undefined && clues.has(`${nodeId}:${t.sender}`);
    const linkSeen = t.link !== undefined && clues.has(`${nodeId}:${t.link}`);
    const attachSeen = t.attachment !== undefined && clues.has(`${nodeId}:${t.attachment}`);
    const used = new Set(state.appliedInspects);
    const targeted = new Set([t.sender, t.link, t.attachment].filter((x) => x !== undefined));
    const status = h('div', { class: 'hi-status', 'aria-live': 'polite' }, linkSeen && c.button ? c.button.real : '');

    const sender = h(
      'button',
      {
        class: `hi-sender ${senderSeen ? 'is-inspected' : ''}`,
        type: 'button',
        title: 'Check the sender',
        onclick: () => (t.sender === undefined ? (sender.dataset.open = 'true', sender.classList.add('is-open')) : inspectOnce(t.sender)),
      },
      h('strong', {}, c.from.name),
      h('span', { class: 'hi-sender__addr' }, senderSeen || t.sender === undefined ? `<${c.from.address}>` : 'Show address'),
    );

    const linkBtn = c.button
      ? h(
          'button',
          {
            class: `hi-cta ${linkSeen ? 'is-inspected' : ''}`,
            type: 'button',
            onmouseenter: () => { status.textContent = c.button!.real; inspectOnce(t.link); },
            onfocus: () => { status.textContent = c.button!.real; },
            onmouseleave: () => { if (!linkSeen) status.textContent = ''; },
            onclick: () => { if (t.open !== undefined) choose(t.open); },
          },
          c.button.text,
        )
      : null;

    return h(
      'article',
      { class: 'hi-reader', 'aria-label': 'Message' },
      h('h1', { tabindex: '-1' }, c.subject),
      h('div', { class: 'hi-reader__meta' }, sender, h('span', { class: 'dr-meta' }, `To: you · ${c.time}`)),
      clueFor(nodeId, t.sender),
      h('div', { class: 'hi-body' }, c.body.map((p) => h('p', {}, p)), linkBtn),
      c.button ? status : null,
      clueFor(nodeId, t.link),
      c.attachment
        ? h(
            'button',
            { class: `hi-attach ${attachSeen ? 'is-inspected' : ''}`, type: 'button', onclick: () => inspectOnce(t.attachment) },
            icon(ICON.clip),
            h('span', {}, h('strong', {}, c.attachment.name), h('span', { class: 'dr-meta' }, c.attachment.size)),
          )
        : null,
      clueFor(nodeId, t.attachment),
      // Inspect choices not tied to an element in the message
      choices.some((ch, i) => isInspect(ch) && !targeted.has(i))
        ? h(
            'div',
            { class: 'hi-closer' },
            choices.map((ch, i) =>
              isInspect(ch) && !targeted.has(i)
                ? h('button', { class: 'hi-closer__btn', type: 'button', disabled: used.has(i), onclick: () => choose(i) }, icon(ICON.eye), ch.label)
                : null,
            ),
            choices.map((_, i) => (targeted.has(i) ? null : clueFor(nodeId, i))),
          )
        : null,
      h(
        'div',
        { class: 'hi-actions', role: 'group', 'aria-label': 'What do you do with this email?' },
        h('p', { class: 'dr-meta' }, 'What do you do?'),
        h(
          'div',
          { class: 'hi-actions__row' },
          choices.map((ch, i) => {
            if (isInspect(ch)) {
              return used.has(i) ? null : h('button', { class: 'hi-act hi-act--look', type: 'button', onclick: () => choose(i) }, icon(ICON.eye), ch.label);
            }
            const report = /report/i.test(ch.label);
            return h('button', { class: `hi-act ${report ? 'hi-act--report' : ''}`, type: 'button', onclick: () => choose(i) }, report ? icon(ICON.flag) : null, ch.label);
          }),
        ),
      ),
    );
  }

  function renderPage(choices: AnyChoice[], c: PageContent): HTMLElement {
    return h(
      'section',
      { class: 'hi-page', 'aria-label': 'Web page' },
      h('div', { class: 'hi-browser' }, h('span', { class: 'hi-browser__dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', { class: 'hi-browser__url' }, icon(ICON.lock), c.url)),
      h(
        'div',
        { class: 'hi-login' },
        h('p', { class: 'hi-login__brand' }, h('span', { class: 'hi-brand__mark', 'aria-hidden': 'true' }), c.brand),
        h('h1', { tabindex: '-1' }, c.heading),
        h('p', { class: 'hi-login__note' }, c.note),
        h('label', { class: 'hi-field' }, h('span', { class: 'dr-meta' }, 'Email'), h('input', { value: 'you@lanternlark.co', readonly: true })),
        h('label', { class: 'hi-field' }, h('span', { class: 'dr-meta' }, 'Password'), h('input', { type: 'password', placeholder: 'Your email password', readonly: true })),
      ),
      h(
        'div',
        { class: 'hi-actions' },
        h('p', { class: 'dr-meta' }, 'What do you do?'),
        h('div', { class: 'hi-actions__row' }, choices.map((ch, i) => h('button', { class: `hi-act ${/report|close/i.test(ch.label) ? 'hi-act--report' : ''}`, type: 'button', onclick: () => choose(i) }, ch.label))),
      ),
    );
  }

  render();
}

/** A flag caught once and missed later belongs in "watch for", said honestly. */
function mergeFlags(report: DebriefReport): DebriefReport {
  const missed = new Set(report.missedItems.map((m) => m.flagId));
  const caught = new Set(report.caughtItems.map((c) => c.flagId));
  return {
    ...report,
    caughtItems: report.caughtItems.filter((c) => !missed.has(c.flagId)),
    missedItems: report.missedItems.map((m) =>
      caught.has(m.flagId) ? { ...m, tip: `You spotted this once, but it got past you later. ${m.tip}` } : m,
    ),
  };
}

// ── Debrief ────────────────────────────────────────────────────────────────
const HEADLINES: Record<string, string> = {
  safe: 'Clean shift. Nothing got out.',
  partial: 'Close call. Nothing was taken, but some traps slipped past.',
  scammed: "Something got out this time, which is fine, because that's exactly what a drill is for.",
};

function renderDebrief(drill: Drill, report: DebriefReport, actions: Action[]): void {
  document.title = `${OUTCOME_WORDS[report.outcome]} · Haunted Inbox`;
  const ids = emailIds(drill);
  const ending = Object.values(drill.endings)[0];
  mount(
    app,
    topbar(),
    h(
      'main',
      { class: 'hi-debrief' },
      h('a', { class: 'hi-back', href: '#/' }, icon(ICON.back), 'All shifts'),
      h('p', { class: `hi-badge hi-badge--${report.outcome}` }, OUTCOME_WORDS[report.outcome]),
      h('h1', {}, HEADLINES[report.outcome]),
      h('p', { class: 'hi-lead' }, ending?.debrief ?? report.summary),
      h(
        'table',
        { class: 'hi-table' },
        h('caption', { class: 'dr-meta' }, 'Your shift, message by message'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Email'), h('th', { scope: 'col' }, 'What it was'), h('th', { scope: 'col' }, 'What you did'))),
        h(
          'tbody',
          {},
          ids.map((id) => {
            const c = contentOf(drill, id) as EmailContent;
            const did = actions.filter((a) => a.nodeId === id || (contentOf(drill, a.nodeId)?.kind === 'page' && actions[actions.indexOf(a) - 1]?.nodeId === id)).map((a) => a.label).join(', then ');
            return h(
              'tr',
              {},
              h('td', {}, h('strong', {}, c.subject), h('span', { class: 'dr-meta' }, c.from.address)),
              h('td', {}, isTrap(drill, id) ? h('span', { class: 'hi-tag hi-tag--trap' }, 'Trap') : h('span', { class: 'hi-tag' }, 'Genuine')),
              h('td', {}, did || 'Not reached'),
            );
          }),
        ),
      ),
      report.caughtItems.length
        ? h('section', { class: 'hi-flags' }, h('h2', { class: 'dr-meta' }, 'Red flags you caught'), h('ul', { role: 'list' }, report.caughtItems.map((f) => h('li', {}, icon(ICON.check), h('div', {}, h('strong', {}, f.name), h('p', {}, f.explanation))))))
        : null,
      report.missedItems.length
        ? h('section', { class: 'hi-flags hi-flags--missed' }, h('h2', { class: 'dr-meta' }, 'Red flags to watch for'), h('ul', { role: 'list' }, report.missedItems.map((f) => h('li', {}, icon(ICON.eye), h('div', {}, h('strong', {}, f.name), h('p', {}, f.tip))))))
        : null,
      report.infoRevealed.length
        ? h('section', { class: 'hi-flags' }, h('h2', { class: 'dr-meta' }, 'What got out'), h('p', { class: 'hi-gave' }, report.infoRevealed.map((r) => r.label).join(' · ')), h('p', {}, 'In real life, tell your manager straight away, change the password, and call your bank on a known number to try to stop any payment.'))
        : null,
      h('section', { class: 'hi-flags' }, h('h2', { class: 'dr-meta' }, 'The guidance behind this shift'), h('ul', { class: 'hi-sources', role: 'list' }, report.drillSources.map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label, h('span', { class: 'dr-meta' }, new URL(s.url).hostname)))))),
      h('div', { class: 'hi-debrief__actions' }, h('a', { class: 'dr-btn dr-btn--primary', href: `#/shift/${drill.id}`, onclick: (e: Event) => { e.preventDefault(); playShift(drill); } }, 'Run this shift again'), h('a', { class: 'dr-btn', href: '#/' }, 'All shifts')),
    ),
    footer(),
  );
  say(HEADLINES[report.outcome] ?? "");
}

route();
