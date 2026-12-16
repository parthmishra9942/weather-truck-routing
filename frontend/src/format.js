export const COLORS = ['#2e9e4f', '#e2b100', '#e8710a', '#d23b2f', '#6b1b8c'];

export const when = (iso) =>
  new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const duration = (hours) => {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};
