// The Ash Warden — boot and duel flow. Owns the screens (title, table,
// help, victory/defeat), the turn loop against the Ash Warden, and turning
// rule events into animation, sound and floating numbers on the table.

import { CARD_BY_ID } from './cards.js';
import { suitGlyphSvg } from './art.js';
import { beginTurn, checkWinner, createGame, makeCardInstance, pushLog } from './state.js';
import { attack, attackDamage, canAfford, canAttack, castSpell, defOf, guardLanes, mulligan, playCreature } from './rules.js';
import { chooseAiAction } from './ai.js';
import { cardHtml, endStatsHtml, renderTable, suitCycleHtml } from './render.js';
import { ambientEmbers, emberBurst, floatText, shakeStage, showBanner, stagePoint } from './effects.js';
import { isMuted, sfx, toggleMute } from './sound.js';
import { bindKeyboard, bindTableInput, fitStageToWindow } from './input.js';

const els = {
  stage: document.getElementById('stage'),
  ambient: document.getElementById('ambient'),
  effects: document.getElementById('effects-layer'),
  status: document.getElementById('status'),
  titleScreen: document.getElementById('title-screen'),
  tableScreen: document.getElementById('table-screen'),
  helpScreen: document.getElementById('help-screen'),
  endScreen: document.getElementById('end-screen'),
  titleFan: document.getElementById('title-fan'),
  brandMark: document.getElementById('brand-mark'),
  turnIndicator: document.getElementById('turn-indicator'),
  wardenPanel: document.getElementById('warden-panel'),
  playerPanel: document.getElementById('player-panel'),
  wardenHand: document.getElementById('warden-hand'),
  playerHand: document.getElementById('player-hand'),
  lanes: document.getElementById('lanes'),
  intentText: document.getElementById('intent-text'),
  battleLog: document.getElementById('battle-log'),
  suitCycle: document.getElementById('suit-cycle'),
  actionHint: document.getElementById('action-hint'),
  castButton: document.getElementById('cast-button'),
  mulliganButton: document.getElementById('mulligan-button'),
  endTurnButton: document.getElementById('end-turn-button'),
  endTitle: document.getElementById('end-title'),
  endBlurb: document.getElementById('end-blurb'),
  endStats: document.getElementById('end-stats'),
  soundButton: document.getElementById('sound-button'),
};

const params = new URLSearchParams(location.search);
let difficulty = 'duel';
let state = null;
const ui = {
  selectedHandIndex: null, selectedLane: null, busy: false, spawnedUid: null,
  phase: 'title', mulliganMode: false, mulliganSelection: new Set(),
  guardChoice: null, // { lane, guards, resolve } while the player picks a Guard
  wardenHurtLineSaid: false,
};
let helpReturnTo = 'title';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function announce(text) {
  els.status.textContent = text;
}

function showScreen(name) {
  ui.phase = name;
  els.titleScreen.classList.toggle('hidden', name !== 'title');
  els.tableScreen.classList.toggle('hidden', !(name === 'player' || name === 'ai' || name === 'over'));
  els.endScreen.classList.toggle('hidden', name !== 'over');
  if (name !== 'help') els.helpScreen.classList.add('hidden');
}

function render() {
  if (!state) return;
  ui.phase = state.phase;
  renderTable(state, ui, els);
}

function elementForUid(uid) {
  return els.stage.querySelector(`.card[data-uid="${uid}"]`);
}

function heroElement(sideKey) {
  return sideKey === 'ai' ? els.wardenPanel : els.playerPanel;
}

// Turns rule events into floating numbers, bursts and sound, positioned on
// the elements the re-render just produced.
function playEventEffects(events) {
  for (const event of events) {
    if (event.type === 'damage' || event.type === 'shield-pop' || event.type === 'death') {
      const el = elementForUid(event.uid);
      if (el) {
        const point = stagePoint(el, els.stage);
        if (event.type === 'damage') {
          floatText(els.effects, point.x, point.y - 30, `-${event.amount}`);
          el.classList.add('hit-flash');
          emberBurst(els.effects, point.x, point.y, '#ff9a52', 10);
          sfx.hurt();
        } else if (event.type === 'shield-pop') {
          floatText(els.effects, point.x, point.y - 34, 'SHIELD!', 'shield');
          sfx.shield();
        } else {
          emberBurst(els.effects, point.x, point.y, '#cbb27a', 22);
          floatText(els.effects, point.x, point.y - 20, event.name, 'info');
          sfx.death();
        }
      }
    } else if (event.type === 'hero-damage') {
      const panel = heroElement(event.side);
      panel.classList.remove('hero-hit');
      void panel.offsetWidth;
      panel.classList.add('hero-hit');
      const point = stagePoint(panel, els.stage);
      floatText(els.effects, point.x + 40, point.y - 16, `-${event.amount}`);
      emberBurst(els.effects, point.x, point.y, '#ff5147', 18);
      shakeStage(els.stage, event.side === 'player' ? 1.15 : 0.8);
      sfx.hurt();
    } else if (event.type === 'heal') {
      const point = stagePoint(heroElement(event.side), els.stage);
      floatText(els.effects, point.x + 40, point.y - 16, `+${event.amount}`, 'heal');
      sfx.heal();
    } else if (event.type === 'fatigue') {
      const point = stagePoint(heroElement(event.side), els.stage);
      floatText(els.effects, point.x + 40, point.y - 16, `FATIGUE -${event.amount}`, 'info');
    } else if (event.type === 'play') {
      const el = elementForUid(event.uid);
      if (el) {
        const point = stagePoint(el, els.stage);
        emberBurst(els.effects, point.x, point.y + 40, event.resonated ? '#ffd98a' : '#ff9a52', event.resonated ? 20 : 10);
        if (event.resonated) floatText(els.effects, point.x, point.y - 66, 'RESONANCE +1/+1', 'info');
      }
      sfx.play();
    } else if (event.type === 'cast') {
      showBanner(els.effects, event.name.toUpperCase(), event.side === 'ai' ? 'foe' : '');
      sfx.cast();
    } else if (event.type === 'draw' && event.side === 'player') {
      sfx.draw();
    }
  }
}

async function finishIfOver() {
  if (!ui.wardenHurtLineSaid && state.sides.ai.hp > 0 && state.sides.ai.hp <= 5) {
    ui.wardenHurtLineSaid = true;
    pushLog(state, 'The Warden: “…That burns a little.”');
    render();
  }
  if (!state.winner) return false;
  ui.busy = true;
  ui.selectedHandIndex = null;
  ui.selectedLane = null;
  render();
  await wait(1150);
  const won = state.winner === 'player';
  els.endScreen.classList.toggle('defeat', !won);
  els.endTitle.textContent = won ? 'VICTORY' : 'DEFEAT';
  els.endBlurb.textContent = won
    ? 'It falls silent, and pushes the whole heap of embers across the table. “Take them. I have guarded long enough. Your turn.”'
    : '“I will shuffle the cards. The next one will look at my hand first, just like you.”';
  els.endStats.innerHTML = endStatsHtml(state);
  showScreen('over');
  els.tableScreen.classList.remove('hidden');
  if (won) {
    sfx.win();
    for (let i = 0; i < 5; i += 1) {
      emberBurst(els.effects, 240 + i * 200, 300 + (i % 2) * 90, '#ffd98a', 26);
    }
  } else {
    sfx.lose();
  }
  announce(won ? 'Victory! The Ash Warden is defeated.' : 'Defeat. The Ash Warden wins.');
  ui.busy = false;
  return true;
}

// ------------------------------------------------------------ player verbs
function selectHandCard(index) {
  if (!state || state.phase !== 'player' || ui.busy) return;
  const card = state.sides.player.hand[index];
  if (!card) return;
  if (ui.mulliganMode) {
    if (ui.mulliganSelection.has(index)) ui.mulliganSelection.delete(index);
    else ui.mulliganSelection.add(index);
    sfx.select();
    render();
    return;
  }
  if (!canAfford(state, 'player', card)) {
    sfx.error();
    announce(`Not enough Ember for ${defOf(card).name}.`);
    return;
  }
  ui.selectedLane = null;
  ui.selectedHandIndex = ui.selectedHandIndex === index ? null : index;
  sfx.select();
  render();
}

async function playSelectedToLane(lane) {
  if (ui.selectedHandIndex === null || ui.busy || state.phase !== 'player') return;
  const handIndex = ui.selectedHandIndex;
  const card = state.sides.player.hand[handIndex];
  if (!card || defOf(card).kind !== 'creature' || state.sides.player.lanes[lane]) {
    sfx.error();
    return;
  }
  ui.busy = true;
  ui.spawnedUid = card.uid;
  const playedCost = defOf(card).cost;
  const { ok, events } = playCreature(state, 'player', handIndex, lane);
  if (ok && playedCost >= 7) {
    pushLog(state, 'The Warden: “Seven fires. I counted them.”');
  }
  ui.selectedHandIndex = null;
  render();
  if (ok) playEventEffects(events);
  await wait(430);
  ui.spawnedUid = null;
  ui.busy = false;
  render();
  await finishIfOver();
}

async function castSelected() {
  if (ui.selectedHandIndex === null || ui.busy || state.phase !== 'player') return;
  ui.busy = true;
  const { ok, events } = castSpell(state, 'player', ui.selectedHandIndex);
  ui.selectedHandIndex = null;
  render();
  if (ok) playEventEffects(events);
  await wait(520);
  ui.busy = false;
  render();
  await finishIfOver();
}

async function playerAttack(lane) {
  if (ui.busy || state.phase !== 'player' || !canAttack(state, 'player', lane)) return;
  ui.busy = true;
  ui.selectedLane = null;
  const attackerEl = elementForUid(state.sides.player.lanes[lane].uid);
  if (attackerEl) attackerEl.classList.add('lunge-up');
  sfx.attack();
  await wait(300);
  const { events } = attack(state, 'player', lane);
  render();
  playEventEffects(events);
  await wait(480);
  ui.busy = false;
  render();
  await finishIfOver();
}

function selectAttacker(lane) {
  if (!state || state.phase !== 'player' || ui.busy) return;
  if (!canAttack(state, 'player', lane)) {
    const creature = state.sides.player.lanes[lane];
    if (creature) {
      sfx.error();
      announce(creature.exhausted
        ? `${defOf(creature).name} has already attacked this turn.`
        : `${defOf(creature).name} needs a turn to ready itself (Rush creatures attack at once).`);
    }
    return;
  }
  ui.selectedHandIndex = null;
  ui.selectedLane = ui.selectedLane === lane ? null : lane;
  sfx.select();
  render();
}

// ------------------------------------------------------------ Warden turn
async function runAiTurn() {
  state.phase = 'ai';
  ui.selectedHandIndex = null;
  ui.selectedLane = null;
  ui.busy = true;
  showBanner(els.effects, "WARDEN'S TURN", 'foe');
  render();
  await wait(820);
  const events = beginTurn(state, 'ai');
  render();
  playEventEffects(events);
  checkWinner(state);
  if (await finishIfOver()) return;

  for (let step = 0; step < 24; step += 1) {
    const action = chooseAiAction(state);
    if (!action || state.winner) break;
    if (action.kind === 'play') {
      const card = state.sides.ai.hand[action.handIndex];
      ui.spawnedUid = card.uid;
      const result = playCreature(state, 'ai', action.handIndex, action.lane);
      render();
      playEventEffects(result.events);
      await wait(640);
      ui.spawnedUid = null;
    } else if (action.kind === 'cast') {
      const result = castSpell(state, 'ai', action.handIndex);
      render();
      playEventEffects(result.events);
      await wait(720);
    } else if (action.kind === 'attack') {
      // Defender chooses the intercepting Guard (§8.3): with several
      // Guards up, pause and let the player pick; one Guard is automatic.
      let guardChoiceLane = null;
      const previewTarget = attackDamage(state, 'ai', action.lane).target;
      const playerGuards = guardLanes(state, 'player');
      if (previewTarget.kind === 'guard' && playerGuards.length > 1 && !params.has('autotest')) {
        guardChoiceLane = await new Promise((resolve) => {
          ui.guardChoice = { lane: action.lane, guards: playerGuards, resolve };
          render();
        });
        ui.guardChoice = null;
      }
      const attacker = state.sides.ai.lanes[action.lane];
      const attackerEl = attacker ? elementForUid(attacker.uid) : null;
      if (attackerEl) attackerEl.classList.add('lunge-down');
      sfx.attack();
      await wait(320);
      const result = attack(state, 'ai', action.lane, guardChoiceLane);
      render();
      playEventEffects(result.events);
      await wait(560);
    }
    render();
    if (state.winner) break;
  }
  ui.busy = false;
  if (await finishIfOver()) return;

  state.turn += 1;
  state.phase = 'player';
  const drawEvents = beginTurn(state, 'player');
  showBanner(els.effects, 'YOUR TURN');
  sfx.turn();
  render();
  playEventEffects(drawEvents);
  checkWinner(state);
  await finishIfOver();
}

async function endPlayerTurn() {
  if (!state || state.phase !== 'player' || ui.busy) return;
  ui.selectedHandIndex = null;
  ui.selectedLane = null;
  await runAiTurn();
}

// ------------------------------------------------------------ duel setup
function startDuel(seed) {
  state = createGame(seed, difficulty);
  ui.busy = false;
  ui.selectedHandIndex = null;
  ui.selectedLane = null;
  ui.spawnedUid = null;
  ui.mulliganMode = false;
  ui.mulliganSelection = new Set();
  ui.guardChoice = null;
  ui.wardenHurtLineSaid = false;
  showScreen('player');
  const events = beginTurn(state, 'player', { draw: false });
  render();
  playEventEffects(events);
  showBanner(els.effects, 'YOUR TURN');
  announce('The duel begins. The Warden\'s hand is face-up at the top of the table.');
}

function randomSeed() {
  return Math.floor(Math.random() * 1_000_000) + 1;
}

// ------------------------------------------------------------ shot staging
// ?shot=title|table|win|loss stages a real, deterministic moment of the
// game for screenshots (the same trick the kit starter uses). The state is
// built through the game's own constructors, then rendered normally.
function stageShot(kind) {
  difficulty = 'duel';
  state = createGame(7, 'duel');
  const { player, ai } = state.sides;
  const place = (side, defId, lane, tweak = {}) => {
    const card = makeCardInstance(defId);
    Object.assign(card, tweak);
    side.lanes[lane] = card;
    return card;
  };
  const hold = (side, defIds) => {
    side.hand = defIds.map(makeCardInstance);
  };

  if (kind === 'table' || kind === 'win' || kind === 'loss') {
    state.turn = 6;
    player.hp = 14; ai.hp = 11;
    player.maxEmber = 6; player.ember = 6;
    ai.maxEmber = 6; ai.ember = 1;
    player.cardsPlayed = 7; player.damageDealt = 9;
    place(ai, 'briar-treant', 0, { ready: true });
    place(ai, 'tideclaw', 1, { ready: true, resonated: true, atk: 3, hp: 6, maxHp: 6 });
    place(ai, 'thousandthorn-matriarch', 2, { ready: true, resonated: true, atk: 8, hp: 8, maxHp: 8 });
    place(player, 'cinder-colossus', 0, { ready: true, resonated: true, atk: 6, hp: 6, maxHp: 6 });
    place(player, 'tide-scribe', 1, { ready: true, resonated: true, atk: 3, hp: 4, maxHp: 4 });
    // Briar lane left open on the player's side: the Matriarch threatens
    // 8 to the hero next turn, which the intent panel must show.
    hold(player, ['flame-dragon', 'wildfire', 'veil-jelly', 'second-wind']);
    hold(ai, ['flame-dragon', 'second-wind', 'thornbud']);
    player.deck = player.deck.slice(0, 15);
    ai.deck = ai.deck.slice(0, 14);
    player.discard = ['cinder-hound', 'wick-lizard', 'overcharge'].map(makeCardInstance);
    ai.discard = ['tidelight-crab', 'barbvine'].map(makeCardInstance);
    state.log = [
      'Tideclaw claims the Tide Lane — Resonance +1/+1, shield raised.',
      'You play Cinder Colossus in the Flame Lane — Resonance +1/+1!',
      'Thousandthorn Matriarch claims the Briar Lane — Resonance +1/+1!',
      'Tide Scribe draws you a card in the Tide Lane.',
      'Ironbriar Beast falls in the Briar Lane.',
      'The Warden draws. Its hand is open — count the dragon.',
      'Your turn. Every lane is contested.',
    ];
    // Cinder Colossus selected against Briar Treant: Flame burns Briar,
    // so the preview reads -8 with Pierce overflow — a real decision.
    ui.selectedHandIndex = null;
    ui.selectedLane = 0;
    showScreen('player');
    render();
  }
  if (kind === 'win' || kind === 'loss') {
    ui.selectedHandIndex = null;
    ui.selectedLane = null;
    if (kind === 'win') {
      ai.hp = 0; player.hp = 9; player.damageDealt = 20; state.turn = 8;
      state.winner = 'player';
    } else {
      player.hp = 0; ai.hp = 6; state.turn = 9;
      state.winner = 'ai';
    }
    state.phase = 'over';
    render();
    const won = kind === 'win';
    els.endScreen.classList.toggle('defeat', !won);
    els.endTitle.textContent = won ? 'VICTORY' : 'DEFEAT';
    els.endBlurb.textContent = won
      ? 'It falls silent, and pushes the whole heap of embers across the table. “Take them. I have guarded long enough. Your turn.”'
      : '“I will shuffle the cards. The next one will look at my hand first, just like you.”';
    els.endStats.innerHTML = endStatsHtml(state);
    els.endScreen.classList.remove('hidden');
  }
}

// ------------------------------------------------------------ autotest
// ?autotest=1 plays a scripted duel through the real input handlers and
// writes the verdict into the status line, for headless verification.
async function runAutotest() {
  const steps = [];
  try {
    startDuel(42);
    steps.push(`start hp=${state.sides.player.hp}/${state.sides.ai.hp} hand=${state.sides.player.hand.length}`);
    // Play every affordable creature, then end turns, until the duel ends
    // or 30 turns pass — a full game through the real flow.
    for (let round = 0; round < 30 && !state.winner; round += 1) {
      let acted = true;
      let guard = 0;
      while (acted && guard < 12 && !state.winner) {
        acted = false;
        guard += 1;
        const hand = state.sides.player.hand;
        for (let i = 0; i < hand.length; i += 1) {
          const def = defOf(hand[i]);
          if (!canAfford(state, 'player', hand[i])) continue;
          if (def.kind === 'spell') {
            ui.selectedHandIndex = i;
            await castSelected();
            acted = true;
            break;
          }
          const lane = state.sides.player.lanes.findIndex((c) => !c);
          if (lane >= 0) {
            ui.selectedHandIndex = i;
            await playSelectedToLane(lane);
            acted = true;
            break;
          }
        }
        if (acted) continue;
        for (let lane = 0; lane < 3; lane += 1) {
          if (canAttack(state, 'player', lane)) {
            await playerAttack(lane);
            acted = true;
            break;
          }
        }
      }
      steps.push(`turn ${state.turn} hp=${state.sides.player.hp}/${state.sides.ai.hp}`);
      if (!state.winner) await endPlayerTurn();
    }
    steps.push(`winner=${state.winner} turns=${state.turn} log=${state.log.length}`);
    document.title = `AUTOTEST OK winner=${state.winner}`;
    announce(`AUTOTEST OK ${steps.join(' | ')}`);
  } catch (error) {
    document.title = 'AUTOTEST FAIL';
    announce(`AUTOTEST FAIL ${error.message} :: ${steps.join(' | ')}`);
  }
}

// ------------------------------------------------------------ wiring
function buildTitleFan() {
  const showcase = ['flame-dragon', 'abyssal-leviathan', 'thousandthorn-matriarch', 'cinder-colossus'];
  els.titleFan.innerHTML = showcase
    .map((id) => cardHtml(makeCardInstance(id), { size: 'showcase' }))
    .join('');
}

function init() {
  fitStageToWindow(els.stage);
  ambientEmbers(els.ambient);
  els.brandMark.innerHTML = suitGlyphSvg('flame');
  els.suitCycle.innerHTML = suitCycleHtml();
  buildTitleFan();

  document.querySelectorAll('.difficulty-button').forEach((button) => {
    button.addEventListener('click', () => {
      difficulty = button.dataset.difficulty;
      document.querySelectorAll('.difficulty-button')
        .forEach((b) => b.classList.toggle('selected', b === button));
      sfx.select();
    });
  });
  document.getElementById('start-button').addEventListener('click', () => {
    sfx.turn();
    startDuel(params.has('seed') ? Number(params.get('seed')) : randomSeed());
  });
  const openHelp = (from) => {
    helpReturnTo = from;
    els.helpScreen.classList.remove('hidden');
  };
  document.getElementById('title-help-button').addEventListener('click', () => openHelp('title'));
  document.getElementById('help-button').addEventListener('click', () => openHelp('table'));
  document.getElementById('help-close-button').addEventListener('click', () => {
    els.helpScreen.classList.add('hidden');
  });
  document.getElementById('quit-button').addEventListener('click', () => showScreen('title'));
  document.getElementById('rematch-button').addEventListener('click', () => startDuel(randomSeed()));
  document.getElementById('end-title-button').addEventListener('click', () => showScreen('title'));
  els.soundButton.addEventListener('click', () => {
    els.soundButton.textContent = `Sound: ${toggleMute() ? 'off' : 'on'}`;
  });

  bindTableInput(els, {
    onHandCard: selectHandCard,
    onYourCreature: (lane) => {
      if (ui.guardChoice && ui.guardChoice.guards.includes(lane)) {
        const { resolve } = ui.guardChoice;
        ui.guardChoice = null;
        sfx.select();
        resolve(lane);
        return;
      }
      selectAttacker(lane);
    },
    onFoeCreature: (lane) => {
      if (ui.selectedLane !== null) {
        const { target } = attackDamage(state, 'player', ui.selectedLane);
        if (target.lane === lane) playerAttack(ui.selectedLane);
        else { sfx.error(); announce('That creature is not in your attacker\'s lane.'); }
      }
    },
    onLane: (lane) => {
      if (ui.selectedHandIndex !== null) playSelectedToLane(lane);
      else if (ui.selectedLane === lane) playerAttack(lane);
    },
    onWardenHero: () => {
      if (ui.selectedLane !== null) {
        const { target } = attackDamage(state, 'player', ui.selectedLane);
        if (target.kind === 'hero') playerAttack(ui.selectedLane);
        else { sfx.error(); announce('A creature blocks that lane — strike it first.'); }
      }
    },
    onEndTurn: endPlayerTurn,
    onCast: castSelected,
    onMulligan: () => {
      if (!ui.mulliganMode) {
        ui.mulliganMode = true;
        ui.mulliganSelection = new Set();
        ui.selectedHandIndex = null;
        sfx.select();
        render();
        return;
      }
      const indices = [...ui.mulliganSelection];
      ui.mulliganMode = false;
      ui.mulliganSelection = new Set();
      if (mulligan(state, 'player', indices)) sfx.draw();
      render();
    },
  });

  bindKeyboard({
    onHandCard: selectHandCard,
    onLaneKey: (lane) => {
      if (!els.helpScreen.classList.contains('hidden')) return;
      if (ui.selectedHandIndex !== null) playSelectedToLane(lane);
      else if (state && state.phase === 'player') selectAttacker(lane);
    },
    onConfirm: () => {
      if (ui.selectedHandIndex !== null) castSelected();
      else if (ui.selectedLane !== null) playerAttack(ui.selectedLane);
    },
    onEndTurn: () => {
      if (state && state.phase === 'player') endPlayerTurn();
    },
    onCancel: () => {
      ui.selectedHandIndex = null;
      ui.selectedLane = null;
      ui.mulliganMode = false;
      ui.mulliganSelection = new Set();
      els.helpScreen.classList.add('hidden');
      render();
    },
    onHelp: () => {
      els.helpScreen.classList.toggle('hidden');
    },
    onMute: () => {
      els.soundButton.textContent = `Sound: ${toggleMute() ? 'off' : 'on'}`;
    },
  });

  const shot = params.get('shot');
  if (shot === 'table' || shot === 'win' || shot === 'loss') stageShot(shot);
  else showScreen('title');
  if (params.has('autotest')) runAutotest();

  // Exposed for headless verification and curious players in the console.
  window.__ashWarden = { get state() { return state; }, startDuel, CARD_BY_ID };
}

init();
