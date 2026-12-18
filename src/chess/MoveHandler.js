// O arraste de uma peça tem prioridade sobre a rotação da câmera.
export function createMoveHandler(canvas, scene, { canDrag, onSquare, onDragStart, onDrop, onFocusSquare }) {
  let gesture = null;
  let keyboardSquare = 'e2';
  const distance = (event) => Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y);

  function down(event) {
    if (event.button !== 0 || gesture) return;
    const square = scene.pick(event.clientX, event.clientY);
    const own = Boolean(square && canDrag(square));
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, square, own, dragging: false };
    if (own) {
      event.preventDefault();
      event.stopImmediatePropagation();
      canvas.setPointerCapture(event.pointerId);
    }
  }

  function move(event) {
    if (!gesture || gesture.id !== event.pointerId || !gesture.own) return;
    if (!gesture.dragging && distance(event) > 6) {
      gesture.dragging = true;
      onDragStart(gesture.square);
    }
    if (gesture.dragging) scene.preview(gesture.square, scene.project(event.clientX, event.clientY));
  }

  function up(event) {
    if (!gesture || gesture.id !== event.pointerId) return;
    const current = gesture;
    const moved = distance(event) > 6;
    gesture = null;
    if (current.own && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (current.dragging) {
      scene.restore(current.square);
      const point = scene.project(event.clientX, event.clientY);
      const target = point && scene.positionSquare(point.x, point.z);
      onDrop(current.square, target);
    } else if (!moved && current.square) {
      onSquare(current.square);
    }
  }

  function cancel() {
    if (gesture?.dragging) scene.restore(gesture.square);
    gesture = null;
  }

  function keydown(event) {
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (event.key in offsets) {
      event.preventDefault();
      const [dx, dy] = offsets[event.key];
      const file = Math.max(0, Math.min(7, keyboardSquare.charCodeAt(0) - 97 + dx));
      const rank = Math.max(1, Math.min(8, Number(keyboardSquare[1]) + dy));
      keyboardSquare = 'abcdefgh'[file] + rank;
      onFocusSquare(keyboardSquare);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSquare(keyboardSquare);
    } else if (event.key === 'Escape') {
      onFocusSquare(null);
      onSquare(null);
    }
  }

  const focus = () => onFocusSquare(keyboardSquare);
  const blur = () => onFocusSquare(null);
  canvas.addEventListener('pointerdown', down, true);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up, true);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('keydown', keydown);
  canvas.addEventListener('focus', focus);
  canvas.addEventListener('blur', blur);
  return () => {
    canvas.removeEventListener('pointerdown', down, true);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up, true);
    canvas.removeEventListener('pointercancel', cancel);
    canvas.removeEventListener('keydown', keydown);
    canvas.removeEventListener('focus', focus);
    canvas.removeEventListener('blur', blur);
  };
}
