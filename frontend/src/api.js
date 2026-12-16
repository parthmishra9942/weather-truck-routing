export async function fetchPlan(form) {
  const response = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...form, departure: new Date(form.departure).toISOString() }),
  });
  const data = await response.json().catch(() => ({ error: `Server error (${response.status})` }));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}
