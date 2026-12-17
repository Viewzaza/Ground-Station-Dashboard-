# Ground Station Dashboard: deployment and Network Campaign configuration

Captured 2026-12-18 from the working tree of branch `station-schedule` (HEAD 93dca58, with uncommitted changes). Verbatim copies; nothing secret (.env, deploy/secrets, schedule_config.json are deliberately not included).

## docker-compose.yml

```
# Production stack. On the Linux server:
#   cp .env.example .env && $EDITOR .env && docker compose up -d
#
# All four services sit on the default bridge network. A bridge container can
# already reach 10.90.36.x outbound, so host networking is NOT used — it would
# only be needed for broadcast/multicast discovery, which nothing here does.

# Docker's json-file driver does not rotate unless it is told to, and this stack
# is meant to run unattended for months. Caddy logs every request to stdout, and
# one display polls /api/radio every two seconds — roughly 50k requests a day,
# 10-20 MB of access log. Two displays over six months is several gigabytes of
# JSON on a disk sized for a 300 MB image, and the first symptom is the whole
# VM wedging rather than anything about satellites. 30 MB per service is more
# history than anyone reads and cannot fill anything.
x-logging: &logging
  logging:
    driver: json-file
    options:
      max-size: "10m"
      max-file: "3"

services:
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    <<: *logging
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./deploy/caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - ./frontend:/srv:ro
      - caddy_data:/data
      - caddy_config:/config
    depends_on:
      backend:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:2019/config/"]
      interval: 30s
      timeout: 5s
      retries: 3

  backend:
    build: ./backend
    restart: unless-stopped
    <<: *logging
    env_file: [.env]
    environment:
      GS_DATA_DIR: /data
    volumes:
      - ./backend/data:/data
    secrets:
      - camera_password
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4).status==200 else 1)"]
      interval: 15s
      timeout: 5s
      retries: 5
      start_period: 20s

  video:
    image: alexxit/go2rtc:latest
    restart: unless-stopped
    <<: *logging
    environment:
      TZ: ${GS_TIMEZONE:-Asia/Bangkok}
      CAM_HOST: ${CAM_HOST}
      CAM_USER: ${CAM_USER}
      CAM_PASS: ${CAM_PASS}
    volumes:
      - ./deploy/go2rtc:/config:ro
    ports:
      # WebRTC needs a reachable candidate port; 1984 stays internal behind Caddy.
      - "8555:8555/tcp"
      - "8555:8555/udp"
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:1984/api/streams"]
      interval: 30s
      timeout: 5s
      retries: 3

  # The reference ground-station suite (GPL-3.0) runs as a separate process for
  # SDR reception, demodulation and observation recording. No code from it is in
  # this repo. Its rotator integration MUST stay disabled — this dashboard's
  # backend is the single writer to rotctld.
  groundstation:
    image: ghcr.io/sgoudelis/ground-station:latest
    restart: unless-stopped
    <<: *logging
    profiles: ["sdr"]
    volumes:
      - groundstation_data:/app/data
    # devices:
    #   - /dev/bus/usb   # uncomment once the SDR is attached on the server

volumes:
  caddy_data:
  caddy_config:
  groundstation_data:

secrets:
  camera_password:
    file: ./deploy/secrets/camera_password.txt
```

## docker-compose.dev.yml

```
# Windows development overlay. This machine cannot reach 10.90.36.x, so the
# rotator is simulated and the cameras are generated test patterns.
#
#   docker compose -f docker-compose.yml -f docker-compose.dev.yml up
#
# The mock go2rtc config declares the SAME stream names as production, so no
# frontend or backend code differs between dev and prod.

services:
  caddy:
    ports:
      - "8080:80"
      - "8443:443"

  backend:
    environment:
      GS_MOCK: "1"
      GS_LOG_LEVEL: debug
    volumes:
      # live-reload the source while developing
      - ./backend/app:/app/app:ro
      - ./backend/data:/data
    command: ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

  video:
    volumes:
      - ./deploy/go2rtc/go2rtc.mock.yaml:/config/go2rtc.yaml:ro
```

## docker-compose.station-schedule.yml

```
# Local-only override for the station-schedule dev stack, which runs alongside
# the friend's production stack. Kept out of git by .git/info/exclude. It is NOT
# named docker-compose.override.yml, because a plain `docker compose up -d` loads
# that name automatically and would pull these dev mounts into production.
#
# Recreate ONLY the backend with it. The video container was created from
# docker-compose.yml alone (real camera config, host port 8555), and a bare
# `up -d` with this file would move it to the mock config on port 9555:
#
#   R=/home/insted-ubuntu/Documents/Github/Ground-Station-Dashboard
#   docker compose -p gs-station-schedule -f $R/docker-compose.yml \
#     -f $R/docker-compose.dev.yml -f $R/docker-compose.station-schedule.yml \
#     up -d --no-deps backend
services:
  caddy:
    ports: !override
      - "8080:80"
      - "8443:443"
  video:
    ports: !override
      - "9555:8555/tcp"
      - "9555:8555/udp"
  backend:
    volumes:
      - ./backend/app:/app/app:ro
      - ./backend/data-dev:/data
    environment:
      # Real Network Campaign data on this dev stack only - rotator/camera
      # stay on GS_MOCK=1 so this never opens a second live connection to
      # the station's real rotctld. See backend/app/config.py's
      # `campaign_mock` field.
      GS_CAMPAIGN_MOCK: "0"
```

## deploy/caddy/Caddyfile

```
# One origin for everything, so the browser sees no cross-origin requests and
# the camera credentials never leave the server.
#
# LAN: `tls internal` mints a cert from Caddy's own CA. Install that CA on the
# operator machines once (it is printed in the caddy container's data volume).
# Tailnet: `tailscale serve https / http://localhost:8080` in front of this.

{
	admin :2019
}

:80, :443 {
	tls internal

	encode gzip

	# --- backend API and WebSocket -----------------------------------------
	handle /api/* {
		reverse_proxy backend:8000
	}
	handle /ws* {
		reverse_proxy backend:8000
	}

	# --- go2rtc: WebRTC signalling, MSE, HLS, MJPEG, snapshots --------------
	# flush_interval -1 disables response buffering, without which MJPEG and
	# SSE responses stall in the proxy instead of streaming.
	handle /video/* {
		uri strip_prefix /video
		reverse_proxy video:1984 {
			flush_interval -1
		}
	}

	# --- reference ground-station suite (optional, `--profile sdr`) ---------
	handle /sdr/* {
		uri strip_prefix /sdr
		reverse_proxy groundstation:7000 {
			flush_interval -1
		}
	}

	# --- static frontend ---------------------------------------------------
	handle {
		root * /srv
		file_server
	}

	header {
		X-Content-Type-Options nosniff
		Referrer-Policy no-referrer
		-Server
	}

	log {
		output stdout
		format console
	}
}
```

## .env.example (network campaign section, lines 133-165)

```
# ---------------------------------------------------------------- network campaign
# Asking OTHER people's SatNOGS stations to record KNACKSAT-2. The token that
# does it is NOT set here - it is entered in the dashboard's own schedule
# settings. "Not here" is not "nowhere", though: the dashboard writes it, in
# plaintext, to schedule_config.json under GS_DATA_DIR. Treat that file as a
# secret. It is gitignored, and backend/.dockerignore keeps it out of the image
# build context. What is here are the throttles and the downlink choice.
# Daily is as often as is useful: SatNOGS refuses any booking more than ~48h out.
GS_CAMPAIGN_POLL_S=86400
GS_CAMPAIGN_MAX_PER_STATION=2                # backstop, not a tuning knob
GS_CAMPAIGN_MAX_TOTAL=150                    # per run, across all stations
# Which KNACKSAT-2 downlink to book. The primary is the 400.630 MHz telemetry
# transmitter. The policy only SEEDS the setting - the campaign panel's
# "Downlink" choice wins once saved:
#   preferred  telemetry wherever a station can hear it, else the fallbacks in
#              order (145.825 MHz digipeater): ~222 reachable stations, not ~145
#   pinned     telemetry only
#   any        each station's automatic pick (ties go to the digipeater)
# The digipeater is the weaker booking: 11% good observations historically
# against 40% for telemetry. See backend/app/config.py for the measurements.
GS_CAMPAIGN_TRANSMITTER_UUID=UatCXtfDnoBPeVBGHgj4Bc
GS_CAMPAIGN_TRANSMITTER_POLICY=preferred
# Fallbacks are a comma-separated list, tried in order. No inline comment on
# this line: a parser that kept it would read it as part of the last uuid.
GS_CAMPAIGN_FALLBACK_TRANSMITTER_UUIDS=JR28wAEjmpuDQ4FrPWAiwf
# How long a preview's station calendars may be reused by the commit after it
# (and by every round of a looped commit) instead of being read again.
# SatNOGS refuses (409) any booking that overlaps one made since the read.
GS_CAMPAIGN_CALENDAR_TTL_S=900
# Unset follows GS_MOCK. Set to 0 to run Network Campaign against real SatNOGS
# while the rotator and cameras stay mocked. Leave it commented out rather than
# blank: an empty value is not a boolean, and the backend refuses to start.
# GS_CAMPAIGN_MOCK=0
```

## backend/app/vendor/autoscheduler/VENDORED.md (scope note)

# Vendored: satnogs-autoscheduler

> **Scope note.** Since the Station Schedule rewrite this package no longer
> plans or books this station's own observations — that is done by the Libre
> Space Foundation's official `satnogs-auto-scheduler`, a pip dependency run as
> a separate process (see the README's *Station Schedule* section). The two are
> different projects with similar names. What is still used from here:
> **Network Campaign** (`campaign.py`, `network_client.py`), **priority
> enrichment** and **the transmitter picker** (`db_client.pick_transmitter`),
> and the priority file reader/writer. `cli.plan()`, `report._selection_payload`
> and `PlanReport` are no longer called by `ScheduleService`.


## backend/app/services/campaign_service.py (module docstring and constants)

```python
"""Network campaign scheduling: automates requesting other SatNOGS community
stations to record the mission satellite (KNACKSAT-2), a manual workflow the
operator otherwise repeats daily on network.satnogs.org's own web form
because SatNOGS itself won't accept a booking more than ~48h ahead.

This is the first (and only) place in this codebase that ever submits a
real booking (`NetworkClient.schedule(execute=True)`). Every other feature
built before this deliberately left that path unused - see
`network_client.py`'s `schedule()` docstring. `_build_autoscheduler_settings()`
below is the one and only place a real network token reaches `AutoSettings`.
# independent of what SatNOGS Network's own read API reports back. Measured
# against the real API: its booking list can still omit an observation more
# than an hour after the write that created it succeeded - long enough that
# a routine backend restart (e.g. to deploy a fix) can easily outlast it,
# which is exactly why this is persisted to disk rather than kept in memory
# only. Without it, the very next preview recomputes the identical
# "available" slot it just used - and, worse, everything already rejected
# as a conflict too, since nothing distinguishes "still lagging" from
# "genuinely free" on our end.
RECENT_ATTEMPT_TTL = timedelta(hours=2)

# Backstop for campaign_loop_until_exhausted. The loop ends on its own once
# every station hits its per-station cap or runs out of free passes, since
# each round can only pick what earlier rounds did not; this just bounds it
# if that reasoning is ever wrong.
MAX_LOOP_ROUNDS = 20

```

## Network Campaign API routes (backend/app/routes/schedule.py)

```
186:@router.get("/schedule/campaign")
191:@router.post("/schedule/campaign/preview")
200:@router.get("/schedule/campaign/preview")
205:@router.post("/schedule/campaign/commit")
224:@router.get("/schedule/campaign/history")
239:@router.post("/schedule/campaign/verify")
```
