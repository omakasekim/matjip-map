import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { BasemapStyle, MapBounds, Place, getCategoryMeta } from '../types';
import { escapeHtml } from '../utils/html';

export interface CameraTarget {
  lat: number;
  lng: number;
  zoom: number;
  seq: number;
}

interface MapViewProps {
  places: Place[];
  selectedPlace: Place | null;
  onSelectPlace: (place: Place) => void;
  onBoundsChange: (bounds: MapBounds) => void;
  basemap: BasemapStyle;
  fitTrigger: number;
  cameraTarget: CameraTarget | null;
  userLocation: { lat: number; lng: number } | null;
  visible: boolean;
  onTilesFailing: (failing: boolean) => void;
}

const OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const CARTO_CREDIT = `${OSM_CREDIT} &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>`;

const TILE_CONFIG: Record<BasemapStyle, { url: string; attribution: string; maxZoom: number }> = {
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: OSM_CREDIT,
    maxZoom: 19,
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: CARTO_CREDIT,
    maxZoom: 20,
  },
  voyager: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: CARTO_CREDIT,
    maxZoom: 20,
  },
};

/** Markers are added in slices of this size, so that a slow phone stays responsive. */
const SLICE = 1500;

function createPinIcon(place: Place, isSelected: boolean): L.DivIcon {
  const meta = getCategoryMeta(place.mc);
  return L.divIcon({
    className: isSelected ? 'matjip-pin-selected' : '',
    html: `<div class="matjip-pin-wrap"><div class="matjip-pin" style="background:${meta.color}"><span class="matjip-pin-inner" aria-hidden="true">${meta.emoji}</span></div></div><span class="sr-only">${escapeHtml(place.n)}</span>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const MapView: React.FC<MapViewProps> = ({
  places,
  selectedPlace,
  onSelectPlace,
  onBoundsChange,
  basemap,
  fitTrigger,
  cameraTarget,
  userLocation,
  visible,
  onTilesFailing,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersByIdRef = useRef<Map<number, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelectPlace);
  onSelectRef.current = onSelectPlace;
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const prevSelectedRef = useRef<Place | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [36.45, 127.85],
      zoom: 7,
      zoomControl: false,
      preferCanvas: true,
      maxZoom: 20, // the cluster layer needs a limit before any tiles are added
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const cluster = L.markerClusterGroup({
      maxClusterRadius: 56,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (c) => {
        const count = c.getChildCount();
        const size = count < 30 ? 36 : count < 200 ? 44 : 54;
        const tier = count < 30 ? 'matjip-cluster-sm' : count < 200 ? 'matjip-cluster-md' : 'matjip-cluster-lg';
        const label = count >= 1000 ? `${(count / 1000).toFixed(1)}k` : String(count);
        return L.divIcon({
          html: `<div class="matjip-cluster ${tier}" style="width:${size}px;height:${size}px">${label}<span class="sr-only">곳 묶음, 확대</span></div>`,
          className: '',
          iconSize: L.point(size, size),
        });
      },
    });

    map.addLayer(cluster);
    mapRef.current = map;
    clusterRef.current = cluster;

    const emitBounds = () => {
      const b = map.getBounds();
      onBoundsChange({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
    };

    map.on('moveend zoomend', emitBounds);
    const firstBounds = setTimeout(emitBounds, 150);

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      clearTimeout(firstBounds);
      ro.disconnect();
      map.off('moveend zoomend', emitBounds);
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      tileRef.current = null;
      markersByIdRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!visible || !mapRef.current) return;
    const t = setTimeout(() => {
      mapRef.current?.invalidateSize();
      if (selectedPlace) {
        mapRef.current?.flyTo([selectedPlace.lat, selectedPlace.lng], Math.max(mapRef.current.getZoom(), 15), {
          duration: 0.5,
        });
      }
    }, 60);
    return () => clearTimeout(t);
  }, [visible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_CONFIG[basemap];
    let failed = 0;
    const layer = L.tileLayer(cfg.url, { attribution: cfg.attribution, maxZoom: 20, maxNativeZoom: cfg.maxZoom });
    layer.on('tileload', () => {
      failed = 0;
      onTilesFailing(false);
    });
    layer.on('tileerror', () => {
      failed += 1;
      if (failed >= 3) onTilesFailing(true);
    });
    tileRef.current = layer.addTo(map);
  }, [basemap]);

  const markerFor = (p: Place): L.Marker => {
    const known = markersByIdRef.current.get(p.i);
    if (known) return known;
    const marker = L.marker([p.lat, p.lng], { icon: createPinIcon(p, false) });
    // Leaflet inserts tooltip text as HTML.
    marker.bindTooltip(() => escapeHtml(`${p.n} (${p.c})${p.b ? ` · ${p.b}` : ''}`), {
      direction: 'top',
      offset: [0, -32],
      className: 'matjip-tooltip',
    });
    marker.on('click', () => onSelectRef.current(p));
    marker.on('keypress', (e) => {
      if ((e as L.LeafletKeyboardEvent).originalEvent.key === 'Enter') onSelectRef.current(p);
    });
    markersByIdRef.current.set(p.i, marker);
    return marker;
  };

  const paint = (p: Place, isSelected: boolean) => {
    markerFor(p).setIcon(createPinIcon(p, isSelected)).setZIndexOffset(isSelected ? 1000 : 0);
  };

  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;

    cluster.clearLayers();
    let next = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const addSlice = () => {
      cluster.addLayers(places.slice(next, next + SLICE).map(markerFor));
      next += SLICE;
      if (next < places.length) timer = setTimeout(addSlice, 0);
    };
    if (places.length > 0) addSlice();
    // A newer result must never be mixed with the rest of an older one.
    return () => clearTimeout(timer);
  }, [places]);

  useEffect(() => {
    const map = mapRef.current;
    const prev = prevSelectedRef.current;
    if (prev && prev.i !== selectedPlace?.i) paint(prev, false);
    if (selectedPlace) {
      paint(selectedPlace, true);
      map?.flyTo([selectedPlace.lat, selectedPlace.lng], Math.max(map.getZoom(), 15), { duration: 0.65 });
    }
    prevSelectedRef.current = selectedPlace;
  }, [selectedPlace]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraTarget) return;
    map.flyTo([cameraTarget.lat, cameraTarget.lng], cameraTarget.zoom, { duration: 0.7 });
  }, [cameraTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitTrigger === 0 || places.length === 0) return;

    if (places.length === 1) {
      map.flyTo([places[0].lat, places[0].lng], 15, { duration: 0.6 });
      return;
    }

    const bounds = L.latLngBounds(places.map((p) => [p.lat, p.lng] as [number, number]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
    }
  }, [fitTrigger]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: '#3b82f6',
        fillOpacity: 1,
      })
        .bindTooltip('내 현재 위치', { direction: 'top', className: 'matjip-tooltip' })
        .addTo(map);
      map.flyTo([userLocation.lat, userLocation.lng], 13, { duration: 0.7 });
    }
  }, [userLocation]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="맛집 지도"
      className={`w-full h-full ${basemap !== 'dark' ? 'light-map' : ''}`}
    />
  );
};
