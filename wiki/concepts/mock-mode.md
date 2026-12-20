---
type: concept
title: "Mock and offline modes (GS_MOCK, GS_OFFLINE, GS_CAMPAIGN_MOCK)"
tags: [config, backend]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# Mock and offline modes (GS_MOCK, GS_OFFLINE, GS_CAMPAIGN_MOCK)

The flags [[ground-station-dashboard]] uses to run off the station LAN. Implementations are chosen at construction time, so business logic has no `if mock:` branches ([[ground-station-dashboard-readme]]).

## What each flag does

| Flag | Simulates | Does **not** simulate |
|---|---|---|
| `GS_MOCK=1` | Rotator (simulator following a real KNACKSAT-2 pass, with cable wrap and injected faults); cameras (go2rtc test patterns with production stream names) | [[station-schedule]] — it always runs the real tool and books |
| `GS_OFFLINE=1` | SatNOGS, Celestrak and Grafana fall back to fixtures; Station Schedule runs are refused | — |
| `GS_CAMPAIGN_MOCK` | [[network-campaign]]; unset follows `GS_MOCK`, `0` makes it real | Must be commented out, not blank, or the backend refuses to start |

## Traps

- **The production trap.** `.env.example` ships `GS_MOCK=1`, and the mock rotator looks healthy. Check `/api/health` reports `"mock": false` before calling a deployment done ([[docker-deployment]]).
- **The dev trap.** With both SatNOGS tokens in the data directory, a dev box books real observations. Use a data directory without tokens or `GS_OFFLINE=1`.
- `GS_MOCK` does not exercise the real rotctld parser; use `tools/fake_rotctld.py` for that ([[spid-rot2prog-rotator]]).

## Contradictions

The README gives opposite advice in two places ([[ground-station-dashboard-readme]]). *Before you call it deployed* says production must run `GS_MOCK=0` and `/api/health` must report `"mock": false`. *Station Schedule* says `GS_MOCK=1` "is still what you want on this station", because `GS_MOCK=0` would also open a live rotctld connection. A likely reading is that the second applies to a schedule-only stack running beside a production stack that already owns rotctld (see [[station-schedule-dev-stack]]), but the README does not say so. Unresolved.

## On this machine

[[station-schedule-dev-stack]] runs with `GS_MOCK=1` and `GS_CAMPAIGN_MOCK=0` ([[dashboard-8080-live-snapshot-2026-12-18]]).
