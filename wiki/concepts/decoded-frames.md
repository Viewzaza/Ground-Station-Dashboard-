---
type: concept
title: "Decoded frames and telemetry"
tags: [backend, frontend]
sources: [ground-station-dashboard-readme]
created: 2026-12-18
updated: 2026-12-18
---

# Decoded frames and telemetry

The Decoded frames panel of [[ground-station-dashboard]] (`GET /api/telemetry`): the most recent frames [[satnogs]] has for the tracked satellite. Its headline is the **age of the newest frame** — the only signal on the display that separates a live satellite from a silent one ([[ground-station-dashboard-readme]]).

## Two sources

- **SatNOGS DB `/telemetry/`**: decoded named fields; needs `GS_SATNOGS_DB_TOKEN` (401 anonymously). Used when the token is set.
- **SatNOGS Network `demoddata`**: the raw frames, public, no token. Used otherwise — which is the case at [[satnogs-station-5024]]. Network observations must be queried with `status=good`, and frames must be sorted by the timestamp in each object name.

## AX.25 parsing

Only the AX.25 header is decoded, so a row can show who sent it ([[knacksat-2]]'s beacons decode to `HS0K → HS0AK-11`). The parser is deliberately strict — shift bits, a single end-of-address marker, UI/no-layer-3 control — and anything else stays hex. Spacecraft-specific payload fields are not named, because the format is not available.

## Network-wide, not station-only

Station 5024 decoded KNACKSAT-2 on only 4 of its last 25 good passes, so the panel shows frames from the whole network and marks the station's own frames.

## Relation to Grafana

It sits next to the team's Grafana (anonymous iframes from InfluxDB). Grafana's "time since last beacon" can lag the frame panel by hours, because it measures a later point in the pipeline.
