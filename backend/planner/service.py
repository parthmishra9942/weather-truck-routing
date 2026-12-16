from datetime import timedelta

from . import geo, risk, weather

CORRIDOR_STEP_MILES = 40
CORRIDOR_OFFSET_MILES = 30
HEATMAP_HOURS = 48


def corridor_points(routes):
    """A band of points along every route and to either side of it, without duplicates."""
    cells = {}
    for route in routes:
        line = geo.checkpoints(route, CORRIDOR_STEP_MILES)
        for i, point in enumerate(line):
            before, after = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            dlat, dlon = after["lat"] - before["lat"], after["lon"] - before["lon"]
            length = (dlat ** 2 + dlon ** 2) ** 0.5 or 1
            offset = CORRIDOR_OFFSET_MILES / 69
            for side in (-1, 0, 1):
                lat = point["lat"] + side * offset * dlon / length
                lon = point["lon"] - side * offset * dlat / length
                cells[weather.cell(lat, lon)] = (round(lat, 3), round(lon, 3))
    return list(cells.values())


def intensity(value):
    """0 to 1 for the heatmap: how close the worst condition is to its No Travel limit."""
    return round(min(1.0, max(value["wind_mph"] / 55, value["rain_in"] / 1.0, value["snow_in"] / 3.0)), 2)


def build_plan(origin, destination, departure, load_lb, spacing):
    start, end = geo.geocode(origin), geo.geocode(destination)
    routes = geo.three_routes(start, end)
    lines = [geo.checkpoints(route, spacing) for route in routes]
    corridor = corridor_points(routes)
    forecast = weather.forecasts([(c["lat"], c["lon"]) for line in lines for c in line] + corridor)

    results = []
    for number, (route, line) in enumerate(zip(routes, lines), start=1):
        checkpoints = []
        for point in line:
            eta = departure + timedelta(hours=route["duration_hours"] * point.pop("fraction"))
            value = weather.at(forecast[weather.cell(point["lat"], point["lon"])], eta)
            level, cause = risk.assess(value, load_lb)
            checkpoints.append({**point, "eta": eta.isoformat(), "level": level, "cause": cause, **value})
        step = max(1, len(route["points"]) // 1200)
        results.append({
            "id": number,
            "distance_miles": round(route["distance_miles"], 1),
            "duration_hours": round(route["duration_hours"], 2),
            "arrival": checkpoints[-1]["eta"],
            "geometry": [[round(a, 4), round(b, 4)] for a, b in route["points"][::step] + [route["points"][-1]]],
            "checkpoints": checkpoints,
            "summary": risk.summarise(checkpoints),
        })

    best = min(results, key=risk.rank_key)
    stamp = int(departure.timestamp()) // 3600 * 3600
    heat = []
    for lat, lon in corridor:
        hours = forecast[weather.cell(lat, lon)]
        series = [intensity(hours[t]) if t in hours else 0 for t in range(stamp, stamp + (HEATMAP_HOURS + 1) * 3600, 3600)]
        heat.append([lat, lon, series])

    return {
        "origin": {"query": origin, "lat": start[0], "lon": start[1]},
        "destination": {"query": destination, "lat": end[0], "lon": end[1]},
        "departure": departure.isoformat(),
        "routes": results,
        "recommended_id": best["id"],
        "do_not_travel": best["summary"]["miles_by_level"]["No Travel"] > 0 or best["summary"]["worst_level"] == 4,
        "levels": risk.LEVELS,
        "heatmap": heat,
    }
