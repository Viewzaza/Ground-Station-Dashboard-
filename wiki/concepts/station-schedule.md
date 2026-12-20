---
type: concept
title: "Station Schedule (booking station 5024's own passes)"
tags: [scheduler, backend]
sources: [ground-station-dashboard-readme, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# Station Schedule (booking station 5024's own passes)

The Station Schedule tab of [[ground-station-dashboard]] plans **and books** observations for [[satnogs-station-5024]] by running the official [[satnogs-auto-scheduler]] as a child process (`services/autoscheduler_cli.py`) and reporting what it did ([[ground-station-dashboard-readme]]).

## Rules

- **Every run books.** There is no dry run. RUN NOW arms on the first click and fires on the second; `POST /api/schedule/run` requires `{"book": true}`, and an old `{"dry_run": ...}` body gets a 422.
- **Never simulated**, whatever `GS_MOCK` says. Only `GS_OFFLINE=1`, a missing token or a missing tool stop a run ([[mock-mode]]).
- **Both SatNOGS tokens required** (Network and DB, 40 lowercase hex each). They are stored in plaintext in `schedule_config.json` under `GS_DATA_DIR`.
- **Reconciliation afterwards.** The station calendar is read back from SatNOGS Network and matched on NORAD and start time within 90 s; `booked_state` is `confirmed`, `partial`, `unconfirmed` or `failed`. A run killed by a restart is `unconfirmed`: check network.satnogs.org before running again.

## Auto run

- Fires at fixed times of day in `GS_TIMEZONE` or on an interval; ships **disabled**, and every fire books.
- Config changes take effect immediately (the loop waits on a change event). A save never fires a slot by itself.
- Not run eagerly at boot, to avoid repeated booking in a crash loop; a missed slot has a 30-minute catch-up grace, after which it is skipped.
- Can chain [[network-campaign]] after each fire (`auto_run_chain_campaign`).

## Pre-run TLE screen

The tool's predictor aborts the whole run on a TLE that SGP4 cannot propagate. Before each run the dashboard removes such TLEs from the tool's `autoscheduler_cache/tles.json`, names what it left out, and retries **once** if a mid-run TLE refresh brings a bad one back.

## Operational notes

- First run on a cold cache takes minutes.
- Bounded by `GS_SCHEDULE_TIMEOUT_S` and `GS_SCHEDULE_IDLE_TIMEOUT_S` (the tool's booking POST has no timeout of its own).
- The raw transcript is `schedule_last_run.log` (rotated to `.log.prev`) in the data directory.
- The priority list must use [[priority-file-format]]; `GET /api/schedule/priorities/export` returns the exact bytes.

## On this machine

On [[station-schedule-dev-stack]], auto run has been disabled since 2026-11-22 (times 06:00 and 18:00), with a 24 h window and 8° minimum culmination ([[dashboard-8080-live-snapshot-2026-12-18]]).
