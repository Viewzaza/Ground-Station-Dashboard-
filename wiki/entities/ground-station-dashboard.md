---
type: entity
kind: product
title: "Ground Station Dashboard"
aliases: ["KNACKSAT-2 Ground Station Dashboard", "GS dashboard"]
tags: [backend, frontend, deploy]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# Ground Station Dashboard

An operator wall display and control backend for [[satnogs-station-5024]], built to track [[knacksat-2]]. MIT-licensed, started 2026-09-13; repo `Viewzaza/Ground-Station-Dashboard-` on GitHub, checked out at `~/Documents/Github/Ground-Station-Dashboard` ([[ground-station-dashboard-readme]]).

## Components

| Part | Technology | Notes |
|---|---|---|
| Frontend | Static HTML/CSS/JS, no build step; three.js globe, satellite.js | Configured entirely from `/api/config`; design in [[dashboard-visual-design]] |
| Backend | FastAPI + Skyfield (Python) | Pass prediction, Doppler, rotator/rig clients, SatNOGS polling, schedulers |
| Video | [[go2rtc]] | RTSP → WebRTC/MSE/HLS/MJPEG |
| Proxy | Caddy 2 | Single origin, `tls internal`; see [[docker-deployment]] |
| SDR (optional) | `sgoudelis/ground-station` (GPL), `--profile sdr` | Separate container; its rotator integration must stay off |

## Panels

Camera, Ground track, Orbit (3D), Next pass, Rotator, Radio, Last signal (waterfall), Decoded frames, Satellite selector, SatNOGS 5024 activity, Grafana, Station Schedule ([[dashboard-8080-live-snapshot-2026-12-18]]).

## Major features

- Pass prediction and live tracking, server-side in Skyfield; TLEs from Celestrak under strict rate limits — [[celestrak-tle-rate-limiting]].
- Radio panel with server-computed Doppler, preferring a transmitter in the station's UHF band.
- [[decoded-frames]] from SatNOGS, with strict AX.25 header parsing.
- Rotator read-out and gated control — [[rotator-control-interlock]], hardware in [[spid-rot2prog-rotator]].
- [[station-schedule]]: books the station's own passes via [[satnogs-auto-scheduler]], fed by a [[priority-file-format]] file.
- [[network-campaign]]: books other SatNOGS stations to record KNACKSAT-2.
- [[mock-mode]] for development off the station LAN.

## Deployments

- Production: `docker compose up -d` on a VM bridged onto the station LAN — [[docker-deployment]].
- On this machine, port 8080 serves [[station-schedule-dev-stack]].

## Key environment variables

All settings are `GS_*` environment variables (about 70 in `.env.example`), e.g. `GS_MOCK`, `GS_OFFLINE`, `GS_STATION_ID`, `GS_TLE_TTL_S`, `GS_ROTATOR_CONTROL_ENABLED`, `GS_SATNOGS_DB_TOKEN`, `GS_CAMPAIGN_*`. SatNOGS tokens for scheduling are entered in the UI and stored in `schedule_config.json` under `GS_DATA_DIR` ([[ground-station-dashboard-deploy-config]]).
