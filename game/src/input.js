// Job: keyboard and mouse for PHASEWELL. Held keys walk, jump and dig; the pointer aims at a voxel,
// left click mines, right click places; digits 1-0 pick the first ten hotbar slots and '-' / '=' pick
// prism and beacon (11 and 12). Enter or Space confirms, M mutes, R restarts. One-shot presses are
// queued and consumed once per frame.

export function createInput(canvas) {
  const held = new Set();
  const pointer = { x: 0, y: 0 };
  let placeQueued = false;
  let digHeld = false;
  let confirmQueued = false;
  let muteQueued = false;
  let restartQueued = false;
  let slotQueued = -1;

  function aim(event) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / canvas.width, box.height / canvas.height) || 1;
    const left = (box.width - canvas.width * scale) / 2;
    const top = (box.height - canvas.height * scale) / 2;
    pointer.x = (event.clientX - box.left - left) / scale;
    pointer.y = (event.clientY - box.top - top) / scale;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      held.add(event.code);
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter') confirmQueued = true;
    if (event.code === 'KeyM') muteQueued = true;
    if (event.code === 'KeyR') restartQueued = true;

    const digit = /^Digit([0-9])$/.exec(event.code);
    if (digit) slotQueued = (Number(digit[1]) + 9) % 10;
    if (event.code === 'Minus' || event.code === 'NumpadSubtract') slotQueued = 10;
    if (event.code === 'Equal' || event.code === 'NumpadAdd') slotQueued = 11;

    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });

  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    digHeld = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', (event) => {
    aim(event);
    if (event.button === 0) digHeld = true;
    if (event.button === 2) placeQueued = true;
    confirmQueued = true;
    canvas.setPointerCapture?.(event.pointerId);
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) digHeld = false;
  });

  pointer.x = canvas.width / 2;
  pointer.y = canvas.height / 2;

  return {
    pointer,
    read() {
      const jumpHeld = held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
      const state = {
        left: held.has('KeyA') || held.has('ArrowLeft'),
        right: held.has('KeyD') || held.has('ArrowRight'),
        jump: jumpHeld,
        jumpHeld,
        down: held.has('KeyS') || held.has('ArrowDown'),
        dig: digHeld,
        place: placeQueued,
        slot: slotQueued,
        mx: pointer.x,
        my: pointer.y,
      };
      placeQueued = false;
      slotQueued = -1;
      return state;
    },
    takeConfirm() {
      const value = confirmQueued;
      confirmQueued = false;
      return value;
    },
    takeMute() {
      const value = muteQueued;
      muteQueued = false;
      return value;
    },
    takeRestart() {
      const value = restartQueued;
      restartQueued = false;
      return value;
    },
    clearPointer() {
      pointer.x = canvas.width / 2;
      pointer.y = canvas.height / 2;
    },
  };
}
