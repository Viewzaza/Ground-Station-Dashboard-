# Wiki Index

The catalog of all pages in this wiki. Each entry: a wikilink to the page and a one-line summary. The LLM reads this first when answering queries to identify candidate pages.

Keep summaries tight — one line each. The index is engineered to be cheap to read; a fat index defeats its purpose.

When this file exceeds ~300 lines or the wiki passes ~150 pages, shard into `wiki/indexes/<type>.md` and replace this file with a directory of shards. See the `scaling-playbook.md` reference in the `llm-wiki` skill for the migration procedure.

---

## Sources

- [[ground-station-dashboard-readme]] — Project README: panels, architecture, deployment, Station Schedule, design decisions, hardware.
- [[ground-station-dashboard-deploy-config]] — Compose files, Caddyfile and Network Campaign settings from the repo.
- [[dashboard-8080-live-snapshot-2026-12-18]] — Runtime state of the localhost:8080 stack: containers, health, schedule and campaign config.

## Entities

- [[ground-station-dashboard]] — The project: components, panels, features, deployments; start here.
- [[satnogs-station-5024]] — INSTED UHF ground station: location, hardware, operating facts.
- [[knacksat-2]] — Mission satellite NORAD 67683: transmitters, UUIDs, booking.
- [[satnogs]] — SatNOGS Network and DB APIs and their quirks.
- [[satnogs-auto-scheduler]] — Official LSF booking tool, run as an AGPL-isolated subprocess.
- [[go2rtc]] — Camera bridge: fallback chain, WebRTC candidates, "CAMERA DOWN" causes.
- [[spid-rot2prog-rotator]] — SPID 901 rotator via rotctld: ranges, serial limits, one socket.
- [[station-schedule-dev-stack]] — The gs-station-schedule stack on localhost:8080 and its open questions.

## Concepts

- [[station-schedule]] — Booking station 5024's own passes: always real, reconciliation, auto run, TLE screen.
- [[priority-file-format]] — Strict three-column priority file and its pitfalls.
- [[network-campaign]] — Booking other SatNOGS stations for KNACKSAT-2; defaults vs live settings.
- [[rotator-control-interlock]] — Four gates before the antenna may move; never moved yet.
- [[celestrak-tle-rate-limiting]] — Celestrak IP bans and why the TLE cache volume is a rate limiter.
- [[decoded-frames]] — Frame panel sources, strict AX.25 parsing, network-wide view.
- [[mock-mode]] — GS_MOCK, GS_OFFLINE, GS_CAMPAIGN_MOCK: what each simulates; README contradiction.
- [[docker-deployment]] — Compose services, Caddy routing, VM sizing, LAN networking, deploy checklist.
- [[dashboard-visual-design]] — Light chrome, dark instrument windows, three data hues.

## Synthesis

(populated as query answers are filed back)
