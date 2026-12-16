import { useState } from 'react';

const PRESETS = [
  ['Chicago, IL', 'Denver, CO'],
  ['Seattle, WA', 'Portland, OR'],
  ['New York, NY', 'Los Angeles, CA'],
  ['Casper, WY', 'Amarillo, TX'],
];

const localInput = (date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function PlanForm({ onSubmit, loading }) {
  const [form, setForm] = useState({
    origin: 'Chicago, IL',
    destination: 'Denver, CO',
    departure: localInput(new Date(Date.now() + 3600e3)),
    load_lb: 35000,
    spacing: 25,
  });
  const field = (name) => ({
    value: form[name],
    required: true,
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });
  const swap = () => setForm({ ...form, origin: form.destination, destination: form.origin });

  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}>
      <div className="chips">
        {PRESETS.map(([origin, destination]) => (
          <button type="button" key={origin + destination} onClick={() => setForm({ ...form, origin, destination })}>
            {origin.split(',')[0]} → {destination.split(',')[0]}
          </button>
        ))}
      </div>
      <div className="places">
        <label>Origin<input {...field('origin')} /></label>
        <button type="button" className="swap" onClick={swap} aria-label="Swap origin and destination">⇅</button>
        <label>Destination<input {...field('destination')} /></label>
      </div>
      <label>Departure<input type="datetime-local" {...field('departure')} /></label>
      <div className="row">
        <label>Load weight (lb)<input type="number" min="0" max="80000" step="500" {...field('load_lb')} /></label>
        <label>
          Weather check every
          <select {...field('spacing')}>
            <option value="10">10 miles</option>
            <option value="25">25 miles</option>
            <option value="50">50 miles</option>
          </select>
        </label>
      </div>
      <button className="primary" disabled={loading}>{loading ? 'Reading the skies…' : 'Plan trip'}</button>
    </form>
  );
}
