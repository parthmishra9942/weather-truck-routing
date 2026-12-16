import { COLORS, duration, when } from './format.js';

export default function RouteList({ plan, selected, onSelect }) {
  const route = plan.routes.find((r) => r.id === selected);
  return (
    <>
      {plan.routes.map((r) => (
        <button key={r.id} type="button" className={`card ${r.id === selected ? 'active' : ''}`} onClick={() => onSelect(r.id)}>
          <strong>Route {r.id}</strong>
          {r.id === plan.recommended_id && <span className="badge">{plan.do_not_travel ? 'Least bad' : 'Recommended'}</span>}
          <span>{r.distance_miles} mi · {duration(r.duration_hours)} · arrives {when(r.arrival)}</span>
          <span>
            Worst: <b style={{ color: COLORS[r.summary.worst_level] }}>{plan.levels[r.summary.worst_level]}</b>
            {' '}· average risk {r.summary.average_risk}
          </span>
          <span className="bar">
            {plan.levels.map((name, i) => (
              <i key={name} title={`${name}: ${r.summary.miles_by_level[name]} mi`}
                style={{ flex: r.summary.miles_by_level[name], background: COLORS[i] }} />
            ))}
          </span>
        </button>
      ))}
      {route && (
        <table>
          <thead><tr><th>Mile</th><th>ETA</th><th>Risk</th><th>Wind</th><th>Rain</th><th>Snow</th></tr></thead>
          <tbody>
            {route.checkpoints.map((c) => (
              <tr key={c.mile}>
                <td>{Math.round(c.mile)}</td>
                <td>{when(c.eta)}</td>
                <td style={{ color: COLORS[c.level] }}>{plan.levels[c.level]}</td>
                <td>{Math.round(c.wind_mph)}</td>
                <td>{c.rain_in.toFixed(2)}</td>
                <td>{c.snow_in.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
