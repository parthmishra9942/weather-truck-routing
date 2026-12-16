import { COLORS, duration, maxWind, reason, when } from './format.js';

function Stat({ label, value, color }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <b style={{ color }}>{value}</b>
    </div>
  );
}

export default function RouteList({ plan, selected, onSelect, onFocus }) {
  const route = plan.routes.find((r) => r.id === selected);
  return (
    <>
      <section className="panel hero">
        <small>Route {route.id} {route.id === plan.recommended_id ? '· recommended' : '· alternative'}</small>
        <div className="stats">
          <Stat label="Distance" value={`${Math.round(route.distance_miles)} mi`} />
          <Stat label="Drive time" value={duration(route.duration_hours)} />
          <Stat label="Worst risk" value={plan.levels[route.summary.worst_level]} color={COLORS[route.summary.worst_level]} />
          <Stat label="Peak wind" value={`${maxWind(route)} mph`} />
        </div>
        <p><strong>Why Route {plan.recommended_id}?</strong> {reason(plan)}</p>
      </section>

      {plan.routes.map((r) => (
        <button key={r.id} type="button" className={`card ${r.id === selected ? 'active' : ''}`} onClick={() => onSelect(r.id)}>
          <span className="card-head">
            <strong>Route {r.id}</strong>
            {r.id === plan.recommended_id && <span className="badge">{plan.do_not_travel ? 'Least bad' : 'Recommended'}</span>}
          </span>
          <span>{r.distance_miles} mi · {duration(r.duration_hours)} · arrives {when(r.arrival)}</span>
          <span>
            Worst <b style={{ color: COLORS[r.summary.worst_level] }}>{plan.levels[r.summary.worst_level]}</b>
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

      <details className="panel" open>
        <summary>Checkpoints on Route {route.id} ({route.checkpoints.length})</summary>
        <table>
          <thead><tr><th>Mile</th><th>ETA</th><th>Risk</th><th>Wind</th><th>Rain</th><th>Snow</th></tr></thead>
          <tbody>
            {route.checkpoints.map((c) => (
              <tr key={c.mile} tabIndex="0" onClick={() => onFocus(c)} onKeyDown={(e) => e.key === 'Enter' && onFocus(c)}>
                <td>{Math.round(c.mile)}</td>
                <td>{when(c.eta)}</td>
                <td><span className="dot" style={{ background: COLORS[c.level] }} />{plan.levels[c.level]}</td>
                <td>{Math.round(c.wind_mph)}</td>
                <td>{c.rain_in.toFixed(2)}</td>
                <td>{c.snow_in.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
