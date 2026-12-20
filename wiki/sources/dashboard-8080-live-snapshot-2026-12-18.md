---
type: source
title: "Live snapshot of the dashboard on localhost:8080 (2026-12-18)"
authors: ["Claude (captured from the running stack)"]
url: "http://localhost:8080"
raw: "raw/dashboard-8080-live-snapshot-2026-12-18.md"
ingested: 2026-12-18
tags: [docker, config, scheduler, open-question]
entities: [station-schedule-dev-stack, ground-station-dashboard, satnogs-station-5024]
concepts: [network-campaign, mock-mode]
created: 2026-12-18
updated: 2026-12-18
---

# Live snapshot of the dashboard on localhost:8080 (2026-12-18)

Runtime state of the dashboard served on port 8080 of this machine, read on 2026-12-18 from `docker ps`, `/api/health`, `/api/config`, `/api/schedule/config` (token fields redacted) and the backend's data directory. It describes [[station-schedule-dev-stack]], not a production deployment.

## Observations

- **Containers.** Compose project `gs-station-schedule` with three healthy containers: `caddy` (8080→80, 8443→443), `backend` (internal 8000) and `video` (go2rtc, host 8555 TCP+UDP). Three older containers (`gs-v2-shot-caddy`, `gs-v2-shot-backend`, `gs-theme-preview`) are stopped. No other dashboard stack was running on this host at capture time.
- **Health.** `ok: true`, version `0.1.0`, `mock: true`. Components: `tle`, `predictor`, `rig`, `satnogs`, `campaign`, `schedule` all `ok`; `rotctld` is `down`.
- **Station config.** SatNOGS station 5024, "INSTED-Ground Station(UHF)", 13.8238 N 100.5130 E, 60 m, grid OK03gt, min elevation 0°, min culmination 10°, `Asia/Bangkok`. Default and only pinned satellite: NORAD 67683 ([[knacksat-2]]). Features: globe3d on, rotator on, rotator control off.
- **Schedule config.** Both SatNOGS tokens present. Station Schedule auto run **disabled** (last fired 2026-11-22 23:00 UTC; mode `times`, 06:00 and 18:00). Scheduler CLI installed: `satnogs-auto-scheduler 0.5.dev17+g0f7ec0177`. Scheduler window 24 h, min culmination 8°, priority-only on.
- **Network Campaign config.** Auto-commit **enabled**, loop-until-exhausted on, max 8 per station, max 1000 total, transmitter policy `any` (primary `UatCXtfDnoBPeVBGHgj4Bc`, fallback `JR28wAEjmpuDQ4FrPWAiwf`). The last campaign submit was at 2026-12-17 11:25 UTC with trigger `auto`.
- **Page panels.** Camera, Ground track, Orbit, Next pass, Rotator, Radio, Last signal, Decoded frames, Satellite, SatNOGS 5024, Grafana, Station Schedule, plus a Display settings popover.

## Open questions

- The campaign throttles are well above the `.env.example` defaults (2 per station, 150 total, `preferred`), and `preferred` is documented as giving better observation quality than the digipeater fallback. Whether the higher values are intentional is not recorded anywhere. See [[network-campaign]].
- Rotator and camera are mocked, but Network Campaign talks to real SatNOGS and books automatically from this dev stack. See [[station-schedule-dev-stack]].

## Where this fits

- [[station-schedule-dev-stack]] · [[ground-station-dashboard]] · [[satnogs-station-5024]] · [[knacksat-2]]
- [[network-campaign]] · [[mock-mode]]
