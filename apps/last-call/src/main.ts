// Last Call: a phone-scam rehearsal built on the Dead Ringer skeleton.
// The skeleton owns the rules (engine, scoring, debrief, progress, speech).
// This file only renders a phone call and turns taps into engine calls.
import '@dead-ringer/skeleton/style.css';
import './style.css';
import {
  startRun,
  applyChoice,
  exitRun,
  endRun,
  debrief,
  isEngineError,
  BASE_TAXONOMY,
  recordCompletion,
  getProgress,
  createSpeaker,
  h,
  mount,
  icon,
  pref,
  announcer,
} from '@dead-ringer/skeleton';
import type { Drill, RunState, AnyChoice, DebriefReport, Outcome } from '@dead-ringer/skeleton';

// ── Drills (each JSON file in ../drills is one practice call) ─────────────
const modules = import.meta.glob<Drill>('../drills/*.json', { eager: true, import: 'default' });
const ORDER = ['bank-fraud-team', 'grandkid-in-trouble', 'social-security-suspended', 'computer-virus'];
const drills: Drill[] = Object.values(modules).sort(
  (a, b) => rank(a.id) - rank(b.id) || a.title.localeCompare(b.title),
);
function rank(id: string): number {
  const i = ORDER.indexOf(id);
  return i === -1 ? 99 : i;
}

interface RingContent {
  screen: 'ringing';
  caller: string;
  number: string;
  summary: string;
  voice?: 'female' | 'male';
}
interface LineContent {
  mood?: 'calm' | 'warm' | 'urgent' | 'stern' | 'crying';
}

const firstNodeId = (d: Drill): string => Object.keys(d.nodes)[0] ?? '';
const ringOf = (d: Drill): RingContent => d.nodes[firstNodeId(d)]?.content as RingContent;
const isInspect = (c: AnyChoice): c is Extract<AnyChoice, { inspect: true }> => 'inspect' in c && c.inspect === true;

// ── Preferences ────────────────────────────────────────────────────────────
const voicePref = pref<boolean>('voice', true);
const slowPref = pref<boolean>('slow', false);
const largePref = pref<boolean>('larger-text', false);
const speaker = createSpeaker();
const say = announcer();
const app = document.getElementById('app')!;

function applyTextSize(): void {
  document.documentElement.classList.toggle('larger-text', largePref.get());
}
applyTextSize();

// ── Router: #/ (home), #/call/<id> ────────────────────────────────────────
function route(): void {
  speaker.cancel();
  const m = location.hash.match(/^#\/call\/([a-z0-9-]+)/);
  const drill = m ? drills.find((d) => d.id === m[1]) : undefined;
  document.documentElement.style.setProperty('--haunt', '0');
  if (drill) playCall(drill);
  else renderHome();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// ── Home ───────────────────────────────────────────────────────────────────
const ICON_PHONE =
  '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>';
const ICON_HANGUP =
  '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.5l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8"/><path d="m22 2-20 20"/>';
const ICON_CHECK = '<path d="M20 6 9 17l-5-5"/>';
const ICON_EYE = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
const ICON_LOCK = '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
const ICON_UNLOCK = '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.3"/>';
const ICON_LINK = '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>';
const ICON_BACK = '<path d="m15 18-6-6 6-6"/>';

const OUTCOME_WORDS: Record<string, string> = {
  safe: 'Hung up safely',
  partial: 'Close call',
  scammed: 'Got through',
};

function toggle(label: string, hint: string, p: { get(): boolean; set(v: boolean): void }, after?: () => void) {
  const btn = h(
    'button',
    { class: 'lc-toggle', role: 'switch', 'aria-checked': String(p.get()), type: 'button' },
    h('span', { class: 'lc-toggle__text' }, h('strong', {}, label), h('span', {}, hint)),
    h('span', { class: 'lc-toggle__state', 'aria-hidden': 'true' }, p.get() ? 'On' : 'Off'),
    h('span', { class: 'lc-toggle__track', 'aria-hidden': 'true' }, h('span', { class: 'lc-toggle__thumb' })),
  );
  btn.addEventListener('click', () => {
    const v = !p.get();
    p.set(v);
    btn.setAttribute('aria-checked', String(v));
    const st = btn.querySelector('.lc-toggle__state');
    if (st) st.textContent = v ? 'On' : 'Off';
    after?.();
  });
  return btn;
}

function renderHome(): void {
  document.title = 'Last Call: practise hanging up on a scammer';
  const progress = getProgress();
  const cards = drills.map((d) => {
    const ring = ringOf(d);
    const best = progress[d.id]?.outcome as Outcome | undefined;
    const source = d.sources[0] ? new URL(d.sources[0].url).hostname.replace(/^www\./, '') : '';
    return h(
      'li',
      {},
      h(
        'a',
        { class: 'lc-card', href: `#/call/${d.id}` },
        h(
          'span',
          { class: 'lc-card__index' },
          h('span', { class: 'dr-meta' }, `Based on ${source}`),
        ),
        h(
          'span',
          { class: 'lc-card__body' },
          h('span', { class: 'lc-card__caller' }, ring.caller),
          h('span', { class: 'lc-card__title' }, d.title),
          h('span', { class: 'lc-card__summary' }, ring.summary),
        ),
        best
          ? h('span', { class: `lc-badge lc-badge--${best}` }, OUTCOME_WORDS[best])
          : h('span', { class: 'lc-card__go' }, 'Practise'),
      ),
    );
  });

  mount(
    app,
    h(
      'header',
      { class: 'lc-top' },
      h('a', { class: 'lc-brand', href: '#/' }, h('span', { class: 'lc-brand__mark', 'aria-hidden': 'true' }), 'Last Call'),
      h('a', { class: 'lc-top__link', href: '/' }, 'Part of Dead Ringer'),
    ),
    h(
      'main',
      { class: 'lc-home' },
      h('h1', {}, 'Practise the scam call before a real one comes.'),
      h(
        'p',
        { class: 'lc-lead' },
        'Pick a call below. A pretend scammer will talk to you, and you choose what to say. You can hang up at any time, and nothing you say here goes anywhere.',
      ),
      h('ul', { class: 'lc-cards', role: 'list' }, cards),
      h(
        'section',
        { class: 'lc-settings', 'aria-label': 'Settings' },
        toggle('Caller speaks', 'The words stay on screen', voicePref),
        toggle('Slower voice', 'The caller speaks slowly', slowPref),
        toggle('Larger text', 'All the words get bigger', largePref, applyTextSize),
      ),
      h(
        'section',
        { class: 'lc-family' },
        h('h2', {}, 'Setting this up for a parent or grandparent?'),
        h(
          'p',
          {},
          'Send them this page and try one call together, then talk about the moment it started to feel real. The FTC suggests slowing down, hanging up and calling back on a number you already know, and checking with another family member before sending anyone money.',
        ),
        shareButton(),
      ),
    ),
    footer(),
  );
}

function shareButton(): HTMLButtonElement {
  const btn = h('button', { class: 'dr-btn', type: 'button' }, icon(ICON_LINK), 'Copy link to this page');
  btn.addEventListener('click', async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: 'Last Call', text: 'Practise hanging up on a scammer', url });
      else {
        await navigator.clipboard.writeText(url);
        btn.lastChild!.textContent = 'Link copied';
      }
    } catch {
      /* user closed the share sheet */
    }
  });
  return btn;
}

function footer(): HTMLElement {
  return h(
    'footer',
    { class: 'lc-foot' },
    h(
      'p',
      {},
      'Every call is based on a public scam alert from the FTC, FBI or SSA. Banks and people in these calls are made up. If you think you have been scammed, report it at ',
      h('a', { href: 'https://reportfraud.ftc.gov/', target: '_blank', rel: 'noopener' }, 'ReportFraud.ftc.gov'),
      '.',
    ),
  );
}

// ── The call ───────────────────────────────────────────────────────────────
interface Line {
  who: 'them' | 'you' | 'note';
  text: string;
}

function playCall(drill: Drill): void {
  const ring = ringOf(drill);
  document.title = `${ring.caller} is calling · Last Call`;
  let state: RunState = startRun(drill);
  const transcript: Line[] = [];
  const secretIds = Object.keys(drill.secrets);
  let startedAt = 0;
  let timer = 0;

  const view = h('div', { class: 'lc-call' });
  mount(app, view);

  function frost(): void {
    document.documentElement.style.setProperty('--haunt', String(state.haunting));
  }

  function choose(index: number): void {
    const node = drill.nodes[state.currentNodeId];
    const choice = node?.choices[index];
    if (!choice) return;
    const next = applyChoice(state, drill, index);
    if (isEngineError(next)) return;
    if (isInspect(choice)) {
      transcript.push({ who: 'note', text: choice.clue ?? 'You take a closer look.' });
      say(choice.clue ?? '');
    } else if (state.currentNodeId !== firstNodeId(drill)) {
      transcript.push({ who: 'you', text: choice.label });
    }
    state = next;
    frost();
    if (state.status === 'ended') finish();
    else render();
  }

  function hangUp(): void {
    const next = exitRun(state, drill);
    if (isEngineError(next)) return;
    state = next;
    finish();
  }

  function finish(): void {
    speaker.cancel();
    window.clearInterval(timer);
    const result = endRun(state, drill);
    if (isEngineError(result)) return;
    recordCompletion(drill.id, result.outcome);
    renderDebrief(drill, mergeFlags(debrief(result, drill, BASE_TAXONOMY)), result.endingId, transcript, () => playCall(drill));
  }

  function render(): void {
    const node = drill.nodes[state.currentNodeId];
    if (!node) return;
    const content = (node.content ?? {}) as Partial<RingContent & LineContent>;

    if (content.screen === 'ringing') {
      mount(
        view,
        h('a', { class: 'lc-back', href: '#/' }, icon(ICON_BACK), 'All calls'),
        h(
          'section',
          { class: 'lc-ring', 'aria-label': 'Incoming call' },
          h('p', { class: 'lc-ring__status dr-meta' }, 'Incoming call'),
          h('div', { class: 'lc-ring__avatar', 'aria-hidden': 'true' }, h('span'), h('span'), h('span'), icon(ICON_PHONE)),
          h('h1', { class: 'lc-ring__caller' }, ring.caller),
          h('p', { class: 'lc-ring__number' }, ring.number),
          h(
            'div',
            { class: 'lc-ring__actions' },
            node.choices.map((c, i) => {
              const decline = /decline|ignore|let it ring/i.test(c.label);
              return h(
                'button',
                {
                  class: `lc-round ${decline ? 'lc-round--decline' : 'lc-round--answer'}`,
                  type: 'button',
                  onclick: () => {
                    if (!decline) {
                      startedAt = Date.now();
                      timer = window.setInterval(tick, 1000);
                    }
                    choose(i);
                  },
                },
                h('span', { class: 'lc-round__disc' }, icon(decline ? ICON_HANGUP : ICON_PHONE)),
                h('span', { class: 'lc-round__label' }, c.label),
              );
            }),
          ),
        ),
      );
      say(`Incoming call from ${ring.caller}`);
      return;
    }

    if (node.say) transcript.push({ who: 'them', text: node.say });
    const revealed = new Set(state.infoRevealed);
    const used = new Set(state.appliedInspects);

    mount(
      view,
      h(
        'header',
        { class: 'lc-callbar' },
        h('div', {}, h('p', { class: 'lc-callbar__name' }, ring.caller), h('p', { class: 'lc-callbar__time', id: 'lc-time' }, clock())),
        h(
          'div',
          { class: 'lc-known', 'aria-label': `They now know ${revealed.size} of ${secretIds.length} things about you` },
          h('p', { class: 'lc-known__label dr-meta' }, `What they know: ${revealed.size} of ${secretIds.length}`),
          h(
            'ul',
            { class: 'lc-known__list', role: 'list' },
            secretIds.map((id) =>
              h(
                'li',
                { class: `lc-secret ${revealed.has(id) ? 'is-out' : ''}` },
                icon(revealed.has(id) ? ICON_UNLOCK : ICON_LOCK),
                drill.secrets[id] ?? id,
              ),
            ),
          ),
        ),
      ),
      h(
        'section',
        { class: 'lc-transcript', 'aria-label': 'Conversation', 'aria-live': 'polite' },
        transcript.slice(-5).map((l, i, arr) =>
          h(
            'p',
            { class: `lc-line lc-line--${l.who} ${i === arr.length - 1 && l.who === 'them' ? 'is-current' : ''}` },
            l.who === 'note' ? icon(ICON_EYE) : null,
            l.text,
          ),
        ),
      ),
      h(
        'section',
        { class: 'lc-reply', 'aria-label': 'What do you say?' },
        h('p', { class: 'lc-reply__prompt dr-meta' }, 'What do you say?'),
        node.choices.map((c, i) =>
          isInspect(c)
            ? h(
                'button',
                { class: 'lc-choice lc-choice--inspect', type: 'button', disabled: used.has(i), onclick: () => choose(i) },
                icon(ICON_EYE),
                c.label,
              )
            : h('button', { class: 'lc-choice', type: 'button', onclick: () => choose(i) }, c.label),
        ),
      ),
      h(
        'button',
        { class: 'lc-hangup', type: 'button', onclick: hangUp },
        icon(ICON_HANGUP),
        drill.exit?.label ?? 'Hang up',
      ),
    );

    if (node.say && voicePref.get()) {
      speaker.speak(node.say, {
        rate: slowPref.get() ? 0.82 : 0.98,
        voiceHint: ring.voice ?? 'female',
        mood: content.mood,
      });
    }
    (view.querySelector('.lc-choice') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  function clock(): string {
    if (!startedAt) return '0:00';
    const s = Math.floor((Date.now() - startedAt) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function tick(): void {
    const t = document.getElementById('lc-time');
    if (t) t.textContent = clock();
  }

  frost();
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
  safe: 'You hung up on a scammer.',
  partial: 'Close call. They got a little, but you stopped before the part that matters.',
  scammed: 'This one got through, and that is why we practise.',
};

function renderDebrief(drill: Drill, report: DebriefReport, endingId: string, transcript: Line[], again: () => void): void {
  document.title = `${HEADLINES[report.outcome]} · Last Call`;
  document.documentElement.style.setProperty('--haunt', String(report.haunting * 0.6));
  const ending = drill.endings[endingId];
  const next = drills[(drills.findIndex((d) => d.id === drill.id) + 1) % drills.length];

  mount(
    app,
    h(
      'main',
      { class: `lc-debrief lc-debrief--${report.outcome}` },
      h('a', { class: 'lc-back', href: '#/' }, icon(ICON_BACK), 'All calls'),
      h('h1', {}, HEADLINES[report.outcome]),
      h('p', { class: 'lc-lead' }, ending?.debrief ?? report.summary),
      report.caughtItems.length
        ? h(
            'section',
            { class: 'lc-flags lc-flags--caught' },
            h('h2', {}, 'Red flags you spotted'),
            h(
              'ul',
              { role: 'list' },
              report.caughtItems.map((f) =>
                h('li', {}, icon(ICON_CHECK), h('div', {}, h('strong', {}, f.name), h('p', {}, f.explanation))),
              ),
            ),
          )
        : null,
      report.missedItems.length
        ? h(
            'section',
            { class: 'lc-flags lc-flags--missed' },
            h('h2', {}, 'Red flags to listen for next time'),
            h(
              'ul',
              { role: 'list' },
              report.missedItems.map((f) =>
                h('li', {}, icon(ICON_EYE), h('div', {}, h('strong', {}, f.name), h('p', {}, f.tip))),
              ),
            ),
          )
        : null,
      report.infoRevealed.length
        ? h(
            'section',
            { class: 'lc-gave' },
            h('h2', {}, 'What the caller got from you'),
            h('ul', { class: 'lc-known__list', role: 'list' }, report.infoRevealed.map((r) => h('li', { class: 'lc-secret is-out' }, icon(ICON_UNLOCK), r.label))),
            h('p', {}, 'In real life, call your bank or the agency on a number you already trust, and report it at ReportFraud.ftc.gov.'),
          )
        : null,
      h(
        'section',
        { class: 'lc-sources' },
        h('h2', {}, 'Read the real alert'),
        h(
          'ul',
          { role: 'list' },
          report.drillSources.map((s) =>
            h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label, h('span', { class: 'lc-sources__url' }, new URL(s.url).hostname))),
          ),
        ),
      ),
      h(
        'div',
        { class: 'lc-debrief__actions' },
        h('button', { class: 'dr-btn dr-btn--primary', type: 'button', onclick: again }, 'Try this call again'),
        next && next.id !== drill.id ? h('a', { class: 'dr-btn', href: `#/call/${next.id}` }, `Next call: ${next.title}`) : null,
      ),
      transcript.length
        ? h(
            'details',
            { class: 'lc-replay' },
            h('summary', {}, 'Read the whole call again'),
            transcript.map((l) => h('p', { class: `lc-line lc-line--${l.who}` }, l.text)),
          )
        : null,
    ),
    footer(),
  );
  say(HEADLINES[report.outcome] ?? "");
}

route();
