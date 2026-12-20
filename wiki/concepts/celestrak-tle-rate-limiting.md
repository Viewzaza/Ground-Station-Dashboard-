---
type: concept
title: "Celestrak TLE rate limiting"
tags: [backend, deploy]
sources: [ground-station-dashboard-readme]
created: 2026-12-18
updated: 2026-12-18
---

# Celestrak TLE rate limiting

The constraint behind how [[ground-station-dashboard]] fetches orbital elements, and one of the two reasons it must run as a single instance ([[ground-station-dashboard-readme]]).

## The constraint

Celestrak returns HTTP 403 when a download is repeated before the data has changed, and 50 errors in two hours puts the source IP in its firewall.

## How the dashboard complies

- `tle_store.py` never touches the network while the cache is younger than `GS_TLE_TTL_S` (7200 s), and treats any non-200 as terminal. Do not lower the TTL or add retries.
- `Scheduler.start()` fetches eagerly on every start, so the on-disk cache in the `./backend/data:/data` volume is what makes a restart cost zero requests. That volume is **the rate limiter, not an optimisation** — never reset it during a deploy.
- N replicas would mean N empty caches and N× the request rate from one IP. Redundancy means a cold standby that is not running ([[docker-deployment]]).
- A host reboot without qemu-guest-agent can interrupt the cache write; the code survives, at the cost of one extra fetch.

## Related

[[station-schedule]] uses a separate TLE cache owned by [[satnogs-auto-scheduler]], which downloads its own TLEs once a day.
