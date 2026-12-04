// Soru türlerinin mini oyunları. Her biri bir DOM öğesi döndürür ve cevap verilince onDone'u bir kez çağırır.
//
// onDone({ outcome: 'good' | 'hinted' | 'again', answerText })
// opts.silent: sınav provasında doğru/yanlış işaretlenmez; sonuç tur sonunda gösterilir.

import { clozeHint, clozeMatches } from './check.js';
import { h, shuffled } from './dom.js';
import { t } from './i18n.js';

function mcq(item, onDone, opts) {
  const choices = shuffled(item.choices.map((text, i) => ({ text, right: i === item.answer })));
  const buttons = choices.map((c) =>
    h('button', { class: 'choice', type: 'button', onclick: () => pick(c) }, c.text),
  );
  function pick(chosen) {
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (opts.silent) {
        if (choices[i] === chosen) b.classList.add('is-picked');
      } else {
        if (choices[i].right) b.classList.add('is-right');
        else if (choices[i] === chosen) b.classList.add('is-notyet');
      }
    });
    onDone({ outcome: chosen.right ? 'good' : 'again', answerText: item.choices[item.answer] });
  }
  return h('div', { class: 'choices' }, buttons);
}

function tf(item, onDone, opts) {
  const mk = (value, label) => {
    const b = h('button', { class: 'choice choice--tf', type: 'button', onclick: () => pick(value, b) }, label);
    b.dataset.value = String(value);
    return b;
  };
  const buttons = [mk(true, t('q.true')), mk(false, t('q.false'))];
  function pick(value, button) {
    for (const b of buttons) {
      b.disabled = true;
      const isAnswer = b.dataset.value === String(item.answer);
      if (opts.silent) {
        if (b === button) b.classList.add('is-picked');
      } else if (isAnswer) b.classList.add('is-right');
      else if (b === button) b.classList.add('is-notyet');
    }
    onDone({ outcome: value === item.answer ? 'good' : 'again', answerText: item.answer ? t('q.true') : t('q.false') });
  }
  return h('div', { class: 'choices choices--row' }, buttons);
}

function cloze(item, onDone, opts) {
  let hinted = false;
  const input = h('input', {
    class: 'answer-input',
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'none',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    'aria-label': t('q.typeAnswer'),
    placeholder: t('q.typeAnswer'),
  });
  const hintLine = h('p', { class: 'hint-line', hidden: true });
  const hintBtn = h('button', { class: 'btn btn--quiet', type: 'button', onclick: showHint }, t('q.hint'));
  const checkBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, t('q.check'));

  function showHint() {
    hinted = true;
    hintLine.textContent = clozeHint(item.answers[0]);
    hintLine.hidden = false;
    hintBtn.disabled = true;
    input.focus();
  }
  function submit(ev) {
    ev.preventDefault();
    if (!input.value.trim()) return input.focus();
    const ok = clozeMatches(input.value, item.answers);
    input.readOnly = true;
    hintBtn.disabled = true;
    checkBtn.disabled = true;
    if (!opts.silent) input.classList.add(ok ? 'is-right' : 'is-notyet');
    onDone({ outcome: ok ? (hinted ? 'hinted' : 'good') : 'again', answerText: item.answers[0] });
  }
  const actions = h('div', { class: 'row' }, opts.silent ? null : hintBtn, checkBtn);
  const form = h('form', { class: 'cloze', onsubmit: submit }, input, hintLine, actions);
  queueMicrotask(() => input.focus({ preventScroll: true }));
  return form;
}

function match(item, onDone) {
  const left = shuffled(item.pairs.map(([l], i) => ({ text: l, key: i })));
  let right = shuffled(item.pairs.map(([, r], i) => ({ text: r, key: i })));
  // Karşılıklı duran çiftler cevabı bedavaya verir: en fazla bir çift aynı hizada kalana dek yeniden karıştır.
  for (let tries = 0; tries < 12 && right.filter((e, i) => e.key === left[i].key).length > 1; tries++) right = shuffled(right);
  let selected = null; // { side, entry, button }
  let mistakes = 0;
  let solved = 0;

  const mkButton = (side, entry) => {
    const b = h('button', { class: 'tile', type: 'button', onclick: () => tap(side, entry, b) }, entry.text);
    return b;
  };
  function tap(side, entry, button) {
    if (!selected || selected.side === side) {
      selected?.button.classList.remove('is-selected');
      selected = { side, entry, button };
      button.classList.add('is-selected');
      return;
    }
    const other = selected;
    selected = null;
    other.button.classList.remove('is-selected');
    if (other.entry.key === entry.key) {
      for (const b of [other.button, button]) {
        b.classList.add('is-right');
        b.disabled = true;
      }
      solved += 1;
      if (solved === item.pairs.length) {
        onDone({
          outcome: mistakes <= 1 ? 'good' : 'again',
          answerText: item.pairs.map(([l, r]) => `${l} → ${r}`).join('\n'),
        });
      }
    } else {
      mistakes += 1;
      for (const b of [other.button, button]) {
        b.classList.remove('nudge');
        void b.offsetWidth; // animasyonu yeniden başlat
        b.classList.add('nudge');
      }
    }
  }
  return h(
    'div',
    { class: 'match' },
    h('div', { class: 'match__col' }, left.map((e) => mkButton('L', e))),
    h('div', { class: 'match__col' }, right.map((e) => mkButton('R', e))),
  );
}

function order(item, onDone, opts) {
  let pool = shuffled(item.items.map((text, i) => ({ text, key: i })));
  if (pool.every((e, i) => e.key === i)) pool.reverse(); // karışım doğru sırayı vermesin
  const placed = [];
  const root = h('div', { class: 'order' });
  let locked = false;

  function render() {
    const slots = h(
      'ol',
      { class: 'order__placed' },
      placed.map((e, i) =>
        h(
          'li',
          null,
          h('button', { class: 'tile tile--placed', type: 'button', disabled: locked, onclick: () => move(placed, pool, i) }, e.text),
        ),
      ),
      placed.length === 0 ? h('li', { class: 'order__empty' }, t('q.orderEmpty')) : null,
    );
    const chips = h(
      'div',
      { class: 'order__pool' },
      pool.map((e, i) => h('button', { class: 'tile', type: 'button', disabled: locked, onclick: () => move(pool, placed, i) }, e.text)),
    );
    const check = h(
      'button',
      { class: 'btn btn--primary', type: 'button', disabled: locked || pool.length > 0, onclick: submit },
      t('q.check'),
    );
    root.replaceChildren(slots, chips, check);
  }
  function move(from, to, index) {
    to.push(from.splice(index, 1)[0]);
    render();
  }
  function submit() {
    locked = true;
    const ok = placed.every((e, i) => e.key === i);
    render();
    if (!opts.silent) root.classList.add(ok ? 'is-right' : 'is-notyet');
    onDone({ outcome: ok ? 'good' : 'again', answerText: item.items.map((s, i) => `${i + 1}. ${s}`).join('\n') });
  }
  render();
  return root;
}

function flash(item, onDone) {
  const root = h('div', { class: 'flash' });
  const reveal = h('button', { class: 'btn btn--primary', type: 'button', onclick: show }, t('q.reveal'));
  function show() {
    const grade = (outcome) => () => {
      for (const b of root.querySelectorAll('button')) b.disabled = true;
      onDone({ outcome, answerText: item.a, selfGraded: true });
    };
    root.replaceChildren(
      h('p', { class: 'flash__back' }, item.a),
      h('p', { class: 'flash__ask' }, t('q.selfAsk')),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'btn btn--sky', type: 'button', onclick: grade('again') }, t('q.notYet')),
        h('button', { class: 'btn btn--primary', type: 'button', onclick: grade('good') }, t('q.gotIt')),
      ),
    );
  }
  root.append(reveal);
  return root;
}

const GAMES = { mcq, tf, cloze, match, order, flash };

/** Sınav provasına uygun türler: sonucu anında belli etmeyenler. */
export const REHEARSAL_TYPES = new Set(['mcq', 'tf', 'cloze']);

export function renderGame(item, onDone, opts = {}) {
  let done = false;
  const once = (result) => {
    if (done) return;
    done = true;
    onDone(result);
  };
  return (GAMES[item.type] ?? flash)(item, once, opts);
}

/** Boşluk doldurma sorusunda ___ yerine görünür bir boşluk kutusu koyar. */
export function questionText(item) {
  if (item.type !== 'cloze') return [item.q];
  const [before, after] = item.q.split('___');
  return [before, h('span', { class: 'blank', 'aria-label': t('q.blank') }), after];
}
