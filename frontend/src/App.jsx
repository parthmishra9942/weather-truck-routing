import { useEffect, useState } from 'react';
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
  const [playing, setPlaying] = useState(false);
  const [focus, setFocus] = useState(null);

  async function submit(form) {
    setLoading(true);
    setPlaying(false);
    setError('');
    try {
      const data = await fetchPlan(form);
      setPlan(data);
      setSelected(data.recommended_id);
      setHour(0);
      setFocus(null);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setHour((h) => (h >= 48 ? 0 : h + 1)), 300);
    return () => clearInterval(timer);
  }, [playing]);

  const slot = plan && new Date(new Date(plan.departure).getTime() + hour * 3600e3);

  return (
    <div className="layout">
      <aside>
        <header>
          <span className="logo">⛈</span>
          <div>
            <h1>Weather-Aware <em>Truck Routing</em></h1>
            <p>Safest route for your load, hour by hour</p>
          </div>
        </header>
        <PlanForm onSubmit={submit} loading={loading} />
        {error && <p className="alert" role="alert">{error}</p>}
        {plan?.do_not_travel && (
          <p className="alert" role="alert">Every route includes No Travel conditions. Delay the departure.</p>
        )}
        {plan && <RouteList plan={plan} selected={selected} onSelect={setSelected} onFocus={setFocus} />}
      </aside>
      <main>
        <RouteMap plan={plan} selected={selected} onSelect={setSelected} hour={hour} showHeat={heat} focus={focus} />
        {loading && (
          <div className="overlay" role="status">
            <span className="spinner" />
            Checking three routes against the forecast…
          </div>
        )}
        {plan && (
          <div className="slider">
            <button type="button" className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause forecast' : 'Play forecast'}>
              {playing ? '❚❚' : '▶'}
            </button>
            <input type="range" min="0" max="48" value={hour} aria-label="Forecast hour"
              onChange={(e) => { setPlaying(false); setHour(Number(e.target.value)); }} />
            <output>+{hour}h · {slot.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</output>
            <label><input type="checkbox" checked={heat} onChange={(e) => setHeat(e.target.checked)} /> Heatmap</label>
            <span className="legend" title="How close the worst of wind, rain or snow is to its No Travel limit">
              calm <i /> no travel
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
