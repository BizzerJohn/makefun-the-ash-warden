// The Ash Warden — input. Mouse clicks are resolved by walking up from the
// clicked element to the card, lane or hero it belongs to; the keyboard
// mirrors the same verbs (1-7 pick a card, Q/W/E choose a lane, Enter
// confirms, Space ends the turn) so the duel is fully playable either way.

export function bindTableInput(els, handlers) {
  els.playerHand.addEventListener('click', (event) => {
    const cardEl = event.target.closest('.card');
    if (!cardEl) return;
    const index = [...els.playerHand.querySelectorAll('.card')].indexOf(cardEl);
    if (index >= 0) handlers.onHandCard(index);
  });

  els.lanes.addEventListener('click', (event) => {
    const laneEl = event.target.closest('.lane');
    if (!laneEl) return;
    const lane = Number(laneEl.dataset.lane);
    const cardEl = event.target.closest('.card');
    const inFoeSlot = Boolean(event.target.closest('.foe-slot'));
    const inYourSlot = Boolean(event.target.closest('.your-slot'));
    if (cardEl && inYourSlot) handlers.onYourCreature(lane);
    else if (cardEl && inFoeSlot) handlers.onFoeCreature(lane);
    else handlers.onLane(lane);
  });

  els.wardenPanel.addEventListener('click', () => handlers.onWardenHero());
  els.endTurnButton.addEventListener('click', () => handlers.onEndTurn());
  els.castButton.addEventListener('click', () => handlers.onCast());
  els.mulliganButton.addEventListener('click', () => handlers.onMulligan());
}

export function bindKeyboard(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '7') handlers.onHandCard(Number(key) - 1);
    else if (key === 'q') handlers.onLaneKey(0);
    else if (key === 'w') handlers.onLaneKey(1);
    else if (key === 'e') handlers.onLaneKey(2);
    else if (key === 'enter') handlers.onConfirm();
    else if (key === ' ') { event.preventDefault(); handlers.onEndTurn(); }
    else if (key === 'escape') handlers.onCancel();
    else if (key === 'h') handlers.onHelp();
    else if (key === 'm') handlers.onMute();
  });
}

// Keeps the fixed 1280x720 stage fitted to the window, letterboxed.
export function fitStageToWindow(stage) {
  const fit = () => {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.setProperty('--stage-scale', String(scale));
    stage.style.transform = `scale(${scale})`;
  };
  window.addEventListener('resize', fit);
  fit();
}
