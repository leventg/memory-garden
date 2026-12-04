// Küçük DOM yardımcıları. Kullanıcı metni her zaman metin düğümü olarak eklenir (innerHTML yok).

const PROPS = new Set(['value', 'checked', 'disabled', 'selected', 'hidden']);

/** h('button', {class: 'btn', onclick: fn}, 'Metin') */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : String(kid));
  }
  return el;
}

/** Yalnızca kendi ürettiğimiz SVG dizgileri için. */
export function svg(markup, cls) {
  const wrap = document.createElement('span');
  wrap.className = cls ?? '';
  wrap.innerHTML = markup;
  return wrap;
}

export function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
