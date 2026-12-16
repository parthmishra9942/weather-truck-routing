"""Hourly forecasts from Open-Meteo, cached per grid cell so overlapping routes share lookups."""
from datetime import datetime, timezone

import requests
from django.core.cache import cache

from .geo import PlanError

URL = "https://api.open-meteo.com/v1/forecast"
CELL = 0.2  # degrees, about 14 miles
BATCH = 100


def cell(lat, lon):
    return round(round(lat / CELL) * CELL, 1), round(round(lon / CELL) * CELL, 1)


def _key(c):
    return f"wx:{c[0]}:{c[1]}"


def forecasts(points):
    """{cell: {hour_timestamp: weather}} for every (lat, lon) given."""
    wanted = {cell(*p) for p in points}
    found = {c: cache.get(_key(c)) for c in wanted}
    missing = sorted(c for c, value in found.items() if value is None)
    for start in range(0, len(missing), BATCH):
        batch = missing[start:start + BATCH]
        for c, hours in zip(batch, _fetch(batch)):
            found[c] = hours
            cache.set(_key(c), hours, 1800)
    return found


def _fetch(cells):
    params = {
        "latitude": ",".join(str(c[0]) for c in cells),
        "longitude": ",".join(str(c[1]) for c in cells),
        "hourly": "wind_speed_10m,rain,showers,snowfall",
        "wind_speed_unit": "mph",
        "precipitation_unit": "inch",
        "timeformat": "unixtime",
        "forecast_days": 16,
    }
    try:
        response = requests.get(URL, params=params, timeout=30)
        if response.status_code == 429:
            raise PlanError("The free weather service is rate limited. Wait a minute or use wider spacing.")
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError) as error:
        raise PlanError("The weather service is unavailable. Try again shortly.") from error
    if isinstance(data, dict):
        data = [data]
    result = []
    for location in data:
        hourly = location["hourly"]
        result.append({
            stamp: {
                "wind_mph": wind or 0,
                "rain_in": (rain or 0) + (showers or 0),
                "snow_in": snow or 0,
            }
            for stamp, wind, rain, showers, snow in zip(
                hourly["time"], hourly["wind_speed_10m"], hourly["rain"], hourly["showers"], hourly["snowfall"]
            )
        })
    return result


def at(hours, when: datetime):
    stamp = int(when.astimezone(timezone.utc).timestamp())
    stamp = (stamp + 1800) // 3600 * 3600
    value = hours.get(stamp)
    if value is None:
        raise PlanError("Part of this trip is beyond the 16-day forecast. Choose an earlier departure.")
    return value
