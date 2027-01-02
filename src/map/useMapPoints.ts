import L from "leaflet";
import type { LayerGroup, Map as LeafletMap, Marker } from "leaflet";
import { onBeforeUnmount, watch, type Ref } from "vue";

import { groupPoints, type MapBounds, type MapMarker, type PointGroup } from "./groupPoints";

export interface UseMapPointsOptions {
  map: Readonly<Ref<LeafletMap | null>>;
  points: () => readonly MapMarker[] | undefined;
  selected: () => string | null | undefined;
  cellSize: () => number;
  maxMarkers: () => number;
  onSelect: (id: string) => void;
  onSelectGroup: (ids: string[]) => void;
}

function readBounds(map: LeafletMap): MapBounds {
  const b = map.getBounds();
  return { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() };
}

function markerIcon(group: PointGroup): L.DivIcon {
  if (group.points.length === 1) {
    const cls = group.selected ? "ui-map__point ui-map__point--selected" : "ui-map__point";
    return L.divIcon({ className: cls, html: '<span class="ui-map__dot" aria-hidden="true"></span>', iconSize: [24, 24], iconAnchor: [12, 12] });
  }
  const cls = group.selected ? "ui-map__group ui-map__group--selected" : "ui-map__group";
  return L.divIcon({
    className: cls,
    html: `<span class="ui-map__group-count" aria-hidden="true">${String(group.points.length)}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function handleGroupClick(map: LeafletMap, group: PointGroup, onSelectGroup: (ids: string[]) => void): void {
  const max = map.getMaxZoom();
  const bounds = L.latLngBounds(group.points.map((point): [number, number] => [point.lat, point.lng]));
  const sameSpot = bounds.getNorth() === bounds.getSouth() && bounds.getEast() === bounds.getWest();
  if (map.getZoom() >= max || sameSpot) {
    onSelectGroup(group.points.map((point) => point.id));
    return;
  }
  map.fitBounds(bounds, { maxZoom: max, padding: [48, 48] });
}

function buildMarker(map: LeafletMap, group: PointGroup, options: Pick<UseMapPointsOptions, "onSelect" | "onSelectGroup">): Marker {
  // Points are not Tab stops: the list is the keyboard path to the same items (docs/design/page-layouts.md).
  const marker = L.marker([group.lat, group.lng], { keyboard: false, title: group.name, icon: markerIcon(group) });
  marker.on("add", () => {
    const el = marker.getElement();
    if (el === undefined || el === null) return;
    if (group.points.length === 1) el.dataset.pointId = group.id;
    else el.dataset.groupSize = String(group.points.length);
  });
  marker.on("click", () => {
    const first = group.points[0];
    if (group.points.length === 1 && first !== undefined) options.onSelect(first.id);
    else handleGroupClick(map, group, options.onSelectGroup);
  });
  return marker;
}

/** Moves the map to the selected point when it is out of view. */
function panToSelected(options: Pick<UseMapPointsOptions, "map" | "points" | "selected">): void {
  const map = options.map.value;
  const id = options.selected();
  const points = options.points();
  if (map === null || id === undefined || id === null || points === undefined) return;
  const target = points.find((point) => point.id === id);
  if (target === undefined || map.getBounds().contains([target.lat, target.lng])) return;
  map.panTo([target.lat, target.lng]);
}

/** Draw grouped points on the Leaflet map, kept in step with zoom, pan, filters and the selected id. */
export function useMapPoints(options: UseMapPointsOptions): void {
  let layer: LayerGroup | undefined;
  let boundMap: LeafletMap | undefined;

  const draw = (): void => {
    const map = options.map.value;
    if (map === null || layer === undefined) return;
    const points = options.points();
    layer.clearLayers();
    if (points === undefined || points.length === 0) return;
    // A map with no size (hidden pane, not laid out yet) has no visible area to filter by; `resize` redraws it.
    const size = map.getSize();
    const groups = groupPoints(points, {
      zoom: map.getZoom(),
      bounds: size.x > 0 && size.y > 0 ? readBounds(map) : undefined,
      selectedId: options.selected() ?? null,
      cellSize: options.cellSize(),
      maxMarkers: options.maxMarkers(),
    });
    for (const group of groups) buildMarker(map, group, options).addTo(layer);
  };

  const detach = (): void => {
    if (boundMap !== undefined) {
      boundMap.off("moveend zoomend resize", draw);
      boundMap = undefined;
    }
    layer?.remove();
    layer = undefined;
  };

  watch(options.map, (map) => {
    detach();
    if (map === null) return;
    boundMap = map;
    layer = L.layerGroup().addTo(map);
    map.on("moveend zoomend resize", draw);
    draw();
  }, { immediate: true });

  watch([options.points, options.cellSize, options.maxMarkers], draw);
  watch(options.selected, () => {
    panToSelected(options);
    draw();
  });
  onBeforeUnmount(detach);
}
