---
type: entity
kind: organization
title: "SatNOGS (Network and DB APIs)"
aliases: ["SatNOGS Network", "SatNOGS DB", "network.satnogs.org", "db.satnogs.org", "Libre Space Foundation"]
tags: [backend, scheduler]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config]
created: 2026-12-18
updated: 2026-12-18
---

# SatNOGS (Network and DB APIs)

The Libre Space Foundation's open satellite ground-station network. [[ground-station-dashboard]] uses two of its services: **SatNOGS Network** (stations, jobs, observations, waterfalls, demodulated frames, bookings) and **SatNOGS DB** (satellites, transmitters, decoded telemetry).

## API quirks the dashboard depends on

From [[ground-station-dashboard-readme]]:

- **Different filter names.** DB filters by `satellite__norad_cat_id`; Network by `norad_cat_id`. An unknown filter is silently ignored and returns *every* satellite.
- **Cursor pagination** on Network, through the `Link: rel="next"` header; there is no `?page=`.
- **Unfiltered observation queries are all future passes.** Add `status=good` to get flown observations with frames (21 of 25 rows vs 0 of 25).
- **`demoddata` is not in time order**; the timestamp is only in each object name.
- **DB `/telemetry/` needs a token** (401 anonymously); Network frames are public. See [[decoded-frames]].
- **Bookings more than ~48 h ahead are refused**, and a booking that overlaps one made since the calendar was read gets 409 ([[ground-station-dashboard-deploy-config]]).
- The Network read API can lag a successful booking by over an hour, so the dashboard keeps its own record of recent attempts ([[network-campaign]]).

## Tokens

Station scheduling needs a Network API token *and* a DB API token, each 40 lowercase hex characters ([[satnogs-auto-scheduler]]).
