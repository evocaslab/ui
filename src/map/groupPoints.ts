// Grid-based point grouping in Web Mercator pixel space: O(n), no Leaflet instance required, bounded marker count.

/** One item placed on the map (all matches, not only the list's current page). */
export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  name: string;
}

/** Visible latitude/longitude box of the map. */
export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** Either a single point (`points.length === 1`) or a grid group of nearby points. */
export interface PointGroup {
  id: string;
  lat: number;
  lng: number;
  points: MapMarker[];
  name: string;
  selected: boolean;
}

/** Options for `groupPoints`. */
export interface GroupPointsOptions {
  zoom: number;
  bounds?: MapBounds | undefined;
  selectedId?: string | null | undefined;
  cellSize?: number | undefined;
  maxMarkers?: number | undefined;
}

export const DEFAULT_CELL_SIZE = 80;
export const DEFAULT_MAX_MARKERS = 400;

const MAX_LAT = 85.05112878;

interface Cell {
  col: number;
  row: number;
  points: MapMarker[];
  sumLat: number;
  sumLng: number;
  selected: boolean;
}

/** Web Mercator pixel coordinate at `zoom` (matches Leaflet EPSG:3857 at 256 px tiles). */
export function projectPoint(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const clamped = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  const scale = 256 * 2 ** zoom;
  const rad = (clamped * Math.PI) / 180;
  const x = ((lng + 180) / 360) * scale;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * scale;
  return { x, y };
}

function insideBounds(point: MapMarker, bounds: MapBounds): boolean {
  if (point.lat < bounds.south || point.lat > bounds.north) return false;
  if (bounds.east >= bounds.west) return point.lng >= bounds.west && point.lng <= bounds.east;
  return point.lng >= bounds.west || point.lng <= bounds.east;
}

function bucketPoints(points: readonly MapMarker[], options: { zoom: number; cellSize: number; selectedId: string | null }): Cell[] {
  const cells = new Map<string, Cell>();
  for (const point of points) {
    const { x, y } = projectPoint(point.lat, point.lng, options.zoom);
    const col = Math.floor(x / options.cellSize);
    const row = Math.floor(y / options.cellSize);
    const key = `${String(col)}:${String(row)}`;
    const isSelected = options.selectedId !== null && point.id === options.selectedId;
    const existing = cells.get(key);
    if (existing !== undefined) {
      existing.points.push(point);
      existing.sumLat += point.lat;
      existing.sumLng += point.lng;
      if (isSelected) existing.selected = true;
    } else {
      cells.set(key, { col, row, points: [point], sumLat: point.lat, sumLng: point.lng, selected: isSelected });
    }
  }
  return [...cells.values()];
}

function toGroup(cell: Cell, zoom: number): PointGroup {
  const count = cell.points.length;
  const first = cell.points[0];
  if (count === 1 && first !== undefined) {
    return { id: first.id, lat: first.lat, lng: first.lng, points: cell.points, name: first.name, selected: cell.selected };
  }
  return {
    id: `group:${String(zoom)}:${String(cell.col)}:${String(cell.row)}`,
    lat: cell.sumLat / count,
    lng: cell.sumLng / count,
    points: cell.points,
    name: String(count),
    selected: cell.selected,
  };
}

/**
 * Group `points` into grid cells of `cellSize` px at `zoom`, capped at `maxMarkers`.
 * If the grid produces more than `maxMarkers` cells (e.g. a very wide viewport), the cell size doubles until it fits.
 */
export function groupPoints(points: readonly MapMarker[], options: GroupPointsOptions): PointGroup[] {
  if (points.length === 0) return [];
  const bounds = options.bounds;
  const visible = bounds === undefined ? points : points.filter((point) => insideBounds(point, bounds));
  if (visible.length === 0) return [];
  const maxMarkers = Math.max(1, options.maxMarkers ?? DEFAULT_MAX_MARKERS);
  let cellSize = Math.max(8, options.cellSize ?? DEFAULT_CELL_SIZE);
  const selectedId = options.selectedId ?? null;
  let cells = bucketPoints(visible, { zoom: options.zoom, cellSize, selectedId });
  while (cells.length > maxMarkers && cellSize < 1_048_576) {
    cellSize *= 2;
    cells = bucketPoints(visible, { zoom: options.zoom, cellSize, selectedId });
  }
  return cells.map((cell) => toGroup(cell, options.zoom));
}
