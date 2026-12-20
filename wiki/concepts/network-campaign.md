---
type: concept
title: "Network Campaign (booking other SatNOGS stations)"
tags: [scheduler, backend, config, open-question]
sources: [ground-station-dashboard-deploy-config, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# Network Campaign (booking other SatNOGS stations)

A [[ground-station-dashboard]] feature that asks *other people's* [[satnogs]] stations to record [[knacksat-2]]. It automates a booking the operator otherwise repeated daily on network.satnogs.org, which accepts bookings only ~48 h ahead. `campaign_service.py` is the only code that submits real bookings through the vendored `autoscheduler`'s `NetworkClient` ([[ground-station-dashboard-deploy-config]]).

The README does not document this feature; this page is built from `.env.example`, `VENDORED.md`, the service's docstring and the live config.

## How it runs

- Preview, then commit: `/api/schedule/campaign/preview`, `/commit`, `/verify` and `/history`.
- An automatic cycle every `GS_CAMPAIGN_POLL_S` (default 86400 s) when `campaign_auto_commit_enabled` is on; it can also be chained after a [[station-schedule]] auto run.
- `campaign_loop_until_exhausted` repeats rounds until every station hits its cap or runs out of free passes (backstop: 20 rounds).
- Station calendars read for a preview are reused for up to `GS_CAMPAIGN_CALENDAR_TTL_S` (900 s), because SatNOGS returns 409 for a booking overlapping one made since the read.
- Recently submitted items are treated as occupied for 2 h, persisted to disk, because the Network read API can lag a booking by over an hour.
- `GS_CAMPAIGN_MOCK` unset follows `GS_MOCK`; `0` makes it real while rotator and camera stay mocked ([[mock-mode]]).

## Settings: defaults vs this machine

| Setting | `.env.example` default | Live on [[station-schedule-dev-stack]] |
|---|---|---|
| Max bookings per station | 2 ("backstop, not a tuning knob") | **8** |
| Max bookings per run | 150 | **1000** |
| Transmitter policy | `preferred` | **`any`** |
| Auto-commit | — | **on** |
| Mock | follows `GS_MOCK` | **off (`GS_CAMPAIGN_MOCK=0`)** |

Transmitter policies: `preferred` books the 400.630 MHz telemetry downlink wherever a station can hear it and falls back to the 145.825 MHz digipeater (~222 reachable stations rather than ~145); `pinned` books telemetry only; `any` takes each station's automatic pick, with ties going to the digipeater. Historically the digipeater gives ~11% good observations against ~40% for telemetry.

The last automatic submit on this machine was 2026-12-17 11:25 UTC ([[dashboard-8080-live-snapshot-2026-12-18]]).

## Open questions

- Are the higher limits (8 per station, 1000 per run) and the `any` policy intentional? `any` favours the weaker digipeater on ties.
- Should a dev stack be auto-committing real bookings on the network, or should this happen only from production?
