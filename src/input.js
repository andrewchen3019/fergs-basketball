// Keyboard + mouse state shared by all game modes.
export const input = {
  keys: new Set(),
  pressed: new Set(), // keys pressed since last frame
  mouseDX: 0,
  mouseDY: 0,
  dragging: false,
  firing: false, // left button held while the mouse is locked
  raising: false, // the same with the right button
  wheel: 0,
  clicks: [], // {x, y} in normalized device coords
  mouse: null, // where the pointer is, in the same way; null before it has moved
  pointerLocked: false,
  grabs: () => false, // would a click lock the mouse now? Then it is not meant for the court (main.js)
  stick: { x: 0, y: 0 }, // the thumb stick (touch.js): right and up are 1

  down(code) { return this.keys.has(code); },
  // the way the player steers, from -1 to 1: to the right, and ahead
  get right() { return this.stick.x || (this.down('KeyD') || this.down('ArrowRight')) - (this.down('KeyA') || this.down('ArrowLeft')); },
  get ahead() { return this.stick.y || (this.down('KeyW') || this.down('ArrowUp')) - (this.down('KeyS') || this.down('ArrowDown')); },
  justPressed(code) { return this.pressed.has(code); },
  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.clicks.length = 0;
  },
};

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return; // the arrows move a slider, and letters are typed
    if (['Space', 'Slash', 'Quote', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!input.keys.has(e.code)) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); input.raising = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) { input.raising = input.pointerLocked; return; }
    input.dragging = true;
    if (e.button === 0) { input.firing = input.pointerLocked; if (input.pointerLocked) input.clicks.push({ x: 0, y: 0 }); /* where he looks */ else if (!input.grabs()) input.clicks.push({ x: (e.clientX / window.innerWidth) * 2 - 1, y: -(e.clientY / window.innerHeight) * 2 + 1 }); } // the press that locks the mouse isn't a shot
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) { input.raising = false; return; }
    input.dragging = false;
    input.firing = false;
  });
  window.addEventListener('mousemove', (e) => {
    input.mouse = e.target === canvas ? { x: (e.clientX / window.innerWidth) * 2 - 1, y: -(e.clientY / window.innerHeight) * 2 + 1 } : null;
    if (input.pointerLocked || input.dragging) {
      input.mouseDX += e.movementX;
      input.mouseDY += e.movementY;
    }
  });
  canvas.addEventListener('wheel', (e) => { input.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    input.pointerLocked = document.pointerLockElement === canvas;
    if (!input.pointerLocked) input.firing = input.raising = false;
  });
}
