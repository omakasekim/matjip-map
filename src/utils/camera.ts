import type { LatLngExpression, Map as LeafletMap } from 'leaflet';

/** On a phone the card of a place lies over the lower part of the map, up to this share of its height. */
const CARD_SHARE = 0.5;

/**
 * Like map.flyTo, but safe for a map without a size (a page that is still laid out, a hidden frame):
 * Leaflet divides by the size there and throws, which would take the whole page down.
 */
export function flyTo(map: LeafletMap, center: LatLngExpression, zoom: number, duration: number): void {
  const size = map.getSize();
  if (size.x === 0 || size.y === 0) map.setView(center, zoom, { animate: false });
  else map.flyTo(center, zoom, { duration });
}

/** Shows a place at street level: in the middle of a wide map, above the card on a phone. */
export function flyToPlace(map: LeafletMap, place: { lat: number; lng: number }, isPhone: boolean, duration: number): void {
  const zoom = Math.max(map.getZoom(), 15);
  const down = isPhone ? (map.getSize().y * CARD_SHARE) / 2 : 0;
  const center = map.unproject(map.project([place.lat, place.lng], zoom).add([0, down]), zoom);
  flyTo(map, center, zoom, duration);
}
