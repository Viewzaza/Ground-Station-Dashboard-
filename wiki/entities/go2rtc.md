---
type: entity
kind: software
title: "go2rtc (video bridge)"
aliases: ["video service", "alexxit/go2rtc"]
tags: [video, docker]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config]
created: 2026-12-18
updated: 2026-12-18
---

# go2rtc (video bridge)

The camera bridge in [[ground-station-dashboard]]: the `video` compose service (`alexxit/go2rtc:latest`, unpinned) turns the station camera's RTSP into WebRTC, MSE, HLS, MJPEG and snapshots. Caddy proxies it at `/video/*`; WebRTC media uses port 8555 TCP and UDP directly ([[ground-station-dashboard-deploy-config]]).

## Behaviour

Per [[ground-station-dashboard-readme]]:

- **Passthrough, not transcode.** The camera is H.264, so WebRTC/MSE only repacketise ~8 Mbit/s.
- **Fallback chain.** WebRTC → MSE → HLS → MJPEG → 1 Hz snapshot. Snapshot fallback makes go2rtc decode H.264 and encode JPEG every second — an order of magnitude more CPU. A networking mistake therefore shows up as a CPU problem.
- **WebRTC candidates.** `go2rtc.yaml` ships `stun:8555`; on the isolated station LAN it must be the VM's own LAN address, e.g. `10.90.36.50:8555`.
- **Credentials** stay server-side: snapshots are proxied through `/api/cameras/{id}/snapshot.jpg`. The camera password reaching go2rtc is the one in `.env`, not `deploy/secrets/camera_password.txt`.
- `/video/*` has no authentication — fine only on a closed LAN.

## "CAMERA DOWN" is usually not the camera

`/api/cameras` returns a `bridge` object naming why there is no picture. The commonest cause is `GS_GO2RTC_URL` still pointing at the compose hostname `video` when the backend runs outside Docker.

## Mock

`deploy/go2rtc/go2rtc.mock.yaml` declares the same stream names backed by generated test patterns ([[mock-mode]]).
