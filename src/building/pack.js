// Turns the kit's plain lists into compact typed arrays the graphics card can take as they are.
export function packMesh({ layer, material, position, normal, uv, tint, element, index }, moves) {
  const count = position.length / 3;
  const packed = {
    layer,
    material,
    position: new Float32Array(position),
    normal: new Int8Array(count * 4),
    uv: new Float32Array(uv),
    tint: new Uint8Array(tint),
    element: new Float32Array(element),
    index: count > 65535 ? new Uint32Array(index) : new Uint16Array(index),
  };
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) packed.normal[i * 4 + k] = Math.round(normal[i * 3 + k] * 127);
  if (!moves) return packed;
  packed.move = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const { move, order } = moves[element[i * 2]];
    packed.move.set(move, i * 4);
    packed.move[i * 4 + 3] = order;
  }
  return packed;
}

// Bars by layer, one instance each: both ends, [radius, element], and the element's move.
export function packBars(bars, elements, moves) {
  const byLayer = new Map();
  for (const bar of bars) {
    const { layer } = elements[bar.id];
    if (!byLayer.has(layer)) byLayer.set(layer, []);
    byLayer.get(layer).push(bar);
  }
  return [...byLayer].map(([layer, list]) => {
    const from = new Float32Array(list.length * 3), to = new Float32Array(list.length * 3);
    const bar = new Float32Array(list.length * 2), move = new Float32Array(list.length * 4);
    list.forEach(({ id, a, b, d }, i) => {
      from.set(a, i * 3);
      to.set(b, i * 3);
      bar.set([d / 2000, id], i * 2);
      move.set(moves[id].move, i * 4);
      move[i * 4 + 3] = moves[id].order;
    });
    return { layer, count: list.length, from, to, bar, move };
  });
}

export const buffersOf = (packed) => Object.values(packed).filter(ArrayBuffer.isView).map((view) => view.buffer);
