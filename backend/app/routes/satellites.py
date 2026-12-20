from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request

router = APIRouter()


@router.get("/satellites")
async def satellites(request: Request, q: str = Query("", max_length=64)) -> dict:
    """The selector's catalogue: Celestrak's amateur group plus every satellite
    SatNOGS DB has in orbit with elements. Pinned satellites sort first."""
    items = request.app.state.tles.catalog()
    if not q:
        # The whole catalogue: the selector filters it in the browser, so a cap
        # here would hide every satellite past it (with SatNOGS that is about
        # 1,500 entries, some 75 kB, where a cap of 500 stopped at "H").
        return {"count": len(items), "items": items}
    needle = q.lower()
    items = [
        it for it in items
        if needle in it["name"].lower() or needle in str(it["norad"])
    ]
    return {"count": len(items), "items": items[:500]}


@router.get("/satellites/receivable")
async def satellites_receivable(request: Request) -> dict:
    """Which satellites the station's antennas can receive, keyed by NORAD id,
    with the downlinks that qualify. Separate from /satellites so the selector
    never waits on SatNOGS: the marks arrive when this does."""
    service = getattr(request.app.state, "schedule_service", None)
    if service is None:
        raise HTTPException(503, "the schedule service is not running")
    try:
        return await service.receivable()
    except Exception as exc:
        raise HTTPException(503, f"SatNOGS data unavailable: {exc}") from exc


@router.get("/tle")
async def tle(request: Request, norad: int) -> dict:
    info = request.app.state.tles.get(norad)
    if info is None:
        raise HTTPException(404, f"no elements for NORAD {norad}")
    return info.model_dump(mode="json")


@router.post("/tle/refresh")
async def tle_refresh(request: Request) -> dict:
    """Force a refresh. The 2 h floor still applies — Celestrak enforces it
    with HTTP 403 and firewalls repeat offenders, so this is not a bypass."""
    store = request.app.state.tles
    if store.is_fresh:
        raise HTTPException(
            429,
            f"cache is {store.cache_age_s:.0f}s old; the minimum interval is "
            f"{request.app.state.settings.tle_ttl_s}s",
        )
    fetched = await store.refresh()
    return {"fetched": fetched, "count": len(store)}
