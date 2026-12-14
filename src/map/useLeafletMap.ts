import L from "leaflet";
import type { Map as LeafletMap, TileLayer } from "leaflet";
import "leaflet/dist/leaflet.css";
import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref, type ShallowRef } from "vue";

/** A place on the map in degrees (WGS 84). */
export interface MapPoint {
  lat: number;
  lng: number;
}

export interface LeafletMapOptions {
  element: Readonly<Ref<HTMLElement | null>>;
  center: () => MapPoint;
  zoom: () => number;
  maxZoom: () => number;
  tileUrl: () => string;
  zoomTitles: { zoomInTitle: string; zoomOutTitle: string };
  onReady: (map: LeafletMap) => void;
}

function reducedMotion(): boolean {
  try {
    return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** The map on the element: zoom buttons, no built-in credit control (the component draws the credit itself). */
function createMap(element: HTMLElement, options: LeafletMapOptions): { map: LeafletMap; tiles: TileLayer } {
  const animate = !reducedMotion();
  const map = L.map(element, { zoomControl: false, attributionControl: false, zoomAnimation: animate, fadeAnimation: animate, markerZoomAnimation: animate });
  map.setView([options.center().lat, options.center().lng], options.zoom());
  L.control.zoom(options.zoomTitles).addTo(map);
  const tiles = L.tileLayer(options.tileUrl(), { maxZoom: options.maxZoom() }).addTo(map);
  return { map, tiles };
}

/** Make a Leaflet map on `element` while the component is mounted; follows the tile URL, centre, zoom and its own size. */
export function useLeafletMap(options: LeafletMapOptions): ShallowRef<LeafletMap | null> {
  const map = shallowRef<LeafletMap | null>(null);
  let tiles: TileLayer | undefined;
  let resize: ResizeObserver | undefined;

  onMounted(() => {
    const element = options.element.value;
    if (element === null) return;
    const created = createMap(element, options);
    map.value = created.map;
    tiles = created.tiles;
    // A map in a hidden tab or a resized panel has to measure itself again.
    resize = new ResizeObserver(() => map.value?.invalidateSize());
    resize.observe(element);
    options.onReady(created.map);
  });
  onBeforeUnmount(() => {
    resize?.disconnect();
    map.value?.remove();
    map.value = null;
  });
  watch(options.tileUrl, (url) => tiles?.setUrl(url));
  // A string key: a new but equal `center` object must not move a map the user has panned.
  watch(
    () => `${options.center().lat},${options.center().lng},${options.zoom()}`,
    () => map.value?.setView([options.center().lat, options.center().lng], options.zoom()),
  );
  return map;
}
