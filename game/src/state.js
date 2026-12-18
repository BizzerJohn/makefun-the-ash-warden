// The Ash Warden — game state and setup. Pure data, no DOM: the same state
// drives the browser table, the Warden's AI and the headless rule tests.

import { CARD_BY_ID, buildDeckList } from './cards.js';

export const MAX_HAND = 7;
export const MAX_EMBER = 8;
export const STARTING_HAND = 4;

// Rules v1.0 §3.2/§13.4: the Warden's health, opening hand and how much of
// its brain is switched on. The player is always 20 HP and always first.
export const DIFFICULTIES = {
  story: {
    label: 'Story', subtitle: 'The embers are still warm', aiHp: 16, aiHand: 3,
    blunderRate: 0.25, blunderMode: 'random', lethalSearch: false,
    readPlayerHand: false, overchargeCombo: false, wildfireMode: 'simple',
    lowHpHealBoost: false, guardChoice: 'random', intentPanel: 'full',
  },
  duel: {
    label: 'Duel', subtitle: 'Across the table', aiHp: 20, aiHand: 4,
    blunderRate: 0.08, blunderMode: 'second-best', lethalSearch: true,
    readPlayerHand: true, overchargeCombo: false, wildfireMode: 'full',
    lowHpHealBoost: true, guardChoice: 'best-trade', intentPanel: 'facts-threat',
  },
  nightmare: {
    label: 'Nightmare', subtitle: 'The furnace wide open', aiHp: 24, aiHand: 5,
    blunderRate: 0.02, blunderMode: 'second-best', lethalSearch: true,
    readPlayerHand: true, overchargeCombo: true, wildfireMode: 'full',
    lowHpHealBoost: true, guardChoice: 'survive-counter', intentPanel: 'hand-ember',
  },
};

// Small seeded RNG so a seed always deals the same duel (screenshots and
// tests rely on it; the ?seed= parameter exposes it to players too).
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextUid = 1;
export function makeCardInstance(defId) {
  const def = CARD_BY_ID[defId];
  return {
    uid: nextUid++,
    defId,
    atk: def.atk ?? 0,
    hp: def.hp ?? 0,
    maxHp: def.hp ?? 0,
    shield: (def.keywords ?? []).includes('shield'),
    ready: false,
    exhausted: false,
    resonated: false,
  };
}

function shuffledDeck(rng) {
  const ids = buildDeckList();
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.map(makeCardInstance);
}

function makeSide(name, title, hp) {
  return {
    name,
    title,
    hp,
    maxHp: hp,
    ember: 0,
    maxEmber: 0,
    deck: [],
    hand: [],
    discard: [], // public: dead creatures, cast spells and burned draws
    lanes: [null, null, null],
    fatigue: 0,
    cardsPlayed: 0,
    damageDealt: 0,
  };
}

export function createGame(seed = 1, difficulty = 'duel') {
  const rng = makeRng(seed);
  const settings = DIFFICULTIES[difficulty] ?? DIFFICULTIES.duel;
  const player = makeSide('You', 'The Ember Challenger', 20);
  const ai = makeSide('The Ash Warden', 'Keeper of the Cold Table', settings.aiHp);
  player.deck = shuffledDeck(rng);
  ai.deck = shuffledDeck(rng);

  const state = {
    seed,
    difficulty,
    rng,
    turn: 1,
    phase: 'player', // 'player' | 'ai' | 'over'
    winner: null,
    sides: { player, ai },
    log: [],
    mulliganUsed: false,
  };

  for (let i = 0; i < STARTING_HAND; i += 1) player.hand.push(player.deck.pop());
  for (let i = 0; i < settings.aiHand; i += 1) ai.hand.push(ai.deck.pop());

  pushLog(state, difficulty === 'nightmare'
    ? 'The Warden: “This game, I hold nothing back.”'
    : 'The Warden: “Look at the cards, if you like. Everyone who looked stayed here.”');
  return state;
}

export function otherSide(sideKey) {
  return sideKey === 'player' ? 'ai' : 'player';
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Draws one card; an empty deck burns the hero for growing fatigue damage,
// and a full hand burns the drawn card instead. Returns an event for the UI.
export function drawCard(state, sideKey) {
  const side = state.sides[sideKey];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.hp -= side.fatigue;
    pushLog(state, `${side.name} has no cards left — fatigue burns for ${side.fatigue}.`);
    return { type: 'fatigue', side: sideKey, amount: side.fatigue };
  }
  const card = side.deck.pop();
  if (side.hand.length >= MAX_HAND) {
    side.discard.push(card); // burned draws are revealed to both sides
    pushLog(state, `${side.name}'s hand is full — ${CARD_BY_ID[card.defId].name} burns away.`);
    return { type: 'burn', side: sideKey, card };
  }
  side.hand.push(card);
  return { type: 'draw', side: sideKey, card };
}

// Start-of-turn bookkeeping: ember grows and refills, creatures wake up.
export function beginTurn(state, sideKey, { draw = true } = {}) {
  const side = state.sides[sideKey];
  side.maxEmber = Math.min(MAX_EMBER, side.maxEmber + 1);
  side.ember = side.maxEmber;
  for (const creature of side.lanes) {
    if (creature) {
      creature.ready = true;
      creature.exhausted = false;
    }
  }
  const events = [];
  if (draw) events.push(drawCard(state, sideKey));
  return events;
}

export function boardCreatures(state, sideKey) {
  return state.sides[sideKey].lanes.filter(Boolean);
}

export function checkWinner(state) {
  const { player, ai } = state.sides;
  if (ai.hp <= 0 && player.hp > 0) state.winner = 'player';
  else if (player.hp <= 0 && ai.hp > 0) state.winner = 'ai';
  else if (player.hp <= 0 && ai.hp <= 0) state.winner = 'ai'; // the house wins ties
  if (state.winner) state.phase = 'over';
  return state.winner;
}
