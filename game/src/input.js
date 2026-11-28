// Keyboard and mouse. Held keys walk and jump; the mouse aims at a cell; left click digs and right
// click places; 1 to 3 pick the block; G flips gravity and M mutes. One-shot presses (start, pause,
// flip, mute) are queued as bit flags and taken once by the loop. Pointer positions are mapped
// through the letterboxing the canvas gets from object-fit: contain.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLIP = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false };
  let actions = 0;
  let slot = -1;

  function aim(event) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / view.width, box.height / view.height) || 1;
    const left = (box.width - view.width * scale) / 2;
    const top = (box.height - view.height * scale) / 2;
    mouse.x = (event.clientX - box.left - left) / scale;
    mouse.y = (event.clientY - box.top - top) / scale;
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'Enter'].includes(event.code) && !event.repeat) actions |= ACTION_CONFIRM;
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    if (event.code === 'KeyG' && !event.repeat) actions |= ACTION_FLIP;
    if (event.code === 'KeyM' && !event.repeat) actions |= ACTION_MUTE;
    if (/^Digit[1-3]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', (event) => {
    aim(event);
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeClicks() {
      const clicks = { dig: mouse.dig, place: mouse.place };
      mouse.dig = false;
      mouse.place = false;
      return clicks;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
