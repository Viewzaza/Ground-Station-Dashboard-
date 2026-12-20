---
type: concept
title: "Docker deployment"
tags: [docker, deploy, video]
sources: [ground-station-dashboard-readme, ground-station-dashboard-deploy-config]
created: 2026-12-18
updated: 2026-12-18
---

# Docker deployment

How [[ground-station-dashboard]] is deployed in production: Docker Compose v2 on one VM bridged onto the station LAN ([[ground-station-dashboard-readme]], [[ground-station-dashboard-deploy-config]]).

## Services and routing

| Service | Image | Ports | Caddy route |
|---|---|---|---|
| `caddy` | `caddy:2-alpine` | 80, 443 (dev: 8080, 8443) | — |
| `backend` | built from `./backend` | 8000 internal | `/api/*`, `/ws*` |
| `video` | `alexxit/go2rtc:latest` | 8555 TCP+UDP | `/video/*` ([[go2rtc]]) |
| `groundstation` | `ghcr.io/sgoudelis/ground-station` | — | `/sdr/*`, only with `--profile sdr` |

Caddy serves the frontend statically from `/srv` with `tls internal`. Logs are capped at 10 MB × 3 per service; without that, ~50k requests a day per display would fill the disk over months.

## Commands

```bash
# development (mock rotator and camera)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
# production
cp .env.example .env   # set GS_MOCK=0 and real values; chmod 600
docker compose up -d
```

`deploy/secrets/camera_password.txt` must exist for compose to start, though the backend never reads it.

## Sizing and VM

- Recommended 2 vCPU / 4 GB / 32 GB (minimum 1 / 1.5 GB / 20 GB; 4+ / 8 GB / 64 GB with the SDR profile).
- Proxmox: CPU type `host`, ballooning off, qemu-guest-agent installed, VirtIO, `onboot=1`, x86-64, NTP inside the guest.
- **Exactly one instance.** No horizontal scaling or autoscaling — [[celestrak-tle-rate-limiting]] and the single rotctld writer ([[spid-rot2prog-rotator]]).

## Networking

- Bridge the VM onto `10.90.36.x`; devices are plain IPs with no DNS ([[satnogs-station-5024]]).
- Set go2rtc's WebRTC candidate to the VM's LAN address instead of `stun:`; open 8555 TCP+UDP and 80/443.
- Install Caddy's internal root CA on every display, and never delete the `caddy_data` volume — that regenerates the CA.

## Before calling it deployed

- `/api/health` must report `"mock": false` ([[mock-mode]]).
- Monitor the `components` map, not the container healthcheck: the backend reports `ok` while `rotctld` is down.
- `/video/*` has no authentication; fine only on a closed LAN.

The local dev variant running on this machine is [[station-schedule-dev-stack]].
