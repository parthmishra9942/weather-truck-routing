import { useState } from 'react';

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

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}>
      <label>Origin<input {...field('origin')} /></label>
      <label>Destination<input {...field('destination')} /></label>
      <label>Departure<input type="datetime-local" {...field('departure')} /></label>
      <label>Load weight (lb)<input type="number" min="0" max="80000" step="500" {...field('load_lb')} /></label>
      <label>
        Weather check every
        <select {...field('spacing')}>
          <option value="10">10 miles</option>
          <option value="25">25 miles</option>
          <option value="50">50 miles</option>
        </select>
      </label>
      <button disabled={loading}>{loading ? 'Checking routes and weather…' : 'Plan trip'}</button>
    </form>
  );
}
