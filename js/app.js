// Ekranlar ve akış. Mantık srs.js / session.js / store.js içindedir; burası yalnızca arayüzdür.

import { activeItems, indexContent, isUnlocked, loadCatalog, loadPacks } from './content.js';
import { h, reducedMotion, svg } from './dom.js';
import { REHEARSAL_TYPES, questionText, renderGame } from './games.js';
import { getLang, setLang, t } from './i18n.js';
import { buildICS } from './ics.js';
import { FLOWER_COUNT, plantSVG } from './plants.js';
import { buildRehearsal, buildSession, requeueIndex } from './session.js';
import { LONG_TERM_STAGE, dayNumber, forecast, isDue, isLongTerm, topicGrowth } from './srs.js';
import * as store from './store.js';

const app = {
  state: store.load(),
  catalog: { groups: [], subjects: [] },
  packs: new Map(),
  content: { subjects: [], topics: new Map(), items: new Map(), order: [] },
  screen: 'home',
  params: {},
  session: null,
  cleanup: null,
};

const root = document.getElementById('app');
const TABS = ['home', 'topics', 'progress', 'settings'];
const ICONS = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V11M12 13C7 13 4 10 4 5c5 0 8 3 8 8ZM12 11c0-4 2.500-7 8-7 0 5-3 7-8 7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  topics: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4.500" cy="6" r="1.500" fill="currentColor"/><circle cx="4.500" cy="12" r="1.500" fill="currentColor"/><circle cx="4.500" cy="18" r="1.500" fill="currentColor"/></svg>',
  progress: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20v-6M12 20V5M19 20v-9" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="7" r="2.200" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="17" r="2.200" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

// ---------- yardımcılar ----------

const today = () => dayNumber();
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const cards = () => app.state.cards;

function commit(next) {
  app.state = next;
  store.save(next);
}

function reindex() {
  app.content = indexContent({ catalog: app.catalog, packs: app.packs, state: app.state });
}

async function refreshContent() {
  app.packs = await loadPacks(app.catalog, Object.keys(app.state.subjects));
  reindex();
}

function go(screen, params = {}) {
  app.cleanup?.();
  app.cleanup = null;
  app.screen = screen;
  app.params = params;
  render();
  window.scrollTo(0, 0);
}

const active = () => activeItems(app.content, app.state.unlocked);
const growthOf = (topic) => topicGrowth(topic.items.map((i) => i.id), cards());
const plant = (stage, flower, cls = 'plant') => svg(plantSVG(stage, flower), cls);

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function weekdayMon0() {
  const d = new Date(Date.now() - 4 * 3_600_000);
  return (d.getDay() + 6) % 7;
}

const dateOfDay = (dayNo) => new Date(Date.now() + (dayNo - today()) * 86_400_000);
const weekdayName = (dayNo, width = 'short') => new Intl.DateTimeFormat(getLang(), { weekday: width }).format(dateOfDay(dayNo));

function backBar(label, onclick) {
  return h('button', { class: 'back', type: 'button', onclick }, '‹ ', label);
}

/** İki dokunuşla onay: tarayıcı diyaloğu açmadan geri alınamaz işlemleri korur. */
function confirmButton(label, sureLabel, action, cls = 'btn btn--quiet') {
  let armed = false;
  const b = h('button', { class: cls, type: 'button', onclick: tap }, label);
  function tap() {
    if (armed) return action();
    armed = true;
    b.textContent = sureLabel;
    b.classList.add('is-armed');
    setTimeout(() => {
      armed = false;
      b.textContent = label;
      b.classList.remove('is-armed');
    }, 3500);
  }
  return b;
}

function segmented(options, value, onPick, label) {
  return h(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': label },
    options.map(([val, text]) =>
      h('button', { type: 'button', class: val === value ? 'is-on' : '', 'aria-pressed': String(val === value), onclick: () => onPick(val) }, text),
    ),
  );
}

// ---------- karşılama ----------

function welcome() {
  const nameInput = h('input', {
    class: 'text-input',
    type: 'text',
    id: 'name',
    maxlength: '24',
    autocomplete: 'given-name',
    value: app.state.name,
    oninput: () => commit({ ...app.state, name: nameInput.value.trim() }),
  });
  return h(
    'main',
    { class: 'screen screen--welcome' },
    h('div', { class: 'bed bed--hero' }, [1, 2, 3, 4, 5].map((s, i) => plant(s, i, 'plant plant--rise'))),
    h('h1', null, t('app.name')),
    h('p', { class: 'lede' }, t('welcome.lede')),
    h('ul', { class: 'promises' }, ['welcome.p1', 'welcome.p2', 'welcome.p3'].map((k) => h('li', null, t(k)))),
    h('label', { class: 'field', for: 'name' }, t('welcome.name'), nameInput),
    segmented(
      [
        ['tr', 'Türkçe'],
        ['en', 'English'],
      ],
      getLang(),
      (lang) => {
        commit({ ...app.state, lang });
        setLang(lang);
        render();
      },
      t('settings.language'),
    ),
    h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => go('subjects', { onboarding: true }) }, t('welcome.cta')),
  );
}

// ---------- ders seçimi ----------

function subjectsScreen() {
  const onboarding = !!app.params.onboarding;
  const chosen = app.state.subjects;
  const count = Object.keys(chosen).length;

  function toggle(meta) {
    const next = { ...app.state.subjects };
    if (next[meta.id]) delete next[meta.id];
    else next[meta.id] = { level: meta.levels?.includes('HL') ? 'HL' : 'SL' };
    commit({ ...app.state, subjects: next });
    render();
  }
  function setLevel(id, level) {
    commit({ ...app.state, subjects: { ...app.state.subjects, [id]: { level } } });
    render();
  }
  function row(meta) {
    const on = !!chosen[meta.id];
    return h(
      'li',
      { class: `subject${on ? ' is-on' : ''}` },
      h(
        'button',
        { class: 'subject__main', type: 'button', 'aria-pressed': String(on), onclick: () => toggle(meta) },
        h('span', { class: 'subject__emoji', 'aria-hidden': 'true' }, meta.emoji),
        h('span', { class: 'subject__name' }, meta.name),
        meta.pack ? h('span', { class: 'tag' }, t('subjects.hasPack')) : null,
        h('span', { class: 'subject__check', 'aria-hidden': 'true' }, on ? '✓' : '+'),
      ),
      on && meta.levels?.length === 2
        ? segmented(
            [
              ['SL', 'SL'],
              ['HL', 'HL'],
            ],
            chosen[meta.id].level,
            (level) => setLevel(meta.id, level),
            t('subjects.level'),
          )
        : null,
    );
  }

  const customInput = h('input', { class: 'text-input', type: 'text', maxlength: '40', placeholder: t('subjects.customPlaceholder'), 'aria-label': t('subjects.customPlaceholder') });
  function addCustom(ev) {
    ev.preventDefault();
    const name = customInput.value.trim();
    if (!name) return customInput.focus();
    const subject = { id: uid('u'), name, emoji: '🌼', flower: app.state.customSubjects.length % FLOWER_COUNT };
    commit({
      ...app.state,
      customSubjects: [...app.state.customSubjects, subject],
      subjects: { ...app.state.subjects, [subject.id]: { level: 'HL' } },
    });
    render();
  }

  async function done() {
    await refreshContent();
    if (onboarding) return go('topics', { onboarding: true });
    go('topics');
  }

  return h(
    'main',
    { class: 'screen' },
    onboarding ? null : backBar(t('nav.topics'), done),
    h('h1', null, t('subjects.title')),
    h('p', { class: 'lede' }, t('subjects.lede')),
    app.catalog.groups.map((g) => {
      const list = app.catalog.subjects.filter((s) => s.group === g.id);
      return list.length ? h('section', null, h('h2', null, t(`group.${g.id}`)), h('ul', { class: 'subjects' }, list.map(row))) : null;
    }),
    h(
      'section',
      null,
      h('h2', null, t('subjects.customTitle')),
      h('p', { class: 'note' }, t('subjects.customNote')),
      app.state.customSubjects.length ? h('ul', { class: 'subjects' }, app.state.customSubjects.map(row)) : null,
      h('form', { class: 'row', onsubmit: addCustom }, customInput, h('button', { class: 'btn btn--quiet', type: 'submit' }, t('subjects.add'))),
    ),
    h(
      'div',
      { class: 'sticky-cta' },
      h('button', { class: 'btn btn--primary btn--big', type: 'button', disabled: count === 0, onclick: done }, count === 0 ? t('subjects.pickOne') : t('subjects.continue', { n: count })),
    ),
  );
}

// ---------- konular ----------

function topicsScreen() {
  const onboarding = !!app.params.onboarding;
  const { unlocked } = app.state;

  function setUnlocked(ids, on) {
    const next = { ...app.state.unlocked };
    for (const id of ids) {
      if (on) next[id] = true;
      else delete next[id];
    }
    commit({ ...app.state, unlocked: next });
    render();
  }
  function addDeck(subject) {
    const deck = { id: uid('d'), subjectId: subject.id, name: t('deck.defaultName'), cards: [] };
    commit({ ...app.state, decks: [...app.state.decks, deck] });
    reindex();
    go('deck', { deckId: deck.id, from: { screen: 'topics', params: app.params } });
  }

  function subjectBlock(subject) {
    const packTopics = subject.topics.filter((tp) => !tp.custom);
    const decks = subject.topics.filter((tp) => tp.custom);
    const allOn = packTopics.length > 0 && packTopics.every((tp) => unlocked[tp.id]);
    return h(
      'section',
      { class: 'topic-group' },
      h(
        'div',
        { class: 'topic-group__head' },
        h('h2', null, `${subject.emoji} ${subject.name}`, subject.levels?.length === 2 ? h('span', { class: 'tag tag--plain' }, subject.level) : null),
        packTopics.length
          ? h('button', { class: 'link', type: 'button', onclick: () => setUnlocked(packTopics.map((tp) => tp.id), !allOn) }, allOn ? t('topics.closeAll') : t('topics.openAll'))
          : null,
      ),
      !subject.hasPack ? h('p', { class: 'note' }, t('topics.noPack')) : null,
      h(
        'ul',
        { class: 'topics' },
        packTopics.map((tp) => {
          const g = growthOf(tp);
          const id = `sw-${tp.id}`;
          return h(
            'li',
            { class: 'topic-row' },
            h('label', { class: 'topic-row__label', for: id }, h('span', null, tp.name), h('small', null, t('topics.count', { seen: g.seen, total: g.total }))),
            h('input', { class: 'switch', type: 'checkbox', role: 'switch', id, checked: !!unlocked[tp.id], onchange: (ev) => setUnlocked([tp.id], ev.target.checked) }),
          );
        }),
        decks.map((tp) =>
          h(
            'li',
            { class: 'topic-row' },
            h('span', { class: 'topic-row__label' }, h('span', null, `✍️ ${tp.name}`), h('small', null, t('deck.count', { n: tp.items.length }))),
            h('button', { class: 'btn btn--quiet btn--small', type: 'button', onclick: () => go('deck', { deckId: tp.id, from: { screen: 'topics', params: app.params } }) }, t('deck.edit')),
          ),
        ),
      ),
      h('button', { class: 'link', type: 'button', onclick: () => addDeck(subject) }, t('deck.new')),
    );
  }

  const anyOpen = app.content.order.some((it) => isUnlocked(app.content.topics.get(it.topicId), unlocked));
  return h(
    'main',
    { class: 'screen' },
    h('h1', null, t('topics.title')),
    h('p', { class: 'lede' }, t('topics.lede')),
    app.content.subjects.map(subjectBlock),
    h('button', { class: 'btn btn--quiet', type: 'button', onclick: () => go('subjects', { onboarding }) }, t('topics.editSubjects')),
    onboarding
      ? h(
          'div',
          { class: 'sticky-cta' },
          h(
            'button',
            {
              class: 'btn btn--primary btn--big',
              type: 'button',
              onclick: () => {
                commit({ ...app.state, onboarded: true });
                go('home');
              },
            },
            anyOpen ? t('topics.finish') : t('topics.finishEmpty'),
          ),
        )
      : null,
  );
}

function deckScreen() {
  const deck = app.state.decks.find((d) => d.id === app.params.deckId);
  const from = app.params.from ?? { screen: 'topics', params: {} };
  if (!deck) return go('topics');

  function update(patch) {
    commit({ ...app.state, decks: app.state.decks.map((d) => (d.id === deck.id ? { ...d, ...patch } : d)) });
    reindex();
  }
  const nameInput = h('input', { class: 'text-input', type: 'text', maxlength: '40', value: deck.name, 'aria-label': t('deck.name'), onchange: () => update({ name: nameInput.value.trim() || deck.name }) });
  const front = h('textarea', { class: 'text-input', rows: '2', maxlength: '300', id: 'front' });
  const back = h('textarea', { class: 'text-input', rows: '3', maxlength: '600', id: 'back' });

  function add(ev) {
    ev.preventDefault();
    if (!front.value.trim() || !back.value.trim()) return (front.value.trim() ? back : front).focus();
    update({ cards: [...deck.cards, { id: uid('c'), front: front.value.trim(), back: back.value.trim() }] });
    render();
    document.getElementById('front')?.focus();
  }
  function remove(cardId) {
    const nextCards = { ...app.state.cards };
    delete nextCards[cardId];
    commit({ ...app.state, cards: nextCards });
    update({ cards: deck.cards.filter((c) => c.id !== cardId) });
    render();
  }
  function removeDeck() {
    const nextCards = { ...app.state.cards };
    for (const c of deck.cards) delete nextCards[c.id];
    commit({ ...app.state, cards: nextCards, decks: app.state.decks.filter((d) => d.id !== deck.id) });
    reindex();
    go(from.screen, from.params);
  }

  return h(
    'main',
    { class: 'screen' },
    backBar(t('nav.topics'), () => go(from.screen, from.params)),
    h('h1', null, t('deck.title')),
    h('label', { class: 'field' }, t('deck.name'), nameInput),
    h(
      'form',
      { class: 'stack', onsubmit: add },
      h('label', { class: 'field', for: 'front' }, t('deck.front'), front),
      h('label', { class: 'field', for: 'back' }, t('deck.back'), back),
      h('p', { class: 'note' }, t('deck.tip')),
      h('button', { class: 'btn btn--primary', type: 'submit' }, t('deck.add')),
    ),
    h('h2', null, t('deck.count', { n: deck.cards.length })),
    deck.cards.length === 0 ? h('p', { class: 'note' }, t('deck.empty')) : null,
    h(
      'ul',
      { class: 'cards-list' },
      deck.cards.map((c) =>
        h(
          'li',
          null,
          h('div', null, h('strong', null, c.front), h('p', null, c.back)),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('deck.remove'), onclick: () => remove(c.id) }, '✕'),
        ),
      ),
    ),
    confirmButton(t('deck.removeDeck'), t('common.sure'), removeDeck),
  );
}

// ---------- bahçe (ana ekran) ----------

function homeScreen() {
  const day = today();
  const items = active();
  const due = items.filter((it) => isDue(cards()[it.id], day)).length;
  const fresh = Math.min(store.newBudget(app.state, day), items.filter((it) => !cards()[it.id]?.seen).length);
  const seenAny = items.some((it) => cards()[it.id]?.seen);
  const playedToday = (app.state.days[day]?.answered ?? 0) > 0;
  const lvl = store.levelOf(app.state.xp);
  const dots = store.weekDots(app.state, day, weekdayMon0());
  const monday = day - weekdayMon0();

  navigator.setAppBadge?.(due).catch?.(() => {});

  let headline;
  let sub;
  let cta;
  if (items.length === 0) {
    headline = t('home.emptyTitle');
    sub = t('home.emptySub');
    cta = h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => go('topics') }, t('home.emptyCta'));
  } else if (due + fresh > 0) {
    headline = due > 0 ? t('home.dueTitle', { n: due }) : t('home.freshTitle', { n: fresh });
    sub = due > 0 && fresh > 0 ? t('home.dueSub', { n: fresh }) : t('home.noTimer');
    const size = Math.min(app.state.settings.sessionSize, due + fresh);
    cta = h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => startSession('tour') }, t('home.start', { n: size }));
  } else {
    headline = playedToday ? t('home.doneTitle') : t('home.restTitle');
    sub = t('home.doneSub');
    cta = seenAny ? h('button', { class: 'btn btn--quiet btn--big', type: 'button', onclick: () => startSession('tour') }, t('home.practice')) : null;
  }

  const beds = app.content.subjects
    .map((subject) => ({ subject, topics: subject.topics.filter((tp) => isUnlocked(tp, app.state.unlocked)) }))
    .filter((b) => b.topics.length);

  return h(
    'main',
    { class: 'screen screen--home' },
    h(
      'header',
      { class: 'home-head' },
      h('p', { class: 'hello' }, app.state.name ? t('home.hello', { name: app.state.name }) : t('home.helloAnon')),
      h(
        'div',
        { class: 'level', title: t('home.xp', { xp: app.state.xp }) },
        h('span', null, t('home.level', { n: lvl.level })),
        h('span', { class: 'meter', role: 'img', 'aria-label': t('home.xp', { xp: app.state.xp }) }, h('span', { style: `width:${Math.round((lvl.into / lvl.span) * 100)}%` })),
      ),
    ),
    h('section', { class: 'today' }, h('h1', null, headline), h('p', { class: 'lede' }, sub), cta),
    h(
      'section',
      { class: 'week', 'aria-label': t('home.week') },
      dots.map((on, i) =>
        h('span', { class: `week__day${on ? ' is-on' : ''}${monday + i === day ? ' is-today' : ''}` }, h('i', { 'aria-hidden': 'true' }), weekdayName(monday + i, 'narrow')),
      ),
      h('p', null, dots.some(Boolean) ? t('home.weekCount', { n: dots.filter(Boolean).length }) : t('home.weekNone')),
    ),
    beds.map(({ subject, topics }) =>
      h(
        'section',
        { class: 'garden' },
        h('h2', null, `${subject.emoji} ${subject.name}`),
        h(
          'div',
          { class: 'bed' },
          topics.map((tp) => {
            const g = growthOf(tp);
            return h(
              'button',
              { class: 'bed__plant', type: 'button', onclick: () => go('topic', { topicId: tp.id }), 'aria-label': `${tp.name}: ${t(`stage.${g.plant}`)}` },
              plant(g.plant, tp.flower),
              h('span', null, tp.name),
            );
          }),
        ),
      ),
    ),
    items.length
      ? h(
          'section',
          { class: 'extras' },
          h('button', { class: 'extra', type: 'button', onclick: () => go('rehearsalIntro') }, h('strong', null, t('home.rehearsal')), h('span', null, t('home.rehearsalSub'))),
          h('button', { class: 'extra', type: 'button', onclick: () => go('breathe') }, h('strong', null, t('home.breathe')), h('span', null, t('home.breatheSub'))),
        )
      : null,
  );
}

function topicScreen() {
  const topic = app.content.topics.get(app.params.topicId);
  if (!topic) return go('home');
  const g = growthOf(topic);
  const day = today();
  const due = topic.items.filter((it) => isDue(cards()[it.id], day)).length;
  return h(
    'main',
    { class: 'screen screen--topic' },
    backBar(t('nav.home'), () => go('home')),
    h('div', { class: 'bed bed--single' }, plant(g.plant, topic.flower, 'plant plant--big')),
    h('h1', null, topic.name),
    h('p', { class: 'lede' }, t(`stage.${g.plant}`), ' — ', t(`stageHint.${g.plant}`)),
    h(
      'dl',
      { class: 'facts' },
      h('div', null, h('dt', null, t('topic.seen')), h('dd', null, `${g.seen} / ${g.total}`)),
      h('div', null, h('dt', null, t('topic.longTerm')), h('dd', null, String(g.longTerm))),
      h('div', null, h('dt', null, t('topic.due')), h('dd', null, String(due))),
    ),
    h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => startSession('topic', { topicId: topic.id }) }, t('topic.study')),
    topic.custom
      ? h('button', { class: 'btn btn--quiet', type: 'button', onclick: () => go('deck', { deckId: topic.id, from: { screen: 'topic', params: app.params } }) }, t('deck.edit'))
      : null,
  );
}

// ---------- tur ----------

function snapshotPlants() {
  const snap = new Map();
  for (const tp of app.content.topics.values()) snap.set(tp.id, growthOf(tp).plant);
  return snap;
}

function startSession(mode, opts = {}) {
  const day = today();
  const size = app.state.settings.sessionSize;
  const all = active();
  let queue = [];
  if (mode === 'tour') queue = buildSession({ items: all, cards: cards(), today: day, size, newBudget: store.newBudget(app.state, day) });
  if (mode === 'topic') queue = buildSession({ items: app.content.topics.get(opts.topicId)?.items ?? [], cards: cards(), today: day, size, newBudget: size });
  if (mode === 'weak') queue = opts.ids.map((id) => app.content.items.get(id)).filter(Boolean).map((item) => ({ item, kind: 'practice' }));
  if (mode === 'rehearsal') queue = buildRehearsal({ items: all.filter((it) => REHEARSAL_TYPES.has(it.type)), cards: cards(), size: 10 });
  if (queue.length === 0) return go('home');

  app.session = {
    mode,
    silent: mode === 'rehearsal',
    queue,
    index: 0,
    total: queue.length,
    firstDone: 0,
    results: [],
    xp: 0,
    plantsBefore: snapshotPlants(),
    levelBefore: store.levelOf(app.state.xp).level,
  };
  go('session');
}

function finishSession() {
  const s = app.session;
  if (s.firstDone > 0) commit(store.endSession(app.state, today()));
  go(s.silent ? 'rehearsalDone' : 'summary');
}

function sessionScreen() {
  const s = app.session;
  if (!s) return go('home');
  const entry = s.queue[s.index];
  const { item } = entry;
  const topic = app.content.topics.get(item.topicId);
  const subject = app.content.subjects.find((x) => x.id === item.subjectId);
  const before = cards()[item.id];
  const day = today();
  const scheduled = !!before && before.seen > 0 && before.due <= day;
  const gapDays = scheduled ? day - before.last : 0;

  let tag = t('session.practice');
  if (entry.retry) tag = t('session.retry');
  else if (!before || before.seen === 0) tag = t('session.new');
  else if (scheduled) tag = gapDays >= 2 ? t('session.reviewAfter', { n: gapDays }) : t('session.review');
  if (s.silent) tag = t('session.rehearsal');

  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const pct = () => `${Math.round((Math.min(s.firstDone, s.total) / s.total) * 100)}%`;
  const bar = h('span', { style: `width:${pct()}` });

  function next() {
    s.index += 1;
    if (s.index >= s.queue.length) return finishSession();
    render();
    window.scrollTo(0, 0);
  }

  function onDone(result) {
    let gained = 0;
    if (!entry.retry) {
      const r = store.recordAnswer(app.state, item.id, result.outcome, entry.kind, day);
      commit(r.state);
      gained = r.gained;
      s.xp += gained;
      s.firstDone += 1;
      s.results.push({ item, outcome: result.outcome, answerText: result.answerText });
      bar.style.width = pct();
    }
    if (result.outcome === 'again' && !s.silent && (entry.tries ?? 0) < 2) {
      s.queue.splice(requeueIndex(s.index, s.queue.length), 0, { item, kind: 'practice', retry: true, tries: (entry.tries ?? 0) + 1 });
    }
    if (result.outcome !== 'again') navigator.vibrate?.(12);
    if (s.silent || result.selfGraded) return setTimeout(next, s.silent ? 350 : 0);

    const ok = result.outcome !== 'again';
    let title = t('fb.notYet');
    if (result.outcome === 'hinted') title = t('fb.hinted');
    else if (ok) title = scheduled && gapDays >= 3 ? t('fb.goodAfter', { n: gapDays }) : t('fb.good');

    const local = getLang() === 'tr' && app.state.settings.explainLocal ? item.explainTr : null;
    const nextBtn = h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: next }, s.index + 1 >= s.queue.length ? t('fb.finish') : t('fb.next'));
    feedback.className = `feedback is-shown ${ok ? 'is-right' : 'is-notyet'}`;
    feedback.replaceChildren(
      h('div', { class: 'feedback__head' }, h('strong', null, title), gained ? h('span', { class: 'xp' }, `+${gained}`) : null),
      !ok ? h('p', { class: 'feedback__soon' }, t('fb.comesBack')) : null,
      !ok || item.type === 'cloze' ? h('p', { class: 'feedback__answer' }, h('span', null, t('fb.answer')), h('b', null, result.answerText)) : null,
      item.explain ? h('p', { class: 'feedback__explain' }, item.explain) : null,
      local ? h('p', { class: 'feedback__local', lang: 'tr' }, local) : null,
      nextBtn,
    );
    nextBtn.focus({ preventScroll: true });
    nextBtn.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  return h(
    'main',
    { class: 'screen screen--session' },
    h(
      'header',
      { class: 'session-head' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('session.close'), onclick: finishSessionEarly }, '✕'),
      h('span', { class: 'meter meter--wide', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(s.total), 'aria-valuenow': String(s.firstDone) }, bar),
      h('span', { class: 'session-head__count' }, `${Math.min(s.firstDone + 1, s.total)}/${s.total}`),
    ),
    h('p', { class: 'crumb' }, h('span', { class: `tag${entry.retry ? ' tag--sky' : ''}` }, tag), ' ', subject ? `${subject.emoji} ` : '', topic?.name ?? ''),
    h('h1', { class: `question question--${item.type}` }, questionText(item)),
    renderGame(item, onDone, { silent: s.silent }),
    feedback,
  );
}

function finishSessionEarly() {
  const s = app.session;
  if (s.firstDone === 0) return go('home');
  finishSession();
}

function summaryScreen() {
  const s = app.session;
  if (!s) return go('home');
  const good = s.results.filter((r) => r.outcome !== 'again').length;
  const missed = s.results.length - good;
  const day = today();
  const tomorrow = forecast(cards(), day, 2)[1];
  const lvl = store.levelOf(app.state.xp).level;

  const grown = [];
  for (const tp of app.content.topics.values()) {
    const beforeStage = s.plantsBefore.get(tp.id) ?? 0;
    const now = growthOf(tp).plant;
    if (now > beforeStage) grown.push({ tp, now });
  }

  return h(
    'main',
    { class: 'screen screen--summary' },
    grown.length
      ? h('div', { class: 'bed bed--hero' }, grown.slice(0, 5).map(({ tp, now }) => h('figure', null, plant(now, tp.flower, 'plant plant--rise'), h('figcaption', null, tp.name))))
      : h('div', { class: 'bed bed--single' }, plant(4, 2, 'plant plant--big plant--rise')),
    h('h1', null, missed === 0 ? t('sum.titleAll') : t('sum.title')),
    h('p', { class: 'lede' }, t('sum.recalled', { good, n: s.results.length })),
    h(
      'ul',
      { class: 'sum-lines' },
      grown.length ? h('li', null, t('sum.grown', { n: grown.length })) : null,
      missed > 0 ? h('li', null, t('sum.missed', { n: missed })) : null,
      h('li', null, t('sum.xp', { n: s.xp })),
      lvl > s.levelBefore ? h('li', null, t('sum.level', { n: lvl })) : null,
      tomorrow > 0 ? h('li', null, t('sum.tomorrow', { n: tomorrow })) : null,
    ),
    h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => go('home') }, t('sum.home')),
    h('button', { class: 'btn btn--quiet btn--big', type: 'button', onclick: () => startSession(s.mode === 'weak' ? 'tour' : s.mode, s.mode === 'topic' ? { topicId: s.queue[0].item.topicId } : {}) }, t('sum.again')),
  );
}

// ---------- sınav provası ve nefes ----------

function rehearsalIntro() {
  const pool = active().filter((it) => REHEARSAL_TYPES.has(it.type) && cards()[it.id]?.seen > 0).length;
  const ready = pool >= 5;
  return h(
    'main',
    { class: 'screen' },
    backBar(t('nav.home'), () => go('home')),
    h('h1', null, t('reh.title')),
    h('p', { class: 'lede' }, t('reh.lede')),
    h('ul', { class: 'promises' }, ['reh.p1', 'reh.p2', 'reh.p3'].map((k) => h('li', null, t(k)))),
    ready ? null : h('p', { class: 'note' }, t('reh.notReady', { n: pool })),
    h('button', { class: 'btn btn--primary btn--big', type: 'button', disabled: !ready, onclick: () => startSession('rehearsal') }, t('reh.start')),
    h('button', { class: 'btn btn--quiet btn--big', type: 'button', onclick: () => go('breathe', { then: 'rehearsalIntro' }) }, t('reh.breatheFirst')),
  );
}

function rehearsalDone() {
  const s = app.session;
  if (!s) return go('home');
  const good = s.results.filter((r) => r.outcome !== 'again').length;
  return h(
    'main',
    { class: 'screen' },
    h('h1', null, t('reh.doneTitle')),
    h('p', { class: 'lede' }, t('sum.recalled', { good, n: s.results.length })),
    h('p', { class: 'note' }, t('reh.doneNote')),
    h(
      'ol',
      { class: 'review-list' },
      s.results.map((r) =>
        h(
          'li',
          { class: r.outcome === 'again' ? 'is-notyet' : 'is-right' },
          h('p', { class: 'review-list__q' }, r.item.q),
          h('p', { class: 'feedback__answer' }, h('span', null, r.outcome === 'again' ? t('fb.notYet') : t('fb.good')), h('b', null, r.answerText)),
          r.outcome === 'again' && r.item.explain ? h('p', { class: 'feedback__explain' }, r.item.explain) : null,
        ),
      ),
    ),
    h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => go('home') }, t('sum.home')),
  );
}

function breatheScreen() {
  const CYCLES = 5;
  const label = h('p', { class: 'breathe__label', 'aria-live': 'polite' }, t('br.in'));
  const orb = h('div', { class: 'breathe__orb' });
  const counter = h('p', { class: 'note' }, `1 / ${CYCLES}`);
  const then = app.params.then ?? 'home';
  let cycle = 0;
  let timer;

  function phase(inhale) {
    orb.classList.toggle('is-in', inhale);
    label.textContent = inhale ? t('br.in') : t('br.out');
    timer = setTimeout(
      () => {
        if (!inhale) {
          cycle += 1;
          if (cycle >= CYCLES) {
            label.textContent = t('br.done');
            orb.classList.remove('is-in');
            return;
          }
          counter.textContent = `${cycle + 1} / ${CYCLES}`;
        }
        phase(!inhale);
      },
      inhale ? 4000 : 6000,
    );
  }
  timer = setTimeout(() => phase(true), 50);
  app.cleanup = () => clearTimeout(timer);

  return h(
    'main',
    { class: 'screen screen--breathe' },
    backBar(t('common.back'), () => go(then)),
    h('h1', null, t('br.title')),
    h('p', { class: 'lede' }, t('br.lede')),
    h('div', { class: 'breathe' }, orb, label),
    counter,
    h('button', { class: 'btn btn--primary btn--big', type: 'button', onclick: () => go(then) }, t('br.finish')),
  );
}

// ---------- ilerleme ----------

function progressScreen() {
  const day = today();
  const all = Object.entries(cards()).filter(([id, c]) => c.seen > 0 && app.content.items.has(id));
  const longTerm = all.filter(([, c]) => isLongTerm(c)).length;
  const tot = store.totals(app.state);
  const longPct = tot.long > 0 ? `${Math.round((tot.longOk / tot.long) * 100)}%` : '—';
  const fc = forecast(Object.fromEntries(all), day, 7);
  const fcMax = Math.max(1, ...fc);

  const weak = all
    .filter(([, c]) => c.lapses > 0 && c.stage < LONG_TERM_STAGE)
    .sort((a, b) => b[1].lapses - a[1].lapses || a[1].stage - b[1].stage)
    .slice(0, 6)
    .map(([id]) => app.content.items.get(id));

  const heat = Array.from({ length: 28 }, (_, i) => {
    const d = day - weekdayMon0() - 21 + i;
    const n = app.state.days[d]?.answered ?? 0;
    return { d, level: d > day ? -1 : n === 0 ? 0 : n < 8 ? 1 : n < 20 ? 2 : 3 };
  });

  const subjectsWithWork = app.content.subjects
    .map((s) => ({ s, topics: s.topics.filter((tp) => isUnlocked(tp, app.state.unlocked)) }))
    .filter((x) => x.topics.length);

  return h(
    'main',
    { class: 'screen' },
    h('h1', null, t('prog.title')),
    all.length === 0 ? h('p', { class: 'lede' }, t('prog.empty')) : null,
    h(
      'dl',
      { class: 'facts facts--big' },
      h('div', null, h('dt', null, t('prog.started')), h('dd', null, String(all.length))),
      h('div', null, h('dt', null, t('prog.longTerm')), h('dd', null, String(longTerm))),
      h('div', null, h('dt', null, t('prog.weekRecall')), h('dd', null, longPct)),
    ),
    h('p', { class: 'note' }, tot.long > 0 ? t('prog.weekRecallNote', { ok: tot.longOk, n: tot.long }) : t('prog.weekRecallWait')),

    h('h2', null, t('prog.forecast')),
    h(
      'div',
      { class: 'bars', role: 'img', 'aria-label': fc.map((n, i) => `${weekdayName(day + i)}: ${n}`).join(', ') },
      fc.map((n, i) => h('div', { class: 'bars__col' }, h('b', null, n || ''), h('i', { style: `height:${Math.round((n / fcMax) * 100)}%` }), h('span', null, i === 0 ? t('prog.today') : weekdayName(day + i)))),
    ),

    h('h2', null, t('prog.activity')),
    h('div', { class: 'heat', role: 'img', 'aria-label': t('prog.activityAria', { n: heat.filter((x) => x.level > 0).length }) }, heat.map((x) => h('i', { class: `heat__cell heat__cell--${x.level}${x.d === day ? ' is-today' : ''}` }))),

    weak.length
      ? [
          h('h2', null, t('prog.weak')),
          h('p', { class: 'note' }, t('prog.weakNote')),
          h('ul', { class: 'weak-list' }, weak.map((it) => h('li', null, it.q.replace('___', '＿＿＿')))),
          h('button', { class: 'btn btn--sky', type: 'button', onclick: () => startSession('weak', { ids: weak.map((it) => it.id) }) }, t('prog.weakStudy')),
        ]
      : null,

    subjectsWithWork.map(({ s, topics }) =>
      h(
        'section',
        null,
        h('h2', null, `${s.emoji} ${s.name}`),
        h(
          'ul',
          { class: 'mastery' },
          topics.map((tp) => {
            const g = growthOf(tp);
            return h(
              'li',
              null,
              h('span', { class: 'mastery__name' }, tp.name),
              h('span', { class: 'meter', role: 'img', 'aria-label': `${g.mastery}%` }, h('span', { style: `width:${g.mastery}%` })),
              h('small', null, t('prog.topicLine', { long: g.longTerm, total: g.total })),
            );
          }),
        ),
      ),
    ),
  );
}

// ---------- ayarlar ----------

function settingsScreen() {
  const st = app.state.settings;
  const set = (patch) => {
    commit({ ...app.state, settings: { ...app.state.settings, ...patch } });
    render();
  };
  const nameInput = h('input', { class: 'text-input', type: 'text', maxlength: '24', id: 'set-name', value: app.state.name, onchange: () => commit({ ...app.state, name: nameInput.value.trim() }) });
  const timeInput = h('input', { class: 'text-input', type: 'time', id: 'rem-time', value: st.reminderTime, onchange: () => set({ reminderTime: timeInput.value || '19:00' }) });
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: importFile });
  const importMsg = h('p', { class: 'note', 'aria-live': 'polite' });

  async function importFile() {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      commit(store.importState(await file.text()));
      setLang(app.state.lang);
      await refreshContent();
      go('home');
    } catch {
      importMsg.textContent = t('set.importBad');
    }
  }

  return h(
    'main',
    { class: 'screen' },
    h('h1', null, t('set.title')),

    h('label', { class: 'field', for: 'set-name' }, t('welcome.name'), nameInput),
    h('div', { class: 'field' }, t('settings.language'), segmented([['tr', 'Türkçe'], ['en', 'English']], getLang(), (lang) => { commit({ ...app.state, lang }); setLang(lang); render(); }, t('settings.language'))),

    h('h2', null, t('set.tours')),
    h('div', { class: 'field' }, t('set.size'), segmented([[5, '5'], [8, '8'], [12, '12']], st.sessionSize, (v) => set({ sessionSize: v }), t('set.size'))),
    h('div', { class: 'field' }, t('set.newPerDay'), segmented([[6, '6'], [12, '12'], [20, '20']], st.newPerDay, (v) => set({ newPerDay: v }), t('set.newPerDay'))),
    h('p', { class: 'note' }, t('set.newNote')),
    getLang() === 'tr'
      ? h('label', { class: 'topic-row' }, h('span', { class: 'topic-row__label' }, h('span', null, t('set.explainLocal'))), h('input', { class: 'switch', type: 'checkbox', role: 'switch', checked: st.explainLocal, onchange: (ev) => set({ explainLocal: ev.target.checked }) }))
      : null,

    h('h2', null, t('set.reminder')),
    h('p', { class: 'note' }, t('set.reminderNote')),
    h('label', { class: 'field', for: 'rem-time' }, t('set.reminderTime'), timeInput),
    h('button', { class: 'btn btn--quiet', type: 'button', onclick: () => download('memory-garden.ics', buildICS({ time: st.reminderTime, url: location.origin + location.pathname }), 'text/calendar') }, t('set.reminderAdd')),

    h('h2', null, t('set.backup')),
    h('p', { class: 'note' }, t('set.backupNote')),
    h(
      'div',
      { class: 'row' },
      h('button', { class: 'btn btn--quiet', type: 'button', onclick: () => download(`memory-garden-${new Date().toISOString().slice(0, 10)}.json`, store.exportState(app.state), 'application/json') }, t('set.export')),
      h('button', { class: 'btn btn--quiet', type: 'button', onclick: () => fileInput.click() }, t('set.import')),
      fileInput,
    ),
    importMsg,

    h('h2', null, t('set.about')),
    h('p', { class: 'note' }, t('set.aboutText')),
    h('p', { class: 'note' }, t('set.disclaimer')),
    h('p', { class: 'note' }, t('set.contentNote')),
    confirmButton(t('set.reset'), t('common.sure'), () => {
      commit(store.defaultState());
      setLang(null);
      app.packs = new Map();
      reindex();
      go('welcome');
    }),
  );
}

// ---------- çerçeve ----------

const SCREENS = {
  welcome,
  subjects: subjectsScreen,
  topics: topicsScreen,
  deck: deckScreen,
  home: homeScreen,
  topic: topicScreen,
  session: sessionScreen,
  summary: summaryScreen,
  rehearsalIntro,
  rehearsalDone,
  breathe: breatheScreen,
  progress: progressScreen,
  settings: settingsScreen,
};

function tabbar() {
  return h(
    'nav',
    { class: 'tabbar', 'aria-label': t('nav.label') },
    TABS.map((tab) =>
      h('button', { type: 'button', class: app.screen === tab ? 'is-on' : '', 'aria-current': app.screen === tab ? 'page' : null, onclick: () => go(tab) }, svg(ICONS[tab], 'tabbar__icon'), t(`nav.${tab}`)),
    ),
  );
}

function render() {
  document.documentElement.lang = getLang();
  document.title = t('app.name');
  const screen = SCREENS[app.screen]?.();
  if (!screen) return; // ekran başka bir ekrana yönlendirdi
  const showTabs = TABS.includes(app.screen) && app.state.onboarded && !app.params.onboarding;
  root.replaceChildren(screen, showTabs ? tabbar() : '');
  root.classList.toggle('has-tabs', showTabs);
}

async function boot() {
  setLang(app.state.lang);
  try {
    app.catalog = await loadCatalog();
    await refreshContent();
  } catch {
    root.replaceChildren(h('main', { class: 'screen' }, h('h1', null, t('app.name')), h('p', { class: 'lede' }, t('boot.failed'))));
    return;
  }
  go(app.state.onboarded ? 'home' : 'welcome');

  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('sw'))) {
    // İlk ziyarette paketler, service worker devreye girmeden önce indirilir ve önbelleğe düşmez.
    // Worker sayfayı devraldığında bir kez daha istenirler; böylece uygulama ilk kurulumdan sonra da çevrimdışı açılır.
    const warm = () => loadPacks(app.catalog, Object.keys(app.state.subjects));
    navigator.serviceWorker
      .register('sw.js')
      .then(() => {
        if (navigator.serviceWorker.controller) return warm();
        navigator.serviceWorker.addEventListener('controllerchange', warm, { once: true });
      })
      .catch(() => {});
  }
}

boot();
