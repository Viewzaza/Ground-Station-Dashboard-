# Live snapshot of the dashboard on http://localhost:8080

Captured 2026-12-17T18:37Z. Token fields redacted.

## docker ps

```
NAMES                           IMAGE                                STATUS                     PORTS
gs-v2-shot-caddy                caddy:2-alpine                       Exited (0) 8 weeks ago     
gs-v2-shot-backend              gs-station-schedule-backend:latest   Exited (137) 8 weeks ago   
gs-theme-preview                caddy:2-alpine                       Exited (0) 2 months ago    
gs-station-schedule-backend-1   gs-station-schedule-backend          Up 7 hours (healthy)       8000/tcp
gs-station-schedule-video-1     alexxit/go2rtc:latest                Up 7 hours (healthy)       1984/tcp, 8554/tcp, 0.0.0.0:8555->8555/tcp, 0.0.0.0:8555->8555/udp, [::]:8555->8555/tcp, [::]:8555->8555/udp
gs-station-schedule-caddy-1     caddy:2-alpine                       Up 7 hours (healthy)       443/udp, 2019/tcp, 0.0.0.0:8080->80/tcp, [::]:8080->80/tcp, 0.0.0.0:8443->443/tcp, [::]:8443->443/tcp
```

## docker compose ls

```
NAME                  STATUS              CONFIG FILES
gs-station-schedule   running(3)          /home/insted-ubuntu/Documents/Github/Ground-Station-Dashboard/docker-compose.yml,/home/insted-ubuntu/Documents/Github/Ground-Station-Dashboard/docker-compose.dev.yml,/home/insted-ubuntu/Documents/Github/Ground-Station-Dashboard/docker-compose.station-schedule.yml,/tmp/claude-1000/-home-insted-ubuntu-Documents-Github/c41dc8b5-b143-4581-9bdb-7fcb5b110f0e/scratchpad/docker-compose.station-schedule.yml
```

## GET /api/health

```json
{
    "ok": true,
    "version": "0.1.0",
    "uptime_s": 26496.4,
    "mock": true,
    "components": {
        "tle": "ok",
        "rotctld": "ok",
        "predictor": "ok",
        "rig": "ok",
        "satnogs": "ok",
        "campaign": "ok",
        "schedule": "ok"
    }
}
```

## GET /api/config (station, features, pinned)

```json
{
 "station": {
  "id": 5024,
  "name": "INSTED-Ground Station(UHF)",
  "lat": 13.823781779271652,
  "lon": 100.51295302800892,
  "alt_m": 60.0,
  "grid": "OK03gt",
  "min_elevation_deg": 0.0,
  "min_culmination_deg": 10.0,
  "timezone": "Asia/Bangkok"
 },
 "default_norad": 67683,
 "pinned_norad": [
  67683
 ],
 "features": {
  "globe3d": true,
  "rotator": true,
  "rotator_control": false
 },
 "mock": true
}
```

## GET /api/schedule/config

```json
{
 "station_id": 5024,
 "station_id_is_override": true,
 "db_token_set": "<redacted>",
 "network_token_set": "<redacted>",
 "campaign_auto_commit_enabled": true,
 "campaign_max_per_station": 8,
 "campaign_max_total": 1000,
 "campaign_loop_until_exhausted": true,
 "campaign_transmitter_policy": "any",
 "campaign_transmitter_uuid": "UatCXtfDnoBPeVBGHgj4Bc",
 "campaign_fallback_transmitter_uuids": [
  "JR28wAEjmpuDQ4FrPWAiwf"
 ],
 "auto_run_enabled": false,
 "auto_run_chain_campaign": true,
 "auto_run_mode": "times",
 "auto_run_times": [
  "06:00",
  "18:00"
 ],
 "auto_run_interval_min": 30,
 "auto_run_last_fire_utc": "2026-11-22T23:00:00.000748+00:00",
 "auto_run_next_utc": null,
 "schedule_hours": 24.0,
 "min_culmination_deg": 8.0,
 "only_priority": true,
 "max_observation_minutes": 30,
 "start_lead_minutes": 10,
 "run_timeout_s": 1800,
 "timezone": "Asia/Bangkok",
 "cli_version": "satnogs-auto-scheduler 0.5.dev17+g0f7ec0177"
}
```

## backend/data-dev/campaign_last_submit.json

```json
{
  "at": "2026-12-17T11:25:24.629179+00:00",
  "trigger": "auto"
}
```

## Page panels (h2 headings of GET /)

- Display settings
- Ground track 
- Camera 
- Orbit 
- Next pass
- Rotator 
- Radio 
- Last signal 
- Decoded frames
- Satellite
- SatNOGS 5024
- Grafana
- Station Schedule 
