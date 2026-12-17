---
type: entity
kind: deployment
title: "Station-schedule dev stack (localhost:8080)"
aliases: ["gs-station-schedule", "the 8080 stack"]
tags: [docker, deploy, open-question]
sources: [dashboard-8080-live-snapshot-2026-12-18, ground-station-dashboard-deploy-config]
created: 2026-12-18
updated: 2026-12-18
---

# Station-schedule dev stack (localhost:8080)

The instance of [[ground-station-dashboard]] running on this machine: Docker Compose project `gs-station-schedule`, served at http://localhost:8080 and https://localhost:8443 ([[dashboard-8080-live-snapshot-2026-12-18]]).

## How it is composed

Built from three compose files in the repo ([[ground-station-dashboard-deploy-config]]). The override's own instructions for recreating the backend:

```bash
R=/home/insted-ubuntu/Documents/Github/Ground-Station-Dashboard
docker compose -p gs-station-schedule -f $R/docker-compose.yml \
  -f $R/docker-compose.dev.yml -f $R/docker-compose.station-schedule.yml \
  up -d --no-deps backend
```

- `docker-compose.station-schedule.yml` is local-only, excluded from git through `.git/info/exclude`. Its header says to recreate only the backend; a bare `up -d` would move go2rtc to the mock config on port 9555.
- Backend data lives in `backend/data-dev` (not `backend/data`), and source is live-mounted with uvicorn `--reload`.
- `GS_MOCK=1` (rotator and camera simulated; `rotctld` reports `down`) but **`GS_CAMPAIGN_MOCK=0`**, so [[network-campaign]] talks to real SatNOGS. [[station-schedule]] is never mocked in any case ([[mock-mode]]).
- At capture, `docker compose ls` still listed a fourth config file in a temporary folder that no longer exists; use the repo copy when recreating containers.

## State on 2026-12-18

- All three containers healthy for ~7 h; health `ok`, every component `ok` except `rotctld`.
- Station Schedule auto run disabled since 2026-11-22.
- Network Campaign auto-commit **on**; last automatic submit 2026-12-17 11:25 UTC.

## Open questions

- The override's comments say this stack "runs alongside the friend's production stack", but no other dashboard stack was running on this host at capture. Where production runs is not recorded in the wiki.
- This stack makes real SatNOGS bookings automatically through Network Campaign, with throttles above the documented defaults. See [[network-campaign]].
