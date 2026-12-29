import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { GeoCoordinates } from '../../types';

interface MapMarkerItem {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  kind: 'main' | 'sub' | 'stop';
  order?: number;
}

interface MiniLocationMapProps {
  center: GeoCoordinates;
  zoom?: number;
  markers: MapMarkerItem[];
  drawRoutePolyline?: boolean;
  interactivePicker?: boolean;
  onPickLocation?: (coords: GeoCoordinates) => void;
  heightClass?: string;
}

export const MiniLocationMap: React.FC<MiniLocationMapProps> = ({
  center,
  zoom = 14,
  markers,
  drawRoutePolyline = false,
  interactivePicker = false,
  onPickLocation,
  heightClass = 'h-64',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [center.latitude, center.longitude],
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (interactivePicker && onPickLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickLocation({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const latLngs: [number, number][] = [];

    markers.forEach((m) => {
      latLngs.push([m.latitude, m.longitude]);
      const iconHtml =
        m.kind === 'main'
          ? `<div class="tdl-pin" style="width:34px;height:34px;background:#054722;color:#F5C400;font-weight:800;font-size:13px;">★</div>`
          : m.kind === 'stop'
          ? `<div class="tdl-pin" style="width:30px;height:30px;background:#054722;color:#FFFFFF;font-weight:800;font-size:12px;">${m.order ?? ''}</div>`
          : `<div class="tdl-subpin" style="width:24px;height:24px;">•</div>`;

      const icon = L.divIcon({
        className: 'tdl-pin-wrapper',
        html: iconHtml,
        iconSize: m.kind === 'main' ? [34, 34] : m.kind === 'stop' ? [30, 30] : [24, 24],
        iconAnchor: m.kind === 'main' ? [17, 17] : m.kind === 'stop' ? [15, 15] : [12, 12],
      });

      L.marker([m.latitude, m.longitude], { icon }).bindPopup(m.label).addTo(group);
    });

    if (drawRoutePolyline && latLngs.length >= 2) {
      L.polyline(latLngs, {
        color: '#054722',
        weight: 4,
        opacity: 0.85,
        dashArray: '8 8',
      }).addTo(group);
    }

    if (latLngs.length > 1) {
      map.fitBounds(L.latLngBounds(latLngs), { padding: [36, 36], maxZoom: 15 });
    } else if (latLngs.length === 1) {
      map.setView(latLngs[0], zoom);
    } else {
      map.setView([center.latitude, center.longitude], zoom);
    }
  }, [center.latitude, center.longitude, markers, drawRoutePolyline, zoom]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl ring-1 ring-[#E6E0D0] ${heightClass}`}
    />
  );
};
