/* Which satellites this station can receive (GET /api/satellites/receivable).

   The backend applies the planner's own rule: an active transmitter whose
   downlink sits inside one of the station's antenna ranges, on a satellite
   SatNOGS lists as in orbit. One request serves every panel that marks
   satellites (the selector, the priority list, its add-search) and is
   reused for half an hour. A failed request is not kept, so the next caller
   tries again. */

const MAX_AGE_MS = 30 * 60 * 1000;
let pending = null;
let requestedAt = 0;

export function loadReceivable() {
  if (pending && Date.now() - requestedAt < MAX_AGE_MS) return pending;
  requestedAt = Date.now();
  pending = fetch('/api/satellites/receivable', { headers: { accept: 'application/json' } })
    .then((resp) => {
      if (!resp.ok) throw new Error(`${resp.status} /api/satellites/receivable`);
      return resp.json();
    })
    .then((body) => ({
      stationId: body.station_id,
      segments: body.segments_mhz || [],
      byNorad: new Map(Object.entries(body.satellites || {}).map(([k, v]) => [Number(k), v])),
    }))
    .catch((err) => {
      pending = null;
      throw err;
    });
  return pending;
}

/* The hover text for an RX or NO RX mark. */
export function rxTitle(rx, norad) {
  const downlinks = rx.byNorad.get(norad);
  if (downlinks) {
    return `Station ${rx.stationId} can receive this satellite: ${downlinks.join(', ')}.`;
  }
  const ranges = rx.segments.map(([lo, hi]) => `${lo}\u2013${hi}`).join(', ');
  return `Station ${rx.stationId} cannot receive this satellite. None of its active `
    + `transmitters is inside the antenna ranges (${ranges} MHz), or SatNOGS does `
    + 'not list it in orbit.';
}
