---
type: source
title: "Ground Station Dashboard — deployment and Network Campaign configuration"
authors: ["Earth", "Viewzaza", "Wicharit", "Shiroko"]
url: "https://github.com/Viewzaza/Ground-Station-Dashboard-"
raw: "raw/ground-station-dashboard-deploy-config.md"
ingested: 2026-12-18
tags: [deploy, docker, config, scheduler]
entities: [ground-station-dashboard, station-schedule-dev-stack, go2rtc, satnogs-auto-scheduler]
concepts: [docker-deployment, network-campaign, mock-mode]
created: 2026-12-18
updated: 2026-12-18
---

# Ground Station Dashboard — deployment and Network Campaign configuration

A bundle of configuration files captured from the repo on 2026-12-18 (branch `station-schedule`, HEAD `93dca58`, with uncommitted changes): the three compose files, the Caddyfile, the network-campaign section of `.env.example`, the scope note of the vendored `autoscheduler` package, and the docstring and API routes of `campaign_service.py`. Secrets (`.env`, `deploy/secrets/`, `schedule_config.json`) were deliberately left out.

## Key claims

- **`docker-compose.yml`** defines four services — `caddy` (80/443), `backend` (built from `./backend`, data volume `./backend/data:/data`), `video` ([[go2rtc]], host port 8555 TCP+UDP) and `groundstation` (only with `--profile sdr`). All log through a shared `x-logging` anchor capped at 10 MB × 3. See [[docker-deployment]].
- **`docker-compose.dev.yml`** moves Caddy to 8080/8443, sets `GS_MOCK=1` and debug logging, live-mounts `backend/app`, runs uvicorn with `--reload`, and swaps go2rtc to the mock config.
- **`docker-compose.station-schedule.yml`** is a local-only override (excluded from git via `.git/info/exclude`) for a station-schedule dev stack that "runs alongside the friend's production stack". It points the backend at `backend/data-dev`, sets `GS_CAMPAIGN_MOCK=0`, and moves go2rtc to 9555 — with a warning to recreate only the backend so the video container keeps its production config. See [[station-schedule-dev-stack]].
- **Caddyfile**: `tls internal`, `/api/*` and `/ws*` → `backend:8000`, `/video/*` → `video:1984` (prefix stripped, buffering off), `/sdr/*` → `groundstation:7000`, everything else static from `/srv`.
- **Network Campaign** books *other* SatNOGS stations to record [[knacksat-2]]. Its token is set in the dashboard UI and stored in plaintext in `schedule_config.json`. Defaults: poll daily, at most 2 bookings per station ("backstop, not a tuning knob"), 150 per run, transmitter policy `preferred`. `GS_CAMPAIGN_MOCK` unset follows `GS_MOCK`. See [[network-campaign]].
- **Two autoschedulers.** The vendored `autoscheduler` package (the operator's own) now serves only Network Campaign, priority enrichment and the transmitter picker; the station's own bookings go through the official [[satnogs-auto-scheduler]].
- `campaign_service.py` is "the first (and only) place in this codebase that ever submits a real booking" via `NetworkClient.schedule(execute=True)`.

## Where this fits

- [[ground-station-dashboard]] · [[station-schedule-dev-stack]] · [[go2rtc]] · [[satnogs-auto-scheduler]]
- [[docker-deployment]] · [[network-campaign]] · [[mock-mode]]
