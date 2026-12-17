---
type: concept
title: "Priority file format"
tags: [scheduler, config]
sources: [ground-station-dashboard-readme]
created: 2026-12-18
updated: 2026-12-18
---

# Priority file format

The list of satellites [[station-schedule]] asks [[satnogs-auto-scheduler]] to book. Its whole contract is a strict three-column, single-space format, because the tool reads it with `csv.reader(delimiter=" ")` and discards any line that is not exactly three fields ([[ground-station-dashboard-readme]]):

```
67683 1.000 UatCXtfDnoBPeVBGHgj4Bc
```

NORAD id, weight, transmitter UUID.

## Rules

- Single spaces; no aligned columns, no tabs, no fourth column.
- NORAD ids written bare: ids are matched as strings, so `067683` matches nothing.
- A file the tool cannot parse gives an empty list, and with `-f` that is a run that books nothing and exits 0 looking healthy.

## Dashboard-side extras

- Older dashboard versions wrote a fourth `manual` column and `-` placeholders; `_migrate_priority_files()` rewrites such files once at startup and keeps a `.bak`.
- Auto/Manual mode per row and rows with no pinned transmitter live in a `<slug>.meta.json` sidecar. Unpinned rows get a transmitter chosen at run time.
- Named priority lists are managed through `/api/schedule/priority-lists`.
