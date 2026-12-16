import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { COLORS, when } from './format.js';
import { prepare, render } from './heatmap.js';

export default function RouteMap({ plan, selected, onSelect, hour, showHeat }) {
  const container = useRef(null);
  const layers = useRef({});
  const field = useMemo(() => (plan ? prepare(plan.heatmap) : null), [plan]);

  // Create the map once.
  useEffect(() => {
    const map = L.map(container.current, { preferCanvas: true }).setView([39.5, -98.35], 4);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Weather: Open-Meteo',
    }).addTo(map);
    layers.current = {
      map,
      heat: null,
      routes: L.layerGroup().addTo(map),
    };
    return () => map.remove();
  }, []);

  // Fit the view only when a new plan arrives.
  useEffect(() => {
    if (plan) {
      layers.current.map.fitBounds(plan.routes.flatMap((r) => r.geometry), { padding: [30, 30] });
    }
  }, [plan]);

  useEffect(() => {
    const { routes } = layers.current;
    routes.clearLayers();
    if (!plan) return;
    const ordered = [...plan.routes].sort((a, b) => (a.id === selected) - (b.id === selected));
    for (const route of ordered) {
      const active = route.id === selected;
      L.polyline(route.geometry, { color: active ? '#1d4ed8' : '#8a8f98', weight: active ? 6 : 4 })
        .bindTooltip(`Route ${route.id}`, { sticky: true })
        .on('click', () => onSelect(route.id))
        .addTo(routes);
    }
    for (const c of plan.routes.find((r) => r.id === selected)?.checkpoints ?? []) {
      L.circleMarker([c.lat, c.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: COLORS[c.level], fillOpacity: 1 })
        .bindPopup(
          `<b>Mile ${Math.round(c.mile)}: ${plan.levels[c.level]}</b>${c.cause ? ` (${c.cause})` : ''}<br>` +
          `${when(c.eta)}<br>Wind ${Math.round(c.wind_mph)} mph · rain ${c.rain_in.toFixed(2)} in/h · snow ${c.snow_in.toFixed(2)} in/h`,
        )
        .addTo(routes);
    }
  }, [plan, selected, onSelect]);

  // The slider only redraws the heatmap image from data already loaded.
  useEffect(() => {
    const { map } = layers.current;
    layers.current.heat?.remove();
    layers.current.heat = field && showHeat ? L.imageOverlay(render(field, hour), field.bounds).addTo(map) : null;
  }, [field, hour, showHeat]);

  return <div ref={container} className="map" />;
}
