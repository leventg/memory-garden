// Bitki çizici: konu ilerledikçe tohumdan çiçeğe büyüyen SVG.
// Her dersin çiçeği farklıdır (katalogdaki `flower` indeksi); bahçede dersler renkten ayırt edilir.

const FLOWERS = [
  { petal: '#E5528B', heart: '#FFC94A', petals: 6, rx: 4.6, ry: 7.5 }, // pembe papatya
  { petal: '#4F74D9', heart: '#FBFDF9', petals: 5, rx: 5.2, ry: 8 }, // mavi yıldız
  { petal: '#FFC94A', heart: '#7A4B24', petals: 11, rx: 2.6, ry: 8 }, // ayçiçeği
  { petal: '#F0764A', heart: '#16332A', petals: 4, rx: 5.5, ry: 8.5 }, // mercan haç
  { petal: '#9B6BD3', heart: '#FFC94A', petals: 8, rx: 3.2, ry: 7.5 }, // leylak
  { petal: '#2FA8A0', heart: '#FBFDF9', petals: 7, rx: 3.6, ry: 7.8 }, // turkuaz
  { petal: '#D9434F', heart: '#FFC94A', petals: 5, rx: 6, ry: 7 }, // gelincik
  { petal: '#F4A8C4', heart: '#E5528B', petals: 9, rx: 3, ry: 8 }, // açık pembe kasımpatı
];

const STEM = '#2B8A57';
const LEAF = '#3FA36B';
const LEAF_DARK = '#2B8A57';

const leaf = (y, side, size, fill) =>
  `<path d="M0 0C${4 * size} ${-7 * size} ${13 * size} ${-7 * size} ${16 * size} ${-1 * size}C${12 * size} ${4 * size} ${4 * size} ${4 * size} 0 0Z" fill="${fill}" transform="translate(32 ${y}) scale(${side} 1) rotate(-24)"/>`;

function flower(cx, cy, k, scale) {
  let out = '';
  for (let i = 0; i < k.petals; i++) {
    const angle = (360 / k.petals) * i;
    out += `<ellipse cx="${cx}" cy="${cy - k.ry * scale}" rx="${k.rx * scale}" ry="${k.ry * scale}" fill="${k.petal}" transform="rotate(${angle} ${cx} ${cy})"/>`;
  }
  return `${out}<circle cx="${cx}" cy="${cy}" r="${4.2 * scale}" fill="${k.heart}"/>`;
}

/**
 * @param {number} stage 0 tohum, 1 filiz, 2 fide, 3 tomurcuk, 4 çiçek, 5 çiçek açmış
 * @param {number} flowerIndex  katalogdaki `flower` değeri
 */
export function plantSVG(stage, flowerIndex = 0) {
  const k = FLOWERS[Math.abs(flowerIndex) % FLOWERS.length];
  const height = [0, 13, 25, 34, 42, 46][stage];
  const top = 72 - height;
  let body = '<ellipse cx="32" cy="73" rx="19" ry="4.5" fill="#8A6B4E" opacity=".28"/>';

  if (stage === 0) {
    body += '<ellipse cx="32" cy="70" rx="5.5" ry="3.8" fill="#B08A5B"/><path d="M29 69q3-2 6 0" stroke="#FBFDF9" stroke-width="1" fill="none" opacity=".6"/>';
  } else {
    body += `<path d="M32 72Q${stage % 2 ? 29.5 : 34.5} ${72 - height / 2} 32 ${top}" stroke="${STEM}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    if (stage === 1) {
      body += leaf(top + 1, 1, 0.62, LEAF) + leaf(top + 1, -1, 0.62, LEAF);
    } else {
      body += leaf(66, 1, 0.8, LEAF_DARK) + leaf(62, -1, 0.74, LEAF);
      if (stage >= 3) body += leaf(55, 1, 0.66, LEAF) + leaf(50, -1, 0.58, LEAF_DARK);
      if (stage === 2) body += leaf(top + 1, 1, 0.5, LEAF) + leaf(top + 1, -1, 0.5, LEAF);
    }
    if (stage === 3) {
      body += `<ellipse cx="32" cy="${top - 4}" rx="4.4" ry="6.4" fill="${k.petal}"/><path d="M27.5 ${top - 1}q4.5 5 9 0q-1.5 5-4.5 5t-4.5-5z" fill="${LEAF_DARK}"/>`;
    }
    if (stage === 4) body += flower(32, top - 3, k, 1);
    if (stage === 5) {
      body += `<path d="M32 52Q22 48 17 40M32 56Q43 52 47 45" stroke="${STEM}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      body += flower(17, 38, k, 0.62) + flower(47, 43, k, 0.56) + flower(32, top - 4, k, 1.12);
    }
  }
  return `<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

export const FLOWER_COUNT = FLOWERS.length;
