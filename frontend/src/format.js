export const COLORS = ['#22c55e', '#facc15', '#fb923c', '#ef4444', '#d946ef'];

export const when = (iso) =>
  new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const duration = (hours) => {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

export const maxWind = (route) => Math.round(Math.max(...route.checkpoints.map((c) => c.wind_mph)));

// Explains the recommendation using the same order of preference as the server.
export function reason(plan) {
  const best = plan.routes.find((r) => r.id === plan.recommended_id);
  const others = plan.routes.filter((r) => r !== best);
  if (!others.length) return 'It is the only route found.';
  const rules = [
    ['No Travel miles', (r) => r.summary.miles_by_level['No Travel']],
    ['Severe miles', (r) => r.summary.miles_by_level.Severe],
    ['High miles', (r) => r.summary.miles_by_level.High],
    ['average risk', (r) => r.summary.average_risk],
  ];
  for (const [name, value] of rules) {
    const next = Math.min(...others.map(value));
    if (value(best) < next) {
      const unit = name === 'average risk' ? '' : ' mi';
      return `Lowest ${name}: ${value(best)}${unit}, against ${next}${unit} on the next best route.`;
    }
  }
  const next = Math.min(...others.map((r) => r.duration_hours));
  return `Weather risk is level with the alternatives, and it saves ${duration(next - best.duration_hours)}.`;
}

// Where the truck is at a given moment, interpolated between checkpoint ETAs.
export function positionAt(route, time) {
  const points = route.checkpoints;
  const i = points.findIndex((c) => new Date(c.eta).getTime() >= time);
  if (i === 0) return { ...points[0], arrived: false };
  if (i < 0) return { ...points[points.length - 1], arrived: true };
  const a = points[i - 1];
  const b = points[i];
  const t = (time - new Date(a.eta)) / (new Date(b.eta) - new Date(a.eta) || 1);
  return { ...b, lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, mile: a.mile + (b.mile - a.mile) * t, arrived: false };
}
