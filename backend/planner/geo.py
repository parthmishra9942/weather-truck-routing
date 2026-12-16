"""Geocoding, routing and distance maths."""
import math
import re

import requests
from django.core.cache import cache

from . import places

OSRM_URL = "https://router.project-osrm.org/route/v1/driving/{}"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
HEADERS = {"User-Agent": "weather-truck-routing/1.0"}
METERS_PER_MILE = 1609.344


class PlanError(Exception):
    pass


def geocode(text):
    text = text.strip()
    match = re.fullmatch(r"(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)", text)
    if match:
        return float(match[1]), float(match[2])
    parts = [p.strip() for p in text.split(",")]
    if len(parts) == 2 and len(parts[1]) == 2:
        found = places.lookup(*parts)
        if found:
            return found
    key = "geo:" + re.sub(r"\W+", "-", text.lower())
    found = cache.get(key)
    if found:
        return found
    try:
        response = requests.get(
            NOMINATIM_URL, params={"q": text, "format": "jsonv2", "limit": 1}, headers=HEADERS, timeout=10
        )
        response.raise_for_status()
        results = response.json()
    except (requests.RequestException, ValueError) as error:
        raise PlanError("The geocoding service is unavailable. Try 'City, ST' or 'lat,lon'.") from error
    if not results:
        raise PlanError(f"Could not find '{text}'.")
    found = float(results[0]["lat"]), float(results[0]["lon"])
    cache.set(key, found, 86400)
    return found


def miles_between(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 3958.8 * math.asin(math.sqrt(h))


def _osrm(points, alternatives):
    coordinates = ";".join(f"{lon:.5f},{lat:.5f}" for lat, lon in points)
    params = {"overview": "full", "geometries": "geojson"}
    if alternatives:
        params["alternatives"] = "3"
    try:
        data = requests.get(OSRM_URL.format(coordinates), params=params, headers=HEADERS, timeout=25).json()
    except (requests.RequestException, ValueError) as error:
        raise PlanError("The routing service is unavailable. Try again shortly.") from error
    if data.get("code") != "Ok":
        return []
    return [
        {
            "distance_miles": r["distance"] / METERS_PER_MILE,
            "duration_hours": r["duration"] / 3600,
            "points": [(lat, lon) for lon, lat in r["geometry"]["coordinates"]],
        }
        for r in data["routes"]
    ]


def detour_point(start, end, fraction):
    """A point off to one side of the straight line, used to force a different road."""
    mid = ((start[0] + end[0]) / 2, (start[1] + end[1]) / 2)
    dlat, dlon = end[0] - start[0], end[1] - start[1]
    return mid[0] + dlon * fraction, mid[1] - dlat * fraction


def _distinct(route, others):
    return all(abs(route["distance_miles"] - o["distance_miles"]) > 0.01 * o["distance_miles"] for o in others)


def three_routes(start, end):
    """The router rarely returns three alternatives, so fill the gap by routing via side points."""
    routes = []
    for route in _osrm([start, end], alternatives=True):
        if _distinct(route, routes):
            routes.append(route)
    if not routes:
        raise PlanError("No driving route was found between those places.")
    direct = min(r["duration_hours"] for r in routes)
    for fraction in (0.12, -0.12, 0.22, -0.22, 0.06, -0.06):
        if len(routes) >= 3:
            break
        for route in _osrm([start, detour_point(start, end, fraction), end], alternatives=False):
            if route["duration_hours"] <= direct * 1.6 and _distinct(route, routes):
                routes.append(route)
    return routes[:3]


def checkpoints(route, spacing):
    """Points every `spacing` road miles, each with the fraction of the drive completed."""
    points = route["points"]
    cumulative = [0.0]
    for a, b in zip(points, points[1:]):
        cumulative.append(cumulative[-1] + miles_between(a, b))
    total = cumulative[-1]
    scale = route["distance_miles"] / total if total else 1
    wanted, mile = [], 0.0
    while mile < route["distance_miles"] - spacing * 0.25:
        wanted.append(mile)
        mile += spacing
    wanted.append(route["distance_miles"])
    result, i = [], 0
    for mile in wanted:
        target = mile / scale
        while i < len(points) - 2 and cumulative[i + 1] < target:
            i += 1
        span = cumulative[i + 1] - cumulative[i]
        t = min(max((target - cumulative[i]) / span, 0), 1) if span else 0
        lat = points[i][0] + t * (points[i + 1][0] - points[i][0])
        lon = points[i][1] + t * (points[i + 1][1] - points[i][1])
        result.append({"mile": round(mile, 1), "lat": round(lat, 4), "lon": round(lon, 4),
                       "fraction": mile / route["distance_miles"] if route["distance_miles"] else 0})
    return result
