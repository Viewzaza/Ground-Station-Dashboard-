---
type: entity
kind: place
title: "SatNOGS station 5024 (INSTED Ground Station, UHF)"
aliases: ["station 5024", "INSTED-Ground Station(UHF)", "5024"]
tags: [config]
sources: [ground-station-dashboard-readme, dashboard-8080-live-snapshot-2026-12-18]
created: 2026-12-18
updated: 2026-12-18
---

# SatNOGS station 5024 (INSTED Ground Station, UHF)

The ground station that [[ground-station-dashboard]] is built for: SatNOGS Network station 5024, "INSTED-Ground Station(UHF)", at 13.8238 N 100.5130 E, 60 m ASL, grid OK03gt, timezone Asia/Bangkok ([[dashboard-8080-live-snapshot-2026-12-18]]).

## Hardware (probed 2026-09-13)

Per [[ground-station-dashboard-readme]], settled by the scripts in `deploy/commissioning/`:

- Three UHF Yagis covering 380–490 MHz — it cannot hear [[knacksat-2]]'s 145.825 MHz VHF digipeater.
- Rotator: [[spid-rot2prog-rotator]] behind rotctld at `10.90.36.140:4533`.
- Rig: `rigctld -m 1 -t 4534`, a Hamlib *Dummy* rig that satnogs-client writes the Doppler-corrected frequency to; the dashboard only reads it.
- Camera: one Hikvision DS-2CD1023G2-LIUF/SL (`INSTED-GS_1`) at `10.90.36.130:554`, H.264 on both channels (101 = 1080p, 102 = 360p), streamed via [[go2rtc]].
- Station LAN is `10.90.36.x`, plain IPs, no DNS.

## Operating facts

- Publishes `min_horizon = 0`; the dashboard must use 0° too, or its AOS runs 74–96 s late against SatNOGS.
- Normally runs satnogs-client, so `is_connected = true` — which keeps the dashboard's rotator control refused ([[rotator-control-interlock]]).
- Decoded KNACKSAT-2 on 4 of its last 25 good passes (as of the README), which is why [[decoded-frames]] is network-wide.
- Its own observations are booked by [[station-schedule]].
