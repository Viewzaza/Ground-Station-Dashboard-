---
type: entity
kind: device
title: "SPID Rot2Prog rotator (via rotctld)"
aliases: ["rotator", "rotctld", "SPID 901", "ROT2PROG"]
tags: [backend]
sources: [ground-station-dashboard-readme]
created: 2026-12-18
updated: 2026-12-18
---

# SPID Rot2Prog rotator (via rotctld)

The antenna rotator at [[satnogs-station-5024]]: a SPID Rot2Prog (Hamlib model 901, Az-El) behind Hamlib's rotctld at `10.90.36.140:4533` ([[ground-station-dashboard-readme]]).

## Facts from commissioning (2026-09-13)

- Range: azimuth −180…540°, elevation −20…210°.
- Serial: 600 baud 8N1, 300 ms post-write delay, 400 ms timeout, 3 retries.
- `Can Park: N`, `Can Move: N`, `Can Reset: N` — only `set_pos` and `stop` work, so "park" is a `set_pos` to configured coordinates.
- Hamlib prints `Min Azimuth`, not `Minimum Azimuth`; the parser accepts both.

## Rules the dashboard follows

- **One rotctld socket per process, 1 Hz polling.** rotctld has no mutex around the shared handle, and the 600-baud link cannot sustain 2 Hz. This is one reason the dashboard must never run as more than one instance.
- **Readable capabilities do not mean the rotator is alive.** With the controller powered off, `dump_caps` still answers while every `get_pos` returns `RPRT -5` after 2.8–4.6 s; the dashboard shows `ROT down` and backs off.
- Moving the antenna is gated — [[rotator-control-interlock]].

## Testing without hardware

`tools/fake_rotctld.py` speaks the real wire protocol (options `--model 903`, `--kind rig`, `--split-frames`). `GS_MOCK=1` uses a simulator instead and does not exercise the real parser ([[mock-mode]]).
