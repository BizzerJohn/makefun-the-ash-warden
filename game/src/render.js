// The Ash Warden — rendering the table. The whole dynamic surface (heroes,
// hands, lanes, log) is rebuilt from state after every action; effects and
// spawn/lunge animations are layered on top by main.js using card uids.

import { LANES, SUITS, cardText } from './cards.js';
import { cardArtSvg, heroPortraitSvg, suitGlyphSvg } from './art.js';
import { attackDamage, attackPreview, canAfford, canAttack, defOf } from './rules.js';
import { wardenIntent } from './ai.js';

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

// One card face. size: 'hand' | 'board' | 'mini' | 'showcase'.
export function cardHtml(card, { size = 'hand', classes = '', keyHint = null, damagePreview = null } = {}) {
  const def = defOf(card);
  const suit = SUITS[def.suit];
  const badges = [];
  if (card.shield) badges.push('<span class="badge shield-badge">Shield</span>');
  if (card.resonated) badges.push('<span class="badge resonance-badge">Resonance</span>');
  const stats = def.kind === 'creature'
    ? `<div class="stat-orb atk" title="Attack">${card.atk}</div>
       <div class="stat-orb hp ${card.hp < card.maxHp ? 'hurt' : ''}" title="Health">${card.hp}</div>`
    : '<div class="spell-mark">RELIC SPELL</div>';
  return `
  <article class="card ${size} ${classes}" data-uid="${card.uid}" data-def="${def.id}"${damagePreview !== null ? ` data-damage="-${damagePreview}"` : ''}
      style="--suit:${suit.color};--suit-deep:${suit.deep}"
      aria-label="${escapeHtml(def.name)}, cost ${def.cost}, ${escapeHtml(cardText(def))}">
    <div class="card-banner">
      <div class="cost-gem"><span>${def.cost}</span></div>
      <div class="card-name">${escapeHtml(def.name)}</div>
      <div class="suit-badge" title="${suit.name}">${suitGlyphSvg(suit.glyph)}</div>
    </div>
    <div class="card-art-wrap">${cardArtSvg(def)}</div>
    <div class="card-text">${escapeHtml(cardText(def) || '—')}</div>
    <div class="card-flavour">${escapeHtml(def.flavour ?? '')}</div>
    ${badges.length ? `<div class="card-badges">${badges.join('')}</div>` : ''}
    ${keyHint !== null ? `<div class="key-hint">${keyHint}</div>` : ''}
    ${stats}
  </article>`;
}

function emberPips(side) {
  let pips = '';
  for (let i = 0; i < Math.max(side.maxEmber, 1); i += 1) {
    pips += `<span class="ember-pip ${i < side.ember ? 'lit' : ''}"></span>`;
  }
  return `<div class="ember-row">${pips}<span class="ember-label">${side.ember}/${side.maxEmber} Ember</span></div>`;
}

export function heroPanelHtml(state, sideKey, { targeted = false } = {}) {
  const side = state.sides[sideKey];
  const hpPercent = Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100));
  return `
    <div class="portrait-wrap">${heroPortraitSvg(sideKey)}</div>
    <div class="hero-info">
      <div class="hero-name">${escapeHtml(side.name)}</div>
      <div class="hero-title">${escapeHtml(side.title)}</div>
      <div class="hero-hp"><span class="heart">♥</span><span class="hp-number">${side.hp}</span><span class="hp-max">/ ${side.maxHp} HP</span></div>
      <div class="hp-bar"><div class="hp-bar-fill" style="width:${hpPercent}%"></div></div>
      ${emberPips(side)}
      <div class="deck-count" title="Discard: ${escapeHtml(side.discard.map((c) => defOf(c).name).join(', ') || 'empty')}">Deck ${side.deck.length} · Hand ${side.hand.length} · Discard ${side.discard.length}${targeted ? ' · <strong>click to strike!</strong>' : ''}</div>
    </div>`;
}

function laneHtml(state, laneIndex, ui) {
  const lane = LANES[laneIndex];
  const suit = SUITS[lane.suit];
  const foe = state.sides.ai.lanes[laneIndex];
  const yours = state.sides.player.lanes[laneIndex];

  const selectedCard = ui.selectedHandIndex !== null
    ? state.sides.player.hand[ui.selectedHandIndex] : null;
  const placingCreature = selectedCard && defOf(selectedCard).kind === 'creature';
  const playableLane = placingCreature && !yours && ui.phase === 'player' && !ui.busy;
  const resonance = playableLane && defOf(selectedCard).suit === lane.suit;

  let foeSlot;
  if (foe) {
    const preview = ui.selectedLane !== null ? attackDamage(state, 'player', ui.selectedLane) : null;
    const targeted = preview !== null && preview.target.card?.uid === foe.uid;
    foeSlot = cardHtml(foe, {
      size: 'board',
      damagePreview: targeted ? preview.damage : null,
      classes: `${foe.exhausted ? 'exhausted' : ''} ${targeted ? 'targeted' : ''} ${ui.spawnedUid === foe.uid ? 'spawned' : ''}`,
    });
  } else {
    foeSlot = `<div class="slot-empty foe">${suitGlyphSvg(suit.glyph)}</div>`;
  }

  let yourSlot;
  if (yours) {
    const ready = ui.phase === 'player' && !ui.busy && canAttack(state, 'player', laneIndex);
    yourSlot = cardHtml(yours, {
      size: 'board',
      classes: [
        yours.exhausted ? 'exhausted' : '',
        ready ? 'ready-now' : '',
        ui.selectedLane === laneIndex ? 'selected-attacker' : '',
        ui.guardChoice && ui.guardChoice.guards.includes(laneIndex) ? 'guard-choice' : '',
        ui.spawnedUid === yours.uid ? 'spawned' : '',
      ].join(' '),
    });
  } else {
    yourSlot = `<div class="slot-empty yours" data-lane="${laneIndex}">${suitGlyphSvg(suit.glyph)}<span>${playableLane ? 'Play here' : ''}</span></div>`;
  }

  return `
  <div class="lane ${playableLane ? 'playable' : ''}" data-lane="${laneIndex}" style="--lane-color:${suit.color}">
    <div class="lane-slot foe-slot">${foeSlot}</div>
    <div class="lane-header">${suitGlyphSvg(suit.glyph)} ${lane.name}</div>
    <div class="lane-slot your-slot">${yourSlot}</div>
    ${resonance ? '<div class="resonance-hint">Resonance +1/+1 here</div>' : ''}
  </div>`;
}

// Rebuilds every dynamic part of the table from state + UI selection.
export function renderTable(state, ui, els) {
  const heroTargeted = ui.selectedLane !== null
    && attackDamage(state, 'player', ui.selectedLane).target.kind === 'hero';
  els.wardenPanel.innerHTML = heroPanelHtml(state, 'ai', { targeted: heroTargeted });
  els.wardenPanel.classList.toggle('targeted', heroTargeted);
  els.playerPanel.innerHTML = heroPanelHtml(state, 'player');

  els.wardenHand.innerHTML = state.sides.ai.hand
    .map((card) => cardHtml(card, { size: 'mini' }))
    .join('') || '<div class="slot-empty" style="height:118px;width:88px">No cards</div>';

  els.playerHand.innerHTML = state.sides.player.hand.map((card, index) => {
    const affordable = canAfford(state, 'player', card);
    const playable = ui.phase === 'player' && !ui.busy && affordable
      && (defOf(card).kind === 'spell' || state.sides.player.lanes.some((c) => !c));
    return cardHtml(card, {
      size: 'hand',
      keyHint: index + 1,
      classes: [
        affordable || ui.mulliganMode ? '' : 'unaffordable',
        playable && !ui.mulliganMode ? 'playable' : '',
        ui.selectedHandIndex === index ? 'selected' : '',
        ui.mulliganMode && ui.mulliganSelection.has(index) ? 'mulligan-picked' : '',
      ].join(' '),
    });
  }).join('');

  els.lanes.innerHTML = [0, 1, 2].map((lane) => laneHtml(state, lane, ui)).join('');

  els.intentText.innerHTML = intentHtml(state);
  els.battleLog.innerHTML = state.log.slice(-9)
    .map((line) => `<li>${escapeHtml(line)}</li>`).join('');

  const yourTurn = state.phase === 'player';
  els.turnIndicator.textContent = state.phase === 'over'
    ? 'The duel is decided'
    : `Turn ${state.turn} — ${yourTurn ? 'Your move' : "Warden's move"}`;
  els.turnIndicator.classList.toggle('foe-turn', !yourTurn && state.phase !== 'over');

  els.endTurnButton.disabled = !(yourTurn && !ui.busy);
  const noMoves = yourTurn && !ui.busy && !hasAnyMove(state);
  els.endTurnButton.classList.toggle('pulse', noMoves);

  const selected = ui.selectedHandIndex !== null ? state.sides.player.hand[ui.selectedHandIndex] : null;
  const casting = selected && defOf(selected).kind === 'spell';
  els.castButton.classList.toggle('hidden', !casting);
  if (casting) els.castButton.textContent = `Cast ${defOf(selected).name} (${defOf(selected).cost} Ember)`;
  els.mulliganButton.classList.toggle(
    'hidden',
    !(yourTurn && !state.mulliganUsed && state.turn === 1
      && state.sides.player.cardsPlayed === 0),
  );
  els.mulliganButton.textContent = ui.mulliganMode
    ? `Redraw ${ui.mulliganSelection.size} picked card${ui.mulliganSelection.size === 1 ? '' : 's'}`
    : 'Mulligan: pick cards to redraw';
  els.actionHint.textContent = actionHint(state, ui);
}

// Intent panel (§14): next turn's Ember, the playable cards by threat,
// and the max hero damage if the player passes — Nightmare hides the
// threat number, Story adds a plain-language warning.
function intentHtml(state) {
  const intent = wardenIntent(state);
  const list = intent.playable.length
    ? intent.playable.map((card) => `<li><span class="intent-cost">${card.cost}</span> ${escapeHtml(card.name)}${card.atk !== null ? ` <span class="intent-stats">${card.atk}/${card.hp}</span>` : ''}</li>`).join('')
    : '<li class="intent-none">Nothing it can afford.</li>';
  let threatLine = '';
  if (intent.threat !== null) {
    const lethal = intent.threat >= state.sides.player.hp && intent.threat > 0;
    threatLine = `<div class="intent-threat ${lethal ? 'lethal' : ''}">If you pass: up to <strong>${intent.threat}</strong> damage${lethal ? ' — LETHAL' : ''}</div>`;
    if (intent.mode === 'full') {
      threatLine += `<div class="intent-note">${lethal
        ? '⚠ Answer its board or heal, or this ends next turn.'
        : 'Its whole hand is on the table — count the big ones.'}</div>`;
    }
  }
  return `<div class="intent-ember">Next turn: <strong>${intent.nextEmber} Ember</strong></div>
    <ul class="intent-list">${list}</ul>${threatLine}`;
}

export function hasAnyMove(state) {
  const player = state.sides.player;
  const canPlay = player.hand.some((card) => canAfford(state, 'player', card)
    && (defOf(card).kind === 'spell' || player.lanes.some((c) => !c)));
  const canSwing = [0, 1, 2].some((lane) => canAttack(state, 'player', lane));
  return canPlay || canSwing;
}

function actionHint(state, ui) {
  if (ui.guardChoice) return 'A Guard must intercept — click which of your Guards takes the hit.';
  if (ui.mulliganMode) return 'Click the cards to return, then press Redraw. Esc keeps this hand.';
  if (state.phase === 'ai') return 'The Warden is moving… watch its hand.';
  if (state.phase === 'over') return 'The duel is decided.';
  if (ui.busy) return '…';
  if (ui.selectedLane !== null) {
    // Full settled-outcome preview (§16.5): damage, suit bonus, shield,
    // counterattack, pierce overflow and who dies — before committing.
    const p = attackPreview(state, 'player', ui.selectedLane);
    const attacker = state.sides.player.lanes[ui.selectedLane];
    if (p.target.kind === 'hero') {
      return `${defOf(attacker).name} strikes the Warden for ${p.damage} (→ ${Math.max(0, state.sides.ai.hp - p.damage)} HP). Click its portrait.`;
    }
    const defender = p.target.card;
    const parts = [
      `${p.damage} damage${p.bonus ? ' (+2 suit)' : ''} to ${defOf(defender).name}`,
      p.defenderShieldPops ? 'shield negates it' : p.defenderDies ? 'it dies' : `→ ${p.defenderHpAfter} HP`,
      `counter ${p.counter}${p.attackerShieldPops ? ' (your shield negates)' : p.attackerDies ? ' — your creature dies' : ` → yours at ${p.attackerHpAfter} HP`}`,
    ];
    if (p.overflow) parts.push(`Pierce ${p.overflow} to the Warden`);
    const redirect = p.target.kind === 'guard' ? 'Guard intercepts: ' : '';
    return `${redirect}${parts.join(' · ')}. Click to attack.`;
  }
  if (ui.selectedHandIndex !== null) {
    const card = state.sides.player.hand[ui.selectedHandIndex];
    if (card && defOf(card).kind === 'spell') return 'Press Cast (or Enter) to unleash the relic.';
    if (card) return `Choose a lane for ${defOf(card).name} — matching its suit grants Resonance.`;
  }
  if (!hasAnyMove(state)) return 'No moves left — end your turn.';
  return 'Pick a glowing card, then a lane. Green-rimmed creatures can attack.';
}

export function suitCycleHtml() {
  const part = (suit) => `<span class="${suit}">${suitGlyphSvg(SUITS[suit].glyph)}${SUITS[suit].name}</span>`;
  return `${part('flame')}<span class="beats">burns</span>${part('briar')}<span class="beats">drinks</span>${part('tide')}<span class="beats">drowns</span>${part('flame')}`;
}

export function endStatsHtml(state) {
  const player = state.sides.player;
  const ai = state.sides.ai;
  const box = (value, label) => `<div class="stat-box"><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`;
  return [
    box(state.turn, 'Turns fought'),
    box(player.damageDealt, 'Damage you dealt'),
    box(player.cardsPlayed, 'Cards you played'),
    box(`${Math.max(0, player.hp)} – ${Math.max(0, ai.hp)}`, 'Final HP · you – Warden'),
  ].join('');
}
