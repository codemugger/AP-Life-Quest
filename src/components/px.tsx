// Pixel drawings as lists of blocks: [x, y, width, height, "#rrggbb"].
import { mixHex } from "../../shared/themes";

export type Px = [number, number, number, number, string];

export const rects = (list: Px[], className?: string) =>
  list.map(([x, y, w, h, fill], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={fill} className={className} />);

/** The outline colour of everything in the game. */
export const INK = "#2d2142";
/** Lamp-lit windows: they stay bright when the rest of a drawing goes dark. */
export const LAMP = "#ffe7a0";

/** A colour as it looks after dark (window light stays as it is). */
export const dusky = (c: string, by = 0.45) => (c === LAMP || !/^#[0-9a-f]{6}$/i.test(c) ? c : mixHex(c, "#141036", by));

/** The same drawing after dark. */
export const atNight = (list: Px[], night: boolean, by?: number): Px[] => (night ? list.map(([x, y, w, h, c]) => [x, y, w, h, dusky(c, by)]) : list);
