---
type: source
title: "KNACKSAT-2 Ground Station Dashboard — README"
authors: ["Earth", "Viewzaza", "Wicharit", "Shiroko"]
url: "https://github.com/Viewzaza/Ground-Station-Dashboard-"
raw: "raw/ground-station-dashboard-readme.md"
ingested: 2026-12-18
tags: [backend, frontend, scheduler, video, deploy, docker]
entities: [ground-station-dashboard, satnogs-station-5024, knacksat-2, satnogs, satnogs-auto-scheduler, go2rtc, spid-rot2prog-rotator]
concepts: [station-schedule, priority-file-format, rotator-control-interlock, celestrak-tle-rate-limiting, decoded-frames, mock-mode, docker-deployment, dashboard-visual-design]
created: 2026-12-18
updated: 2026-12-18
---

# KNACKSAT-2 Ground Station Dashboard — README

The project README (~7,500 words), snapshotted from the `station-schedule` branch working tree on 2026-12-18, including uncommitted edits. It is the main narrative documentation for [[ground-station-dashboard]]: what each panel shows, how to run and deploy it, and a long list of non-obvious decisions ("Things that are the way they are for a reason").

## Key claims

- **Purpose.** An operator wall display for [[satnogs-station-5024]] tracking [[knacksat-2]]: camera in the centre, 2D ground track and 3D orbit on the left, next pass and rotator on the right, radio and last-pass waterfall below, and a bottom band of decoded frames, satellite selector, SatNOGS 5024 activity and Grafana.
- **Architecture.** Caddy fronts everything on one origin: static frontend (no build step), FastAPI + Skyfield backend on `/api` and `/ws`, [[go2rtc]] on `/video/*`, and the optional GPL `sgoudelis/ground-station` SDR suite on `/sdr/*`. Skyfield on the server owns pass prediction; the browser's satellite.js only animates. Everything the frontend knows comes from `/api/config`.
- **Status.** All listed areas are done; camera and rotator read-out are verified against real hardware. Rotator *control* has only ever been refused on site — nothing has yet moved the real antenna (see [[rotator-control-interlock]]).
- **Resource profile.** Timer/I-O bound: ~81 MB RSS, idle CPU unmeasurable, 0.6 kB/s per browser. Recommended VM 2 vCPU / 4 GB / 32 GB. The two real costs are per-second pass recomputation (~15 ms) and a 286 ms waterfall crop per finished pass.
- **Single instance by design.** Do not scale horizontally: Celestrak IP bans ([[celestrak-tle-rate-limiting]]) and rotctld's lack of a mutex require exactly one process.
- **Station Schedule** books the station's own passes by running the official [[satnogs-auto-scheduler]] as an AGPL-isolating subprocess; every run books, there is no dry run. See [[station-schedule]] and [[priority-file-format]].
- **Decoded frames** come from public SatNOGS Network `demoddata` when no DB token is set; the AX.25 header is parsed strictly. See [[decoded-frames]].
- **Mock mode** (`GS_MOCK=1`) only simulates the rotator and cameras; it never simulates the Station Schedule. See [[mock-mode]].
- **Hardware** was settled on 2026-09-13 by probing: rotctld on 4533, SPID Rot2Prog (901), one Hikvision camera with two H.264 channels. See [[spid-rot2prog-rotator]].
- **Visual design**: light paper chrome, dark instrument windows, three data hues. See [[dashboard-visual-design]].

## Notable gaps

The README does not describe the Network Campaign feature (booking other stations), which exists in code and `.env.example`; that is covered from [[ground-station-dashboard-deploy-config]] instead, in [[network-campaign]].

The README's "Things that are the way they are for a reason" section lists the `satellite__norad_cat_id` filter quirk twice, in slightly different words.

## Where this fits

- [[ground-station-dashboard]]
- [[satnogs-station-5024]] · [[knacksat-2]] · [[satnogs]] · [[satnogs-auto-scheduler]] · [[go2rtc]] · [[spid-rot2prog-rotator]]
- [[station-schedule]] · [[priority-file-format]] · [[rotator-control-interlock]] · [[celestrak-tle-rate-limiting]] · [[decoded-frames]] · [[mock-mode]] · [[docker-deployment]] · [[dashboard-visual-design]]
