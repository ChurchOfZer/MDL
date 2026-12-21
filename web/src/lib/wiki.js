// Wiki handles: dots drawn on the edges of a page, each leading to another page.

export const SIDES = [
  { value: 'top', label: 'Haut' },
  { value: 'right', label: 'Droite' },
  { value: 'bottom', label: 'Bas' },
  { value: 'left', label: 'Gauche' },
];

/**
 * Where each handle sits: on its side, spread evenly in list order.
 * Returns, for each handle, { left, top } in % of the page box (the dot is centred on that point).
 */
export function placeHandles(handles) {
  const counts = {};
  const seen = {};
  handles.forEach((h) => { counts[h.side] = (counts[h.side] || 0) + 1; });
  return handles.map((h) => {
    seen[h.side] = (seen[h.side] || 0) + 1;
    const along = (seen[h.side] / (counts[h.side] + 1)) * 100;
    if (h.side === 'top') return { left: along, top: 0 };
    if (h.side === 'bottom') return { left: along, top: 100 };
    if (h.side === 'left') return { left: 0, top: along };
    return { left: 100, top: along };
  });
}

/** Most handles on any one side: the page box gets taller when the sides are crowded. */
export function busiestSide(handles) {
  const counts = {};
  handles.forEach((h) => { counts[h.side] = (counts[h.side] || 0) + 1; });
  return Math.max(0, ...Object.values(counts));
}

/** The side with the fewest handles, for a new one (clockwise from the top on a tie). */
export function quietestSide(handles) {
  const counts = Object.fromEntries(SIDES.map((s) => [s.value, 0]));
  handles.forEach((h) => { if (h.side in counts) counts[h.side] += 1; });
  return SIDES.reduce((best, s) => (counts[s.value] < counts[best] ? s.value : best), 'top');
}

/** First letter for the table of contents ("É" goes under "E", digits and symbols under "#"). */
export function initialOf(text) {
  const c = (text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}
