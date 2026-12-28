export type LngLat = [number, number];

const KM_PER_DEGREE = 111.195;

/** Ray casting. The ring does not need to repeat its first point. */
export function isInside(point: LngLat, ring: LngLat[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Distance in km from a point to a polygon (0 when inside), using a local
 * equirectangular projection. Good enough for distances of a few hundred km.
 */
export function distanceToPolygonKm(point: LngLat, ring: LngLat[]): number {
  if (isInside(point, ring)) return 0;
  const scaleX = KM_PER_DEGREE * Math.cos((point[1] * Math.PI) / 180);
  const project = ([lng, lat]: LngLat): LngLat => [
    (lng - point[0]) * scaleX,
    (lat - point[1]) * KM_PER_DEGREE,
  ];
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = project(ring[i]);
    const [bx, by] = project(ring[(i + 1) % ring.length]);
    const dx = bx - ax;
    const dy = by - ay;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length2));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Average of the vertices; used only to pick the forecast location. */
export function center(ring: LngLat[]): LngLat {
  const sum = ring.reduce<LngLat>((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
  return [sum[0] / ring.length, sum[1] / ring.length];
}
