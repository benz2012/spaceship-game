/**
 * World positions read as "x ⌖ y": the position-indicator character (U+2316)
 * separates the two numbers, hinting they're map coordinates.
 */
export const POSITION_SEPARATOR = '\u2316';

/** Rounded "x ⌖ y" for display; `|| 0` turns -0 into 0. */
export const formatPosition = (x: number, y: number): string =>
  `${Math.round(x) || 0} ${POSITION_SEPARATOR} ${Math.round(y) || 0}`;
