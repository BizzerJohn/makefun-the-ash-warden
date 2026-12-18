// The Ash Warden — the card pool (rules v1.0). Three factions chase each
// other in a circle that mirrors the classic card-game triangle: Flame
// (aggro) burns Briar (midrange), Briar drinks Tide (control), Tide drowns
// Flame. Each faction is missing one cost slot — that gap is its identity:
// Flame has no 5, Tide has no 6, Briar has no 3.

export const SUITS = {
  flame: { name: 'Flame', sigil: '▲', color: '#f26b3a', deep: '#8f2d05', glyph: 'flame', beats: 'briar' },
  tide: { name: 'Tide', sigil: '●', color: '#4fa8c9', deep: '#0b4a63', glyph: 'drop', beats: 'flame' },
  briar: { name: 'Briar', sigil: '✦', color: '#8b7bc7', deep: '#453a75', glyph: 'thorn', beats: 'tide' },
  neutral: { name: 'Relic', sigil: '◆', color: '#e8c15a', deep: '#6b4d0e', glyph: 'star', beats: null },
};

export const LANES = [
  { suit: 'flame', name: 'Flame Lane' },
  { suit: 'tide', name: 'Tide Lane' },
  { suit: 'briar', name: 'Briar Lane' },
];

export const KEYWORDS = {
  rush: { label: 'Rush', text: 'Can attack the turn it is played.' },
  pierce: { label: 'Pierce', text: 'Overflow damage strikes the enemy hero.' },
  shield: { label: 'Shield', text: 'Negates the next damage instance, then breaks.' },
  guard: { label: 'Guard', text: 'Intercepts attacks aimed at its hero from empty lanes.' },
};

// kind: 'creature' | 'spell'. blast/mend/draw trigger when the card is
// played, in that order, after Resonance.
export const CARD_POOL = [
  // --- Flame ▲ aggro: Rush, Blast, Pierce. No 5-cost. ----------------------
  { id: 'cinder-hound', name: 'Cinder Hound', suit: 'flame', kind: 'creature', cost: 1, atk: 1, hp: 1, keywords: ['rush'], motif: 'hound', flavour: 'It runs out trailing sparks from its tail.' },
  { id: 'wick-lizard', name: 'Wick Lizard', suit: 'flame', kind: 'creature', cost: 2, atk: 3, hp: 1, keywords: [], blast: 1, motif: 'lizard', flavour: 'Before it bites, it licks the candlewick.' },
  { id: 'flamefinch', name: 'Flamefinch', suit: 'flame', kind: 'creature', cost: 3, atk: 2, hp: 3, keywords: ['rush', 'pierce'], motif: 'finch', flavour: 'It dives like a needle, lands like ash.' },
  { id: 'forge-sentinel', name: 'Forge Sentinel', suit: 'flame', kind: 'creature', cost: 4, atk: 4, hp: 3, keywords: [], blast: 2, motif: 'sentinel', flavour: 'Who gets the molten iron? Whomever it names first.' },
  { id: 'cinder-colossus', name: 'Cinder Colossus', suit: 'flame', kind: 'creature', cost: 6, atk: 5, hp: 5, keywords: ['rush'], blast: 2, motif: 'colossus', flavour: 'Every step scorches a corner of the table.' },
  { id: 'flame-dragon', name: 'Flame Dragon', suit: 'flame', kind: 'creature', cost: 7, atk: 7, hp: 7, keywords: ['rush', 'pierce'], motif: 'dragon', flavour: 'Seven fires. It has counted them.' },

  // --- Tide ● control: Guard, Shield, Draw, Mend. No 6-cost. --------------
  { id: 'tidelight-crab', name: 'Tidelight Crab', suit: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 2, keywords: ['guard'], motif: 'crab', flavour: 'It holds a tide-lamp, and blocks the wind.' },
  { id: 'veil-jelly', name: 'Veil Jelly', suit: 'tide', kind: 'creature', cost: 2, atk: 2, hp: 2, keywords: ['shield'], motif: 'jelly', flavour: 'You thought you hit it. You touched mist.' },
  { id: 'tide-scribe', name: 'Tide Scribe', suit: 'tide', kind: 'creature', cost: 3, atk: 2, hp: 3, keywords: [], draw: 1, motif: 'scribe', flavour: 'The ebb always leaves a few lines behind.' },
  { id: 'tideclaw', name: 'Tideclaw', suit: 'tide', kind: 'creature', cost: 4, atk: 2, hp: 5, keywords: ['shield', 'guard'], motif: 'claw', flavour: 'The shell guards itself; the claw guards others.' },
  { id: 'tide-priest', name: 'Tide Priest', suit: 'tide', kind: 'creature', cost: 5, atk: 4, hp: 5, keywords: [], blast: 1, mend: 3, motif: 'priest', flavour: 'Waves strike the shore, and staunch the bleeding.' },
  { id: 'abyssal-leviathan', name: 'Abyssal Leviathan', suit: 'tide', kind: 'creature', cost: 7, atk: 6, hp: 8, keywords: ['guard', 'shield'], motif: 'whale', flavour: 'When it surfaces, the whole lane is shadow.' },

  // --- Briar ✦ midrange: Pierce, Guard, Shield, Mend. No 3-cost. ----------
  { id: 'thornbud', name: 'Thornbud', suit: 'briar', kind: 'creature', cost: 1, atk: 1, hp: 2, keywords: [], motif: 'sprout', flavour: 'Not yet grown, already sharp.' },
  { id: 'barbvine', name: 'Barbvine', suit: 'briar', kind: 'creature', cost: 2, atk: 2, hp: 2, keywords: ['pierce'], motif: 'vine', flavour: 'Pass through it, and it hooks you from behind.' },
  { id: 'ironbriar-beast', name: 'Ironbriar Beast', suit: 'briar', kind: 'creature', cost: 4, atk: 4, hp: 4, keywords: ['pierce'], motif: 'beast', flavour: 'Its thorns are too long for it to ever stop.' },
  { id: 'briar-treant', name: 'Briar Treant', suit: 'briar', kind: 'creature', cost: 5, atk: 5, hp: 6, keywords: ['guard'], motif: 'treant', flavour: 'Roots in the table seams. None shall pass.' },
  { id: 'briar-queen', name: 'Briar Queen', suit: 'briar', kind: 'creature', cost: 6, atk: 5, hp: 6, keywords: ['shield'], mend: 3, motif: 'queen', flavour: 'Her garden keeps only one kind of thing.' },
  { id: 'thousandthorn-matriarch', name: 'Thousandthorn Matriarch', suit: 'briar', kind: 'creature', cost: 7, atk: 7, hp: 7, keywords: ['guard', 'pierce'], motif: 'matriarch', flavour: 'Every thorn is someone who never left.' },

  // --- Neutral relic spells: either duellist may cast them ----------------
  { id: 'overcharge', name: 'Overcharge', suit: 'neutral', kind: 'spell', cost: 1, spell: 'ember', amount: 2, motif: 'bolt', text: 'Gain 2 Ember this turn.', flavour: 'One more breath into the furnace.' },
  { id: 'second-wind', name: 'Second Wind', suit: 'neutral', kind: 'spell', cost: 2, spell: 'mend-draw', amount: 5, motif: 'wind', text: 'Heal 5. Draw a card.', flavour: 'Blow yourself awake, then draw.' },
  { id: 'wildfire', name: 'Wildfire', suit: 'neutral', kind: 'spell', cost: 3, spell: 'wildfire', amount: 2, motif: 'wildfire', text: '2 to all enemies.', flavour: 'Fire knows no names, only wind.' },
];

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((card) => [card.id, card]));

// Both duellists draw from the same 25-card deck list (21 cards, with
// Cinder Hound, Veil Jelly, Flamefinch and Ironbriar Beast doubled), so
// the open hands on the table are real information: you can count what is
// still coming. Flame 8 / Tide 7 / Briar 7 / relics 3.
export function buildDeckList() {
  const copies = {
    'cinder-hound': 2, 'wick-lizard': 1, 'flamefinch': 2, 'forge-sentinel': 1,
    'cinder-colossus': 1, 'flame-dragon': 1,
    'tidelight-crab': 1, 'veil-jelly': 2, 'tide-scribe': 1, 'tideclaw': 1,
    'tide-priest': 1, 'abyssal-leviathan': 1,
    'thornbud': 1, 'barbvine': 1, 'ironbriar-beast': 2, 'briar-treant': 1,
    'briar-queen': 1, 'thousandthorn-matriarch': 1,
    'overcharge': 1, 'second-wind': 1, 'wildfire': 1,
  };
  const deck = [];
  for (const [id, count] of Object.entries(copies)) {
    for (let i = 0; i < count; i += 1) deck.push(id);
  }
  return deck;
}

export function cardText(def) {
  if (def.kind === 'spell') return def.text;
  const parts = (def.keywords ?? []).map((keyword) => KEYWORDS[keyword].label);
  if (def.blast) parts.push(`Blast ${def.blast}`);
  if (def.mend) parts.push(`Mend ${def.mend}`);
  if (def.draw) parts.push(`Draw ${def.draw}`);
  return parts.join(' · ');
}

export function suitAdvantage(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit]?.beats === defenderSuit;
}
