// The demo's own map tiles: one drawn square (a park, two roads, a river) as a `data:` URL, so no tile server is
// asked. An app gives its provider's template instead, such as "https://tiles.example.org/{z}/{x}/{y}.png".
const TILE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' +
  '<rect width="256" height="256" fill="#e4ecdd"/>' +
  '<rect x="24" y="24" width="112" height="56" rx="8" fill="#c5dcb2"/>' +
  '<path d="M0 200 256 148" stroke="#a9cbe8" stroke-width="24" fill="none"/>' +
  '<path d="M0 100H256M168 0V256" stroke="#ffffff" stroke-width="12"/>' +
  "</svg>";

export const demoTiles = `data:image/svg+xml,${encodeURIComponent(TILE)}`;
