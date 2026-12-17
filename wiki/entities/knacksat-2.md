---
type: entity
kind: satellite
title: "KNACKSAT-2"
aliases: ["NORAD 67683", "HS0K"]
tags: [scheduler]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# KNACKSAT-2

The mission satellite tracked by [[ground-station-dashboard]]: NORAD 67683, the default and only pinned satellite ([[dashboard-8080-live-snapshot-2026-12-18]]).

## Transmitters

Per [[ground-station-dashboard-readme]] and [[ground-station-dashboard-deploy-config]]:

| Downlink | Frequency | SatNOGS UUID | Notes |
|---|---|---|---|
| UHF telemetry (primary) | 400.630 MHz | `UatCXtfDnoBPeVBGHgj4Bc` | `Mode U - FSK9k6 - AX.25 G3RUH -TLM`; ~40% good observations historically |
| V/V digipeater | 145.825 MHz | `JR28wAEjmpuDQ4FrPWAiwf` (fallback) | ~11% good observations; outside [[satnogs-station-5024]]'s band |

Beacons decode to the AX.25 addresses `HS0K → HS0AK-11` ([[decoded-frames]]).

## Booking

- Its passes over station 5024 are booked by [[station-schedule]].
- Its passes over other SatNOGS stations are booked by [[network-campaign]].
