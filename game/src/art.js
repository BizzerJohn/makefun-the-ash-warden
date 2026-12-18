// The Ash Warden — card art. Every emblem is drawn from inline SVG paths in
// a shared engraved style: a suit-coloured halo, layered arcs and one bold
// motif silhouette, so cards stay legible at thumbnail size with no images.

const MOTIFS = {
  imp: '<path d="M50 18 L62 38 L78 30 L68 52 Q84 66 70 84 L58 70 L50 88 L42 70 L30 84 Q16 66 32 52 L22 30 L38 38 Z"/><circle cx="42" cy="56" r="3.4" class="eye"/><circle cx="58" cy="56" r="3.4" class="eye"/>',
  hound: '<path d="M18 72 Q14 44 38 36 L30 18 L48 30 Q66 24 80 38 L88 30 L86 50 Q92 70 76 78 L64 66 L52 82 L42 66 L28 80 Z"/><circle cx="62" cy="46" r="3.4" class="eye"/>',
  bow: '<path d="M30 12 Q66 50 30 88 Q52 50 30 12 Z"/><path d="M30 12 L30 88" class="line"/><path d="M24 50 L84 50 M84 50 L70 40 M84 50 L70 60" class="line"/>',
  brute: '<path d="M28 88 L34 44 L22 30 L44 34 L50 16 L58 34 L80 28 L68 46 L74 88 L58 88 L52 64 L44 88 Z"/><circle cx="44" cy="48" r="3.2" class="eye"/><circle cx="58" cy="48" r="3.2" class="eye"/>',
  phoenix: '<path d="M50 88 Q34 62 18 58 Q34 50 30 30 Q44 44 50 26 Q56 44 70 30 Q66 50 82 58 Q66 62 50 88 Z"/><circle cx="50" cy="52" r="4" class="eye"/>',
  dragon: '<path d="M14 66 Q30 30 52 34 L44 16 L62 28 Q82 30 88 48 L72 50 Q84 66 70 80 L58 64 L44 84 L38 62 Q22 78 14 66 Z"/><circle cx="66" cy="42" r="3.4" class="eye"/>',
  sprite: '<path d="M50 14 Q72 44 72 62 Q72 84 50 84 Q28 84 28 62 Q28 44 50 14 Z"/><circle cx="42" cy="60" r="3.2" class="eye"/><circle cx="58" cy="60" r="3.2" class="eye"/><path d="M42 72 Q50 78 58 72" class="line"/>',
  shell: '<path d="M50 88 Q14 76 18 42 Q22 14 50 12 Q78 14 82 42 Q86 76 50 88 Z"/><path d="M50 88 Q34 62 37 38 Q40 20 50 18 Q61 20 63 40 Q64 64 50 88 M26 58 Q50 48 74 58" class="line"/><circle cx="50" cy="36" r="4" class="eye"/>',
  revenant: '<path d="M50 12 L62 34 L84 28 L68 46 L82 66 L60 60 L56 88 L44 88 L40 60 L18 66 L32 46 L16 28 L38 34 Z"/><circle cx="43" cy="48" r="3.2" class="eye"/><circle cx="57" cy="48" r="3.2" class="eye"/>',
  knight: '<path d="M32 88 L32 40 Q32 16 50 12 Q68 16 68 40 L68 88 L56 88 L56 58 L44 58 L44 88 Z"/><path d="M38 36 L62 36" class="line"/><path d="M50 12 L50 4" class="line"/>',
  whale: '<path d="M12 56 Q34 30 62 34 Q84 38 88 52 L78 58 Q84 72 66 78 Q34 86 16 70 Q8 62 12 56 Z"/><circle cx="34" cy="54" r="3.4" class="eye"/><path d="M46 30 Q44 18 36 14 M54 30 Q54 16 62 12" class="line"/>',
  mother: '<path d="M50 8 Q80 30 78 54 Q76 72 64 80 L70 94 L54 84 L50 96 L46 84 L30 94 L36 80 Q24 72 22 54 Q20 30 50 8 Z"/><path d="M30 44 Q50 34 70 44 M34 62 Q50 54 66 62" class="line"/><circle cx="42" cy="50" r="3.4" class="eye"/><circle cx="58" cy="50" r="3.4" class="eye"/>',
  sprout: '<path d="M50 88 Q50 56 50 44 M50 58 Q28 58 20 34 Q44 34 50 52 M50 48 Q72 48 80 24 Q56 24 50 42" class="line thick"/><path d="M34 88 Q50 80 66 88 L62 96 L38 96 Z"/>',
  wolf: '<path d="M22 30 L38 40 Q50 32 62 40 L78 28 L74 52 Q84 70 64 84 L50 70 L36 84 Q16 70 26 52 Z"/><circle cx="41" cy="54" r="3.2" class="eye"/><circle cx="59" cy="54" r="3.2" class="eye"/>',
  warden: '<path d="M50 8 L64 34 L86 30 L70 48 L84 70 L62 62 L58 92 L42 92 L38 62 L16 70 L30 48 L14 30 L36 34 Z"/><circle cx="50" cy="52" r="5" class="eye"/>',
  spider: '<circle cx="50" cy="56" r="17"/><circle cx="50" cy="34" r="9"/><path d="M36 46 L14 30 M34 58 L10 56 M36 70 L16 86 M64 46 L86 30 M66 58 L90 56 M64 70 L84 86" class="line thick"/><circle cx="46" cy="32" r="2.4" class="eye"/><circle cx="54" cy="32" r="2.4" class="eye"/>',
  treant: '<path d="M44 92 L46 58 Q30 52 24 34 L40 42 Q38 22 50 10 Q62 22 60 42 L76 34 Q70 52 54 58 L56 92 Z"/><circle cx="44" cy="50" r="3" class="eye"/><circle cx="56" cy="50" r="3" class="eye"/>',
  avatar: '<path d="M50 6 L60 30 L86 22 L68 42 L88 58 L62 58 L68 88 L50 70 L32 88 L38 58 L12 58 L32 42 L14 22 L40 30 Z"/><circle cx="50" cy="48" r="5.5" class="eye"/>',
  bolt: '<path d="M56 6 L24 54 L44 54 L38 94 L78 42 L56 42 Z"/>',
  wind: '<path d="M14 36 Q52 22 74 34 Q88 42 78 54 Q68 64 58 54 M12 58 Q44 48 70 56 Q86 62 76 74 Q66 82 58 74 M18 78 Q40 72 56 78" class="line thick"/>',
  wildfire: '<path d="M50 94 Q22 78 28 52 Q30 38 42 30 Q40 46 48 52 Q48 32 62 18 Q64 36 74 46 Q84 64 72 82 Q62 94 50 94 Z"/>',
  lizard: '<path d="M14 74 Q30 50 52 46 L44 28 L60 40 Q80 40 88 56 L72 58 Q80 76 62 84 L52 68 L36 84 Q18 86 14 74 Z"/><path d="M84 56 L94 50 M84 60 L94 64" class="line"/><circle cx="64" cy="50" r="3.2" class="eye"/>',
  finch: '<path d="M50 90 Q38 64 16 52 Q36 48 34 26 Q46 42 52 22 Q58 42 72 28 Q68 50 86 56 Q64 64 50 90 Z"/><path d="M52 22 L66 14 L58 30 Z"/><circle cx="52" cy="50" r="3.6" class="eye"/>',
  sentinel: '<path d="M30 90 L30 44 Q30 18 50 12 Q70 18 70 44 L70 90 L57 90 L57 60 L43 60 L43 90 Z"/><path d="M36 38 L64 38 M50 12 L50 4" class="line"/><circle cx="50" cy="50" r="4" class="eye"/>',
  colossus: '<path d="M24 92 L30 46 L16 30 L40 36 L50 12 L60 36 L84 28 L70 48 L76 92 L58 92 L50 66 L42 92 Z"/><circle cx="43" cy="52" r="3.4" class="eye"/><circle cx="57" cy="52" r="3.4" class="eye"/><path d="M38 72 Q50 66 62 72" class="line"/>',
  crab: '<ellipse cx="50" cy="62" rx="26" ry="18"/><circle cx="22" cy="40" r="13"/><circle cx="78" cy="40" r="13"/><path d="M28 76 L14 90 M38 80 L30 94 M72 76 L86 90 M62 80 L70 94" class="line thick"/><circle cx="42" cy="56" r="3.2" class="eye"/><circle cx="58" cy="56" r="3.2" class="eye"/><path d="M50 44 L50 28" class="line"/><circle cx="50" cy="22" r="5"/>',
  jelly: '<path d="M22 52 Q22 22 50 20 Q78 22 78 52 Q64 44 50 52 Q36 44 22 52 Z"/><path d="M32 54 Q28 72 34 88 M46 56 Q44 74 48 90 M60 56 Q62 74 58 88 M70 54 Q74 70 68 86" class="line thick"/><circle cx="42" cy="40" r="3" class="eye"/><circle cx="58" cy="40" r="3" class="eye"/>',
  scribe: '<path d="M50 88 Q14 76 18 42 Q22 14 50 12 Q78 14 82 42 Q86 76 50 88 Z"/><path d="M50 88 Q34 62 37 38 Q40 20 50 18 Q61 20 63 40 Q64 64 50 88 M26 58 Q50 48 74 58" class="line"/><circle cx="50" cy="36" r="4" class="eye"/>',
  claw: '<path d="M28 92 Q16 62 30 40 Q20 22 36 12 Q44 26 42 40 Q56 30 72 40 Q88 52 82 74 Q76 92 54 92 Z"/><path d="M42 40 Q58 52 56 74 M72 40 Q62 58 66 78" class="line"/><circle cx="52" cy="56" r="3.4" class="eye"/>',
  priest: '<path d="M50 12 Q72 42 72 62 Q72 86 50 86 Q28 86 28 62 Q28 42 50 12 Z"/><path d="M34 66 Q50 56 66 66 M38 78 Q50 70 62 78" class="line"/><circle cx="42" cy="56" r="3.2" class="eye"/><circle cx="58" cy="56" r="3.2" class="eye"/>',
  vine: '<path d="M20 92 Q34 60 24 38 Q18 22 34 14 Q46 26 40 42 Q58 30 74 42 Q88 54 80 74 Q74 90 58 88" class="line thick"/><path d="M30 52 L16 46 M44 34 L34 22 M66 44 L78 34 M76 68 L90 64" class="line thick"/><circle cx="56" cy="62" r="4" class="eye"/>',
  beast: '<path d="M20 34 L38 42 Q50 32 62 42 L80 30 L76 54 Q86 72 64 86 L50 70 L36 86 Q14 72 24 54 Z"/><path d="M30 20 L36 38 M50 14 L50 34 M70 20 L64 38" class="line thick"/><circle cx="41" cy="56" r="3.2" class="eye"/><circle cx="59" cy="56" r="3.2" class="eye"/>',
  queen: '<path d="M50 6 L60 30 L86 20 L68 42 L88 58 L62 58 L68 90 L50 72 L32 90 L38 58 L12 58 L32 42 L14 20 L40 30 Z"/><circle cx="50" cy="50" r="5.5" class="eye"/><path d="M36 78 Q50 70 64 78" class="line"/>',
  matriarch: '<path d="M50 8 L63 32 L88 26 L70 46 L86 70 L62 60 L57 94 L43 94 L38 60 L14 70 L30 46 L12 26 L37 32 Z"/><circle cx="50" cy="52" r="5" class="eye"/><path d="M34 84 Q50 76 66 84" class="line"/>',
};

export const SUIT_GLYPHS = {
  flame: '<path d="M50 6 Q78 40 74 64 Q70 90 50 90 Q30 90 26 64 Q24 44 38 30 Q38 46 46 52 Q44 28 50 6 Z"/>',
  drop: '<path d="M50 6 Q80 46 80 64 Q80 90 50 90 Q20 90 20 64 Q20 46 50 6 Z"/>',
  thorn: '<path d="M50 4 L58 34 L88 20 L66 44 L96 50 L66 56 L88 80 L58 66 L50 96 L42 66 L12 80 L34 56 L4 50 L34 44 L12 20 L42 34 Z"/>',
  star: '<path d="M50 6 L61 38 L94 38 L67 58 L77 92 L50 71 L23 92 L33 58 L6 38 L39 38 Z"/>',
};

export function suitGlyphSvg(suit, className = 'suit-glyph') {
  return `<svg class="${className}" viewBox="0 0 100 100" aria-hidden="true">${SUIT_GLYPHS[suit] ?? SUIT_GLYPHS.star}</svg>`;
}

// The full art window of a card: halo rings, rays and the motif silhouette.
export function cardArtSvg(def) {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * Math.PI) / 6;
    const x1 = 50 + Math.cos(angle) * 34;
    const y1 = 50 + Math.sin(angle) * 34;
    const x2 = 50 + Math.cos(angle) * 47;
    const y2 = 50 + Math.sin(angle) * 47;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="ray"/>`;
  }).join('');
  return `<svg class="card-art" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" class="halo"/>
    <circle cx="50" cy="50" r="33" class="halo inner"/>
    ${rays}
    <g class="motif">${MOTIFS[def.motif] ?? MOTIFS.wildfire}</g>
  </svg>`;
}

export function heroPortraitSvg(sideKey) {
  if (sideKey === 'ai') {
    return `<svg class="portrait" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 6 Q84 22 82 54 Q80 84 50 96 Q20 84 18 54 Q16 22 50 6 Z" class="hood"/>
      <path d="M50 22 Q70 34 68 56 Q66 78 50 86 Q34 78 32 56 Q30 34 50 22 Z" class="face"/>
      <circle cx="41" cy="54" r="3.6" class="eye-glow"/><circle cx="59" cy="54" r="3.6" class="eye-glow"/>
      <path d="M40 72 Q50 66 60 72" class="mouth"/>
    </svg>`;
  }
  return `<svg class="portrait" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M50 4 L60 26 L86 20 L68 40 L88 56 L62 56 L66 90 L50 72 L34 90 L38 56 L12 56 L32 40 L14 20 L40 26 Z" class="crest"/>
    <circle cx="50" cy="50" r="13" class="face"/>
    <circle cx="45" cy="48" r="2.6" class="eye-glow"/><circle cx="55" cy="48" r="2.6" class="eye-glow"/>
    <path d="M44 58 Q50 62 56 58" class="mouth"/>
  </svg>`;
}
