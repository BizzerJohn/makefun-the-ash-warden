// The Ash Warden — the rules (v1.0 §8). Every action returns events the UI
// animates (damage numbers, deaths, heals), so the table always shows
// exactly what the rules decided. No DOM in here.

import { CARD_BY_ID, LANES, suitAdvantage } from './cards.js';
import { DIFFICULTIES, checkWinner, drawCard, otherSide, pushLog } from './state.js';

export const ADVANTAGE_BONUS = 2;

export function defOf(card) {
  return CARD_BY_ID[card.defId];
}

export function canAfford(state, sideKey, card) {
  return defOf(card).cost <= state.sides[sideKey].ember;
}

export function emptyLanes(state, sideKey) {
  const lanes = [];
  state.sides[sideKey].lanes.forEach((creature, lane) => {
    if (!creature) lanes.push(lane);
  });
  return lanes;
}

// Damage to a creature, honouring Shield. Returns the damage that landed.
export function damageCreature(state, sideKey, lane, amount, events, sourceName) {
  const creature = state.sides[sideKey].lanes[lane];
  if (!creature || amount <= 0) return 0;
  if (creature.shield) {
    creature.shield = false;
    events.push({ type: 'shield-pop', side: sideKey, lane, uid: creature.uid });
    pushLog(state, `${defOf(creature).name}'s shield shatters, unharmed.`);
    return 0;
  }
  creature.hp -= amount;
  events.push({ type: 'damage', side: sideKey, lane, uid: creature.uid, amount, sourceName });
  return amount;
}

export function damageHero(state, sideKey, amount, events, sourceName) {
  if (amount <= 0) return 0;
  const side = state.sides[sideKey];
  side.hp -= amount;
  events.push({ type: 'hero-damage', side: sideKey, amount, sourceName });
  return amount;
}

function healHero(state, sideKey, amount, events) {
  const side = state.sides[sideKey];
  const healed = Math.min(amount, side.maxHp - side.hp);
  if (healed > 0) {
    side.hp += healed;
    events.push({ type: 'heal', side: sideKey, amount: healed });
  }
  return healed;
}

// Removes dead creatures from both boards, logging each fall.
export function sweepDeaths(state, events) {
  for (const sideKey of ['player', 'ai']) {
    const side = state.sides[sideKey];
    side.lanes.forEach((creature, lane) => {
      if (creature && creature.hp <= 0) {
        events.push({ type: 'death', side: sideKey, lane, uid: creature.uid, name: defOf(creature).name });
        pushLog(state, `${defOf(creature).name} falls in the ${LANES[lane].name}.`);
        side.discard.push(creature);
        side.lanes[lane] = null;
      }
    });
  }
}

// Plays a creature from hand into a lane. Matching the lane's suit grants
// Resonance (+1/+1); Blast, Mend and Draw trigger on arrival.
export function playCreature(state, sideKey, handIndex, lane) {
  const side = state.sides[sideKey];
  const foeKey = otherSide(sideKey);
  const card = side.hand[handIndex];
  const def = defOf(card);
  const events = [];
  if (!card || def.kind !== 'creature' || side.lanes[lane] || !canAfford(state, sideKey, card)) {
    return { ok: false, events };
  }
  side.hand.splice(handIndex, 1);
  side.ember -= def.cost;
  side.cardsPlayed += 1;

  card.resonated = LANES[lane].suit === def.suit;
  if (card.resonated) {
    card.atk += 1;
    card.hp += 1;
    card.maxHp += 1;
  }
  card.ready = (def.keywords ?? []).includes('rush');
  card.exhausted = false;
  side.lanes[lane] = card;
  events.push({ type: 'play', side: sideKey, lane, uid: card.uid, name: def.name, resonated: card.resonated });
  pushLog(
    state,
    `${side.name} plays ${def.name} in the ${LANES[lane].name}${card.resonated ? ' — Resonance +1/+1!' : '.'}`,
  );

  if (def.blast) {
    // Blast only ever hits the opposing creature in its own lane; with an
    // empty lane opposite it fizzles — it never strikes the hero (§8/§9).
    const foeCreature = state.sides[foeKey].lanes[lane];
    if (foeCreature) {
      pushLog(state, `${def.name} blasts ${defOf(foeCreature).name} for ${def.blast}.`);
      damageCreature(state, foeKey, lane, def.blast, events, def.name);
    }
  }
  if (def.mend) {
    const healed = healHero(state, sideKey, def.mend, events);
    if (healed) pushLog(state, `${def.name} mends ${side.name} for ${healed}.`);
  }
  if (def.draw) {
    for (let i = 0; i < def.draw; i += 1) events.push(drawCard(state, sideKey));
    pushLog(state, `${def.name} draws ${def.draw} card${def.draw > 1 ? 's' : ''}.`);
  }
  sweepDeaths(state, events);
  checkWinner(state);
  return { ok: true, events };
}

// Casts a relic spell. All three are targetless by design, so casting is
// one click and the decision is purely about timing.
export function castSpell(state, sideKey, handIndex) {
  const side = state.sides[sideKey];
  const foeKey = otherSide(sideKey);
  const card = side.hand[handIndex];
  const def = card ? defOf(card) : null;
  const events = [];
  if (!card || def.kind !== 'spell' || !canAfford(state, sideKey, card)) return { ok: false, events };
  side.hand.splice(handIndex, 1);
  side.discard.push(card);
  side.ember -= def.cost;
  side.cardsPlayed += 1;
  events.push({ type: 'cast', side: sideKey, name: def.name, spell: def.spell });

  if (def.spell === 'ember') {
    side.ember += def.amount;
    pushLog(state, `${side.name} casts Overcharge — +${def.amount} Ember.`);
  } else if (def.spell === 'mend-draw') {
    const healed = healHero(state, sideKey, def.amount, events);
    events.push(drawCard(state, sideKey));
    pushLog(state, `${side.name} casts Second Wind — heals ${healed}, draws a card.`);
  } else if (def.spell === 'wildfire') {
    pushLog(state, `${side.name} casts Wildfire — every enemy creature takes ${def.amount}.`);
    state.sides[foeKey].lanes.forEach((creature, lane) => {
      if (creature) damageCreature(state, foeKey, lane, def.amount, events, def.name);
    });
  }
  sweepDeaths(state, events);
  checkWinner(state);
  return { ok: true, events };
}

// What an attack from this lane would hit, before it happens: the opposing
// creature, an intercepting Guard, or the hero. The UI previews this.
export function guardLanes(state, sideKey) {
  const lanes = [];
  state.sides[sideKey].lanes.forEach((creature, lane) => {
    if (creature && (defOf(creature).keywords ?? []).includes('guard')) lanes.push(lane);
  });
  return lanes;
}

// Which Guard the defender sends to intercept (§8.3/§13.4). The player
// chooses through the UI; the Warden follows its difficulty strategy.
// Story's "random" pick is hashed from the position so the preview the
// player sees is the Guard that actually intercepts.
export function chooseGuardLane(state, defenderKey, attacker, damage) {
  const lanes = guardLanes(state, defenderKey);
  if (lanes.length === 0) return null;
  if (lanes.length === 1) return lanes[0];
  const foe = state.sides[defenderKey];
  const strategy = defenderKey === 'ai'
    ? (DIFFICULTIES[state.difficulty] ?? DIFFICULTIES.duel).guardChoice
    : 'best-trade';
  if (strategy === 'random') {
    const hash = (state.turn * 31 + attacker.uid * 7 + lanes.length) % lanes.length;
    return lanes[hash];
  }
  const scored = lanes.map((lane) => {
    const guard = foe.lanes[lane];
    const survives = guard.shield || damage < guard.hp;
    const counterKill = !attacker.shield && guard.atk >= attacker.hp;
    let score = (survives ? 100 : 0) + (counterKill ? 40 : 0);
    score += strategy === 'survive-counter' ? guard.atk * 3 : -guard.atk;
    if (guard.shield) score -= 6; // don't waste a shield on a redirect
    return { lane, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].lane;
}

// Target determination is forced, never chosen by the attacker (§8.2):
// opposing creature if present; else a Guard redirects the hero attack;
// else the hero. guardChoiceLane is the defender's pick when the UI asked.
export function attackTarget(state, sideKey, lane, guardChoiceLane = null) {
  const foeKey = otherSide(sideKey);
  const foe = state.sides[foeKey];
  if (foe.lanes[lane]) return { kind: 'creature', side: foeKey, lane, card: foe.lanes[lane] };
  const guards = guardLanes(state, foeKey);
  if (guards.length > 0) {
    const attacker = state.sides[sideKey].lanes[lane];
    const chosen = guardChoiceLane !== null && guards.includes(guardChoiceLane)
      ? guardChoiceLane
      : chooseGuardLane(state, foeKey, attacker, attacker ? attacker.atk + ADVANTAGE_BONUS : 0);
    return { kind: 'guard', side: foeKey, lane: chosen, card: foe.lanes[chosen] };
  }
  return { kind: 'hero', side: foeKey, lane: null, card: null };
}

export function attackDamage(state, sideKey, lane, guardChoiceLane = null) {
  const attacker = state.sides[sideKey].lanes[lane];
  const target = attackTarget(state, sideKey, lane, guardChoiceLane);
  let damage = attacker.atk;
  // The +2 suit bonus rewards only the active attacker, only against a
  // creature it beats — never on the counterattack, never on the hero.
  const bonus = target.card && suitAdvantage(defOf(attacker).suit, defOf(target.card).suit)
    ? ADVANTAGE_BONUS : 0;
  damage += bonus;
  return { damage, bonus, target };
}

// The full settled outcome of an attack, computed before it happens, so
// the table can preview exactly what §8.4 will do (§16.5 acceptance).
export function attackPreview(state, sideKey, lane, guardChoiceLane = null) {
  const attacker = state.sides[sideKey].lanes[lane];
  const { damage, bonus, target } = attackDamage(state, sideKey, lane, guardChoiceLane);
  const preview = {
    damage, bonus, target, counter: 0, overflow: 0, heroDamage: 0,
    defenderShieldPops: false, attackerShieldPops: false,
    defenderHpAfter: null, attackerHpAfter: attacker.hp,
    defenderDies: false, attackerDies: false,
  };
  if (target.kind === 'hero') {
    preview.heroDamage = damage;
    return preview;
  }
  const defender = target.card;
  preview.counter = defender.atk;
  if (defender.shield && damage > 0) {
    preview.defenderShieldPops = true;
    preview.defenderHpAfter = defender.hp;
  } else {
    preview.defenderHpAfter = defender.hp - damage;
    preview.defenderDies = preview.defenderHpAfter <= 0;
    if ((defOf(attacker).keywords ?? []).includes('pierce')) {
      preview.overflow = Math.max(0, damage - defender.hp);
      preview.heroDamage = preview.overflow;
    }
  }
  if (attacker.shield && preview.counter > 0) {
    preview.attackerShieldPops = true;
  } else {
    preview.attackerHpAfter = attacker.hp - preview.counter;
    preview.attackerDies = preview.attackerHpAfter <= 0;
  }
  return preview;
}

export function canAttack(state, sideKey, lane) {
  const creature = state.sides[sideKey].lanes[lane];
  // Even a 0-attack creature may attack; it just deals 0 and eats the
  // counterattack (§8.1).
  return Boolean(creature && creature.ready && !creature.exhausted);
}

// One creature attacks down its lane. Combat is simultaneous (§8.4): the
// defender strikes back even if the attack kills it, Pierce overflow is
// measured against its pre-attack health, and a Shield negates the whole
// damage instance (so overflow through a shield is always 0).
export function attack(state, sideKey, lane, guardChoiceLane = null) {
  const side = state.sides[sideKey];
  const foeKey = otherSide(sideKey);
  const attacker = side.lanes[lane];
  const events = [];
  if (!canAttack(state, sideKey, lane)) return { ok: false, events };
  attacker.exhausted = true;
  const { damage, bonus, target } = attackDamage(state, sideKey, lane, guardChoiceLane);
  const attackerName = defOf(attacker).name;
  events.push({ type: 'attack', side: sideKey, lane, targetSide: foeKey, targetLane: target.lane, targetKind: target.kind });

  if (target.kind === 'hero') {
    damageHero(state, foeKey, damage, events, attackerName);
    side.damageDealt += damage;
    pushLog(state, `${attackerName} strikes ${state.sides[foeKey].name} for ${damage}.`);
  } else {
    const defender = target.card;
    const defenderName = defOf(defender).name;
    const hpBefore = defender.hp;
    const landed = damageCreature(state, foeKey, target.lane, damage, events, attackerName);
    pushLog(
      state,
      `${attackerName} hits ${defenderName} for ${damage}${bonus ? ' (suit advantage +2)' : ''}${target.kind === 'guard' ? ' — Guard intercepts!' : '.'}`,
    );
    if ((defOf(attacker).keywords ?? []).includes('pierce') && landed > hpBefore) {
      const overflow = landed - hpBefore;
      damageHero(state, foeKey, overflow, events, attackerName);
      side.damageDealt += overflow;
      pushLog(state, `Pierce carries ${overflow} through to ${state.sides[foeKey].name}.`);
    }
    // Simultaneous settlement: the counterattack lands even if the
    // defender died to the attack.
    if (defender.atk > 0) {
      damageCreature(state, sideKey, lane, defender.atk, events, defenderName);
      pushLog(state, `${defenderName} strikes back for ${defender.atk}.`);
    }
  }
  sweepDeaths(state, events);
  checkWinner(state);
  return { ok: true, events };
}

// The player's one mulligan (§1): return any chosen subset of the opening
// hand, reshuffle, draw that many back. The Warden never mulligans.
export function mulligan(state, sideKey, indices = null) {
  const side = state.sides[sideKey];
  if (sideKey !== 'player' || state.mulliganUsed || side.cardsPlayed > 0 || state.turn > 1) {
    return false;
  }
  const chosen = indices === null
    ? side.hand.map((_, i) => i)
    : [...new Set(indices)].filter((i) => i >= 0 && i < side.hand.length);
  state.mulliganUsed = true;
  const returned = chosen.sort((a, b) => b - a).map((i) => side.hand.splice(i, 1)[0]);
  side.deck.push(...returned);
  for (let i = side.deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(state.rng() * (i + 1));
    [side.deck[i], side.deck[j]] = [side.deck[j], side.deck[i]];
  }
  for (let i = 0; i < returned.length; i += 1) side.hand.push(side.deck.pop());
  pushLog(state, returned.length
    ? `You return ${returned.length} card${returned.length > 1 ? 's' : ''} and draw anew. The Warden: “You first, or I first?”`
    : 'You keep your opening hand.');
  return true;
}
