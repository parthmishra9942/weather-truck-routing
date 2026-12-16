import { useState } from 'react';
import { fetchPlan } from './api.js';
import PlanForm from './PlanForm.jsx';
import RouteList from './RouteList.jsx';
import RouteMap from './RouteMap.jsx';

export default function App() {
  const [plan, setPlan] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hour, setHour] = useState(0);
  const [heat, setHeat] = useState(true);

  async function submit(form) {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPlan(form);
      setPlan(data);
      setSelected(data.recommended_id);
      setHour(0);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }

  const slot = plan && new Date(new Date(plan.departure).getTime() + hour * 3600e3);

  return (
    <div className="layout">
      <aside>
        <h1>Weather-Aware Truck Routing</h1>
        <PlanForm onSubmit={submit} loading={loading} />
        {error && <p className="error" role="alert">{error}</p>}
        {plan?.do_not_travel && (
          <p className="error" role="alert">
            Every route includes No Travel conditions. Delay the departure.
          </p>
        )}
        {plan && <RouteList plan={plan} selected={selected} onSelect={setSelected} />}
      </aside>
      <main>
        <RouteMap plan={plan} selected={selected} onSelect={setSelected} hour={hour} showHeat={heat} />
        {plan && (
          <div className="slider">
            <label>
              <input type="checkbox" checked={heat} onChange={(e) => setHeat(e.target.checked)} /> Heatmap
            </label>
            <input type="range" min="0" max="48" value={hour} aria-label="Forecast hour"
              onChange={(e) => setHour(Number(e.target.value))} />
            <output>+{hour}h · {slot.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</output>
            <span className="legend" title="Colour shows how close the worst of wind, rain or snow is to its No Travel limit">
              <i /> calm → no travel
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
