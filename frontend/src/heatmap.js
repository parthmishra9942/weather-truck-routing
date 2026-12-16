// A weather field, not a density plot: each pixel is the distance-weighted average of nearby
// forecast points, so overlapping points never make calm weather look severe.
import L from 'leaflet';

const WIDTH = 320;
const RADIUS = 0.011; // reach of one point, in web-mercator units at zoom 0 divided by 256
const STOPS = [[0, [46, 158, 79]], [0.45, [226, 177, 0]], [0.64, [232, 113, 10]], [0.82, [210, 59, 47]], [1, [107, 27, 140]]];

export function colour(value) {
  const i = Math.max(1, STOPS.findIndex(([at]) => at >= value));
  const [a, from] = STOPS[i - 1];
  const [b, to] = STOPS[i];
  const t = Math.min(Math.max((value - a) / (b - a), 0), 1);
  return from.map((channel, k) => Math.round(channel + (to[k] - channel) * t));
}

const project = (lat, lon) => {
  const p = L.CRS.EPSG3857.latLngToPoint(L.latLng(lat, lon), 0);
  return [p.x / 256, p.y / 256];
};

// The slow part (which points influence which pixel) is done once per plan.
export function prepare(points) {
  const projected = points.map(([lat, lon]) => project(lat, lon));
  const xs = projected.map((p) => p[0]);
  const ys = projected.map((p) => p[1]);
  const [minX, maxX] = [Math.min(...xs) - RADIUS, Math.max(...xs) + RADIUS];
  const [minY, maxY] = [Math.min(...ys) - RADIUS, Math.max(...ys) + RADIUS];
  const height = Math.max(1, Math.round((WIDTH * (maxY - minY)) / (maxX - minX)));
  const scale = WIDTH / (maxX - minX);

  const pixels = [];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < WIDTH; column += 1) {
      const x = minX + (column + 0.5) / scale;
      const y = minY + (row + 0.5) / scale;
      const near = [];
      let closest = Infinity;
      projected.forEach(([px, py], i) => {
        const d = Math.hypot(px - x, py - y);
        if (d < RADIUS) {
          near.push([i, (1 - d / RADIUS) ** 2 + 1e-6]);
          closest = Math.min(closest, d);
        }
      });
      if (near.length) {
        const alpha = Math.min(1, (1 - closest / RADIUS) * 2.5);
        pixels.push({ offset: (row * WIDTH + column) * 4, near, alpha });
      }
    }
  }

  const corner = (x, y) => L.CRS.EPSG3857.pointToLatLng(L.point(x * 256, y * 256), 0);
  return { width: WIDTH, height, pixels, series: points.map((p) => p[2]), bounds: L.latLngBounds(corner(minX, maxY), corner(maxX, minY)) };
}

export function render(field, hour) {
  const canvas = document.createElement('canvas');
  canvas.width = field.width;
  canvas.height = field.height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(field.width, field.height);
  for (const { offset, near, alpha } of field.pixels) {
    let total = 0;
    let weight = 0;
    for (const [i, w] of near) {
      total += field.series[i][hour] * w;
      weight += w;
    }
    const [r, g, b] = colour(total / weight);
    image.data.set([r, g, b, Math.round(alpha * 140)], offset);
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
