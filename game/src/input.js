// Keyboard input: one keypress is one turn. Arrows and WASD move, '.' waits,
// T brandishes the torch at a close wolf or snake, Space starts, R restarts,
// P pauses. One-shot presses are queued as flags and taken once by the loop,
// so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_TORCH = 8;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  Period: 'wait', Numpad5: 'wait',
};

export function createInput(target) {
  let queued = null; // {dx,dy} | 'wait' | null — one move waiting for the loop
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyT' && !event.repeat) { actions |= ACTION_TORCH; event.preventDefault(); return; }
    if (event.code === 'KeyR' && !event.repeat) { actions |= ACTION_RESTART; event.preventDefault(); return; }
    if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) { actions |= ACTION_CONFIRM; event.preventDefault(); return; }
    if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) { actions |= ACTION_PAUSE; event.preventDefault(); return; }
    const move = MOVES[event.code];
    if (move === undefined) return;
    event.preventDefault();
    if (event.repeat) return;
    queued = move === 'wait' ? { wait: true } : { dx: move[0], dy: move[1] };
  });
  window.addEventListener('blur', () => { queued = null; });
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });

  return {
    takeMove() { const m = queued; queued = null; return m; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
