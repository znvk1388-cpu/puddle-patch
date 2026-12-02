// Pointer and keyboard input. The pointer position is tracked continuously (the tool in
// hand follows it), clicks are queued in logical field coordinates for the frame loop
// to consume, and keys 1-6 select tools while Enter confirms (start / restart).

export function createInput(canvas, toLogical) {
  const input = {
    pointerX: 860,
    pointerY: 300,
    clicks: [],
    toolPressed: null,
    confirmPressed: false,
  };

  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.clicks.push(point);
    input.confirmPressed = true;
  });
  window.addEventListener('keydown', (event) => {
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 6) input.toolPressed = n;
    } else if (event.code === 'Enter' || event.code === 'Space') {
      input.confirmPressed = true;
      event.preventDefault();
    }
  });

  /** Per-frame reads are consumed once the frame has handled them. */
  input.endFrame = () => {
    input.clicks.length = 0;
    input.toolPressed = null;
    input.confirmPressed = false;
  };
  return input;
}
