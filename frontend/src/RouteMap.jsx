import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { COLORS, duration, positionAt, when } from './format.js';
import { prepare, render } from './heatmap.js';

const pin = (className, text) => L.divIcon({ className: `pin ${className}`, html: text, iconSize: [30, 30] });

const weatherText = (plan, c) =>
  `<b style="color:${COLORS[c.level]}">${plan.levels[c.level]}</b>${c.cause ? ` (${c.cause})` : ''} · mile ${Math.round(c.mile)}<br>` +
  `${when(c.eta)}<br>Wind ${Math.round(c.wind_mph)} mph · rain ${c.rain_in.toFixed(2)} in/h · snow ${c.snow_in.toFixed(2)} in/h`;

export default function RouteMap({ plan, selected, onSelect, hour, showHeat, focus }) {
  const container = useRef(null);
  const layers = useRef({});
  const field = useMemo(() => (plan ? prepare(plan.heatmap) : null), [plan]);

  useEffect(() => {
    const map = L.map(container.current, { preferCanvas: true, zoomControl: false }).setView([39.5, -98.35], 4);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Weather: Open-Meteo',
    }).addTo(map);
    layers.current = { map, heat: null, routes: L.layerGroup().addTo(map), truck: L.layerGroup().addTo(map) };
    return () => map.remove();
  }, []);

  useEffect(() => {
    if (plan) {
      layers.current.map.fitBounds(plan.routes.flatMap((r) => r.geometry), { padding: [50, 50] });
    }
  }, [plan]);

  useEffect(() => {
    const { routes } = layers.current;
    routes.clearLayers();
    if (!plan) return;
    const chosen = plan.routes.find((r) => r.id === selected);

    for (const route of plan.routes.filter((r) => r !== chosen)) {
      L.polyline(route.geometry, { color: '#8b8f9a', weight: 4, dashArray: '6 8', opacity: 0.8 })
        .bindTooltip(`Route ${route.id} · ${Math.round(route.distance_miles)} mi · ${duration(route.duration_hours)}`, { sticky: true })
        .on('click', () => onSelect(route.id))
        .addTo(routes);
    }

    // The chosen route: a red glow, then the line coloured stretch by stretch with its risk level.
    L.polyline(chosen.geometry, { color: '#ef4444', weight: 14, opacity: 0.3 }).addTo(routes);
    const nearest = (lat, lon) => {
      let best = chosen.checkpoints[0];
      let distance = Infinity;
      for (const c of chosen.checkpoints) {
        const d = (c.lat - lat) ** 2 + (c.lon - lon) ** 2;
        if (d < distance) [best, distance] = [c, d];
      }
      return best.level;
    };
    let run = [chosen.geometry[0]];
    let level = nearest(...chosen.geometry[0]);
    chosen.geometry.slice(1).forEach((point, i, rest) => {
      const next = nearest(...point);
      run.push(point);
      if (next !== level || i === rest.length - 1) {
        L.polyline(run, { color: COLORS[level], weight: 5 }).addTo(routes);
        run = [point];
        level = next;
      }
    });

    for (const c of chosen.checkpoints) {
      L.circleMarker([c.lat, c.lon], { radius: 5, color: '#0b0b0f', weight: 2, fillColor: COLORS[c.level], fillOpacity: 1 })
        .bindPopup(weatherText(plan, c))
        .addTo(routes);
    }
    L.marker([plan.origin.lat, plan.origin.lon], { icon: pin('start', 'A') }).bindTooltip(plan.origin.query).addTo(routes);
    L.marker([plan.destination.lat, plan.destination.lon], { icon: pin('end', 'B') }).bindTooltip(plan.destination.query).addTo(routes);
  }, [plan, selected, onSelect]);

  // The truck moves along the chosen route as the forecast slider advances.
  useEffect(() => {
    const { truck } = layers.current;
    truck.clearLayers();
    if (!plan) return;
    const route = plan.routes.find((r) => r.id === selected);
    const at = positionAt(route, new Date(plan.departure).getTime() + hour * 3600e3);
    L.marker([at.lat, at.lon], { icon: pin('truck', '🚚'), zIndexOffset: 1000 })
      .bindTooltip(at.arrived ? 'Arrived' : `+${hour}h · mile ${Math.round(at.mile)}`)
      .addTo(truck);
  }, [plan, selected, hour]);

  useEffect(() => {
    if (focus) {
      const { map } = layers.current;
      map.flyTo([focus.lat, focus.lon], 8, { duration: 0.8 });
      L.popup().setLatLng([focus.lat, focus.lon]).setContent(weatherText(plan, focus)).openOn(map);
    }
  }, [focus]);

  // The slider only redraws the heatmap image from data already loaded.
  useEffect(() => {
    const { map } = layers.current;
    layers.current.heat?.remove();
    layers.current.heat = field && showHeat ? L.imageOverlay(render(field, hour), field.bounds).addTo(map) : null;
  }, [field, hour, showHeat]);

  return <div ref={container} className="map" />;
}
