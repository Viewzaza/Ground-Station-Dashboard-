---
type: entity
kind: software
title: "satnogs-auto-scheduler"
aliases: ["official auto-scheduler", "schedule_single_station"]
tags: [scheduler, backend]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# satnogs-auto-scheduler

The Libre Space Foundation's official tool for booking a [[satnogs]] station's observations (AGPL-3.0-or-later), installed as a pip dependency of the dashboard backend image. [[station-schedule]] runs it as a **separate process**; version `0.5.dev17+g0f7ec0177` was installed on [[station-schedule-dev-stack]] at capture ([[dashboard-8080-live-snapshot-2026-12-18]]).

## Why a subprocess

Per [[ground-station-dashboard-readme]]:

1. AGPL vs the dashboard's MIT licence: a separate process keeps the two an aggregation, not a derived work.
2. It is a CLI, not a library: it calls `sys.exit()` and reconfigures the root logger.
3. Its results are only printed (to stderr via `logging.info`), so the wrapper reads the transcript.

## Gotchas

- `validate_config()` demands both SatNOGS tokens before doing anything.
- `-f` reads backwards but is correct: `store_false` plus an inverted branch cancel out, so `-f` *does* restrict to the priority file. A test pins it.
- The wrapper pre-seeds the root logger with `level=logging.INFO`; without that level the summary table is silently dropped.
- Its predictor aborts the whole run on a TLE that SGP4 cannot propagate (e.g. re-entered NORAD 51840), so the dashboard screens TLEs first.
- The priority file must be the exact three-column format — [[priority-file-format]].

## Not to be confused with

The vendored `autoscheduler` package in `backend/app/vendor/` is the operator's own, different project. It now serves only [[network-campaign]], priority enrichment and the transmitter picker ([[ground-station-dashboard-deploy-config]]).
