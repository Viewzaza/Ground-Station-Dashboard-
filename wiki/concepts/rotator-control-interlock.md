---
type: concept
title: "Rotator control interlock"
tags: [backend]
sources: [ground-station-dashboard-readme, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# Rotator control interlock

How [[ground-station-dashboard]] decides whether it may move the [[spid-rot2prog-rotator]]. Control is off by default (`GS_ROTATOR_CONTROL_ENABLED=0`) and, when on, is refused unless all four gates pass ([[ground-station-dashboard-readme]]):

| Gate | Passes when |
|---|---|
| SatNOGS client is down | station 5024 reports `is_connected = false` |
| No imminent pass | no scheduled job within `GS_GATE_GUARD_S` |
| Operator armed | an explicit arm, expiring after `GS_CONTROL_LEASE_S` |
| Kill switch | `GS_ROTATOR_CONTROL_ENABLED=1` |

## Design rules

- **Unknown is not permission.** A missing or stale SatNOGS answer (older than `GS_GATE_MAX_STALE_S`) fails the gates. Because this reads the guest clock, clock drift shows up as control being refused.
- **Gates are re-checked during a track**, not only at the start.
- **`stop` is never gated.**
- All commands (`POST /api/control/{arm,release,goto,park,track,stop}` and WebSocket) go through one `ControlService`. A refusal is a 409 naming the closed gates.
- satnogs-client state is read from SatNOGS, not the Docker socket, to keep the backend unprivileged. The dashboard must be the only writer to rotctld; the SDR suite's rotator integration stays disabled.

## Status

On site, every move has been refused with `blocked_by: ["satnogs_idle"]` because station 5024 is connected. The antenna has never been commanded to move. Before it is, someone should watch the mast and the station should be out of the SatNOGS schedule. `tests/test_control.py` is the file to read before changing anything that can move the antenna.

Rotator control is turned off on [[station-schedule-dev-stack]] ([[dashboard-8080-live-snapshot-2026-12-18]]).
