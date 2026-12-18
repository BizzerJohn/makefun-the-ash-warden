// The Ash Warden — the Warden's brain (rules v1.0 §13/§14). It enumerates
// every legal single action, simulates each on a cloned state and scores
// the result with the published weights, then executes one visible action
// at a time. Difficulty switches modules on and off — lethal search,
// reading the player's hand, the Overcharge combo — and sets how often it
// deliberately picks a worse move, so its mistakes stay explainable.

import { LANES } from './cards.js';
import { DIFFICULTIES, otherSide } from './state.js';
import {
  attack, attackDamage, canAfford, canAttack, castSpell, defOf, emptyLanes,
  playCreature,
} from './rules.js';

const KEYWORD_VALUE = { rush: 0.5, pierce: 0.7, shield: 1.0, guard: 0.5 };

function settings(state) {
  return DIFFICULTIES[state.difficulty] ?? DIFFICULTIES.duel;
}

// Deep-clone the parts of state the rules mutate; the RNG stays shared
// (simulations must not consume the real one, so it is stubbed).
export function cloneState(state) {
  const cloneSide = (side) => ({
    ...side,
    deck: side.deck.map((c) => ({ ...c })),
    hand: side.hand.map((c) => ({ ...c })),
    discard: side.discard.map((c) => ({ ...c })),
    lanes: side.lanes.map((c) => (c ? { ...c } : null)),
  });
  return {
    ...state,
    rng: () => 0.5,
    sides: { player: cloneSide(state.sides.player), ai: cloneSide(state.sides.ai) },
    log: [],
  };
}

function creatureScore(card) {
  const def = defOf(card);
  let score = card.atk + card.hp;
  for (const keyword of def.keywords ?? []) {
    if (keyword === 'shield' && !card.shield) continue;
    score += KEYWORD_VALUE[keyword] ?? 0;
  }
  return score;
}

// V(s) from the Warden's seat, weights exactly as §13.3 publishes them.
export function evaluate(state) {
  const ai = state.sides.ai;
  const player = state.sides.player;
  if (player.hp <= 0) return 100000;
  if (ai.hp <= 0) return -100000;
  let score = 0;
  ai.lanes.forEach((creature, lane) => {
    if (!creature) return;
    score += creatureScore(creature);
    if (LANES[lane].suit === defOf(creature).suit) score += 0.5;
  });
  for (const creature of player.lanes) {
    if (creature) score -= creatureScore(creature);
  }
  score += 0.6 * ai.hp - 0.8 * player.hp;
  score += 1.5 * ai.hand.length - 1.5 * player.hand.length;
  score -= 0.25 * ai.ember;
  return score;
}

function applyAction(state, sideKey, action) {
  if (action.kind === 'play') return playCreature(state, sideKey, action.handIndex, action.lane);
  if (action.kind === 'cast') return castSpell(state, sideKey, action.handIndex);
  return attack(state, sideKey, action.lane);
}

// Every legal single action for a side, with the §13.2 spell gates:
// Wildfire only when it kills something or hits two-plus creatures
// (Story: any target at all), Overcharge only as a Nightmare combo.
export function legalActions(state, sideKey) {
  const side = state.sides[sideKey];
  const foe = state.sides[otherSide(sideKey)];
  const actions = [];
  side.hand.forEach((card, handIndex) => {
    const def = defOf(card);
    if (!canAfford(state, sideKey, card)) return;
    if (def.kind === 'creature') {
      for (const lane of emptyLanes(state, sideKey)) {
        actions.push({ kind: 'play', handIndex, lane });
      }
    } else if (def.spell === 'wildfire') {
      const targets = foe.lanes.filter(Boolean);
      const kills = targets.filter((c) => !c.shield && c.hp <= def.amount);
      const effective = targets.filter((c) => !c.shield);
      const simple = sideKey === 'ai' && settings(state).wildfireMode === 'simple';
      if (simple ? targets.length >= 1 : kills.length >= 1 || effective.length >= 2) {
        actions.push({ kind: 'cast', handIndex });
      }
    } else if (def.spell === 'ember') {
      const combo = sideKey === 'ai' && settings(state).overchargeCombo;
      const unlocks = side.hand.some(
        (other) => other !== card && defOf(other).kind === 'creature'
          && defOf(other).cost > side.ember
          && defOf(other).cost <= side.ember + def.amount - def.cost,
      );
      if ((combo || sideKey === 'player') && unlocks && emptyLanes(state, sideKey).length > 0) {
        actions.push({ kind: 'cast', handIndex });
      }
    } else {
      actions.push({ kind: 'cast', handIndex });
    }
  });
  for (let lane = 0; lane < 3; lane += 1) {
    if (canAttack(state, sideKey, lane)) actions.push({ kind: 'attack', lane });
  }
  return actions;
}

// Greedy full-information simulation of one side's next turn, used for
// both the intent panel's threat number and anti-lethal reading: wake
// everything, refill to next turn's Ember cap, then repeatedly take the
// action that deals the most hero damage (board swing breaks ties).
export function simulateMaxHeroDamage(state, sideKey) {
  const sim = cloneState(state);
  const side = sim.sides[sideKey];
  const foeKey = otherSide(sideKey);
  side.maxEmber = Math.min(8, side.maxEmber + 1);
  side.ember = side.maxEmber;
  for (const creature of side.lanes) {
    if (creature) { creature.ready = true; creature.exhausted = false; }
  }
  const foeHpBefore = sim.sides[foeKey].hp;
  for (let step = 0; step < 16 && sim.sides[foeKey].hp > 0; step += 1) {
    let best = null;
    for (const action of legalActions(sim, sideKey)) {
      const trial = cloneState(sim);
      const hpBefore = trial.sides[foeKey].hp;
      const result = applyAction(trial, sideKey, action);
      if (!result.ok) continue;
      const heroDamage = hpBefore - trial.sides[foeKey].hp;
      const swing = sideKey === 'ai' ? evaluate(trial) : -evaluate(trial);
      const score = heroDamage * 10 + swing * 0.3;
      if (!best || score > best.score) best = { action, score, heroDamage };
    }
    if (!best || (best.heroDamage <= 0 && best.action.kind === 'attack')) break;
    if (!applyAction(sim, sideKey, best.action).ok) break;
  }
  return foeHpBefore - sim.sides[foeKey].hp;
}

// Depth-limited search for a killing sequence this turn (§13.3). Returns
// the first action of a lethal line, or null.
function findLethalAction(state, depth = 7) {
  if (state.sides.player.hp <= 0) return null;
  for (const action of legalActions(state, 'ai')) {
    const trial = cloneState(state);
    if (!applyAction(trial, 'ai', action).ok) continue;
    if (trial.sides.player.hp <= 0) return action;
    if (depth > 1 && trial.sides.ai.hp > 0 && findLethalAction(trial, depth - 1)) {
      return action;
    }
  }
  return null;
}

function scoreAction(state, action) {
  const trial = cloneState(state);
  if (!applyAction(trial, 'ai', action).ok) return -Infinity;
  let score = evaluate(trial);
  const cfg = settings(state);
  // Low-health heal weighting: Mend and Second Wind count half again.
  const card = state.sides.ai.hand[action.handIndex];
  if (cfg.lowHpHealBoost && state.sides.ai.hp <= 8 && card) {
    const def = defOf(card);
    const heal = def.spell === 'mend-draw' ? 5 : (def.mend ?? 0);
    if (heal) score += heal * 0.6 * 0.5;
  }
  // Anti-lethal: if the player's visible hand can kill the Warden next
  // turn, punish lines that leave that true.
  if (cfg.readPlayerHand && trial.sides.player.hp > 0 && trial.sides.ai.hp > 0) {
    const threat = simulateMaxHeroDamage(trial, 'player');
    if (threat >= trial.sides.ai.hp) score -= (threat - trial.sides.ai.hp + 5) * 10;
  }
  // Overcharge combo: score the cast together with the play it unlocks.
  if (card && defOf(card).spell === 'ember') {
    let followUp = -Infinity;
    for (const next of legalActions(trial, 'ai')) {
      const t2 = cloneState(trial);
      if (applyAction(t2, 'ai', next).ok) followUp = Math.max(followUp, evaluate(t2));
    }
    if (followUp > -Infinity) score = Math.max(score, followUp);
  }
  return score;
}

// The Warden's next single action, or null to end its turn.
export function chooseAiAction(state) {
  const cfg = settings(state);
  if (cfg.lethalSearch) {
    const lethal = findLethalAction(state);
    if (lethal) return lethal;
  }
  const ranked = legalActions(state, 'ai')
    .map((action) => ({ action, score: scoreAction(state, action) }))
    .filter((entry) => entry.score > -Infinity)
    .sort((a, b) => b.score - a.score);
  if (ranked.length === 0) return null;
  // Ending the turn is itself an option: don't take a losing trade.
  if (ranked[0].score <= evaluate(state) + 0.01) return null;

  if (state.rng() < cfg.blunderRate && ranked.length > 1) {
    if (cfg.blunderMode === 'random') {
      const pool = ranked.slice(0, -1); // any legal move except the worst
      return pool[Math.floor(state.rng() * pool.length)].action;
    }
    return ranked[1].action; // the deliberate second-best
  }
  return ranked[0].action;
}

// The intent panel's data contract (§14): what the Warden can afford next
// turn, and — except on Nightmare — the most damage it can deal if the
// player does nothing. Facts only, never advice.
export function wardenIntent(state) {
  const ai = state.sides.ai;
  const cfg = settings(state);
  const nextEmber = Math.min(8, ai.maxEmber + 1);
  const playable = ai.hand
    .filter((card) => defOf(card).cost <= nextEmber)
    .map((card) => {
      const def = defOf(card);
      return {
        name: def.name, cost: def.cost,
        atk: def.atk ?? null, hp: def.hp ?? null,
        threat: (def.atk ?? 0) + (def.blast ?? 0),
      };
    })
    .sort((a, b) => b.threat - a.threat || b.cost - a.cost);
  const threat = cfg.intentPanel === 'hand-ember'
    ? null
    : simulateMaxHeroDamage(state, 'ai');
  return { nextEmber, playable, threat, mode: cfg.intentPanel };
}

export { attackDamage };
