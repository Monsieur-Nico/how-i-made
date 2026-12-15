// The world map, drawn from data inside the page: no map tiles, so showing where a photo was taken
// sends the location nowhere.
import { LAND, STEP } from "./world";

/** The map's size in SVG units: one unit per degree. */
export const MAP_W = 360;
export const MAP_H = 180;

/** Latitude and longitude onto the flat map: longitude across, latitude down from the North Pole. */
export function project(lat: number, lon: number): { x: number; y: number } {
  return { x: lon + 180, y: 90 - lat };
}

const cols = 360 / STEP;
const rows = 180 / STEP;

function cell(row: number, col: number): boolean {
  const digit = parseInt(LAND[row]?.[col >> 2] ?? "0", 16);
  return ((digit >> (3 - (col & 3))) & 1) === 1;
}

/** Whether the grid cell holding this spot is land. */
export function isLand(lat: number, lon: number): boolean {
  const row = Math.min(rows - 1, Math.max(0, Math.floor((90 - lat) / STEP)));
  const col = Math.min(cols - 1, Math.max(0, Math.floor((lon + 180) / STEP)));
  return cell(row, col);
}

/** Every land cell as a dot, in one SVG path: a zero-length line with a round cap draws a dot. */
export function worldDots(): string {
  let d = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cell(r, c)) d += `M${(c + 0.5) * STEP} ${(r + 0.5) * STEP}h0`;
    }
  }
  return d;
}
