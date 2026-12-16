"""The risk and load rules from the brief, and the route recommendation order."""

LEVELS = ["Low", "Moderate", "High", "Severe", "No Travel"]
LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = range(5)


def _level(value, moderate, high, severe, no_travel, no_travel_inclusive):
    if value > no_travel or (no_travel_inclusive and value == no_travel):
        return NO_TRAVEL
    if value >= severe:
        return SEVERE
    if value >= high:
        return HIGH
    if value >= moderate:
        return MODERATE
    return LOW


def wind_level(mph, load_lb):
    level = _level(mph, 25, 35, 45, 55, True)
    if level == SEVERE and load_lb > 30_000:
        return NO_TRAVEL
    if level == HIGH and load_lb > 40_000:
        return SEVERE
    return level


def rain_level(inches_per_hour):
    return _level(inches_per_hour, 0.10, 0.25, 0.50, 1.00, False)


def snow_level(inches_per_hour):
    return _level(inches_per_hour, 0.5, 1.0, 2.0, 3.0, False)


def assess(weather, load_lb):
    """Overall level is the worst of wind, rain and snow."""
    levels = {
        "wind": wind_level(weather["wind_mph"], load_lb),
        "rain": rain_level(weather["rain_in"]),
        "snow": snow_level(weather["snow_in"]),
    }
    cause = max(levels, key=levels.get)
    return levels[cause], cause if levels[cause] else None


def summarise(checkpoints):
    """Each checkpoint stands for the road halfway to its neighbours."""
    miles = [c["mile"] for c in checkpoints]
    edges = [miles[0]] + [(a + b) / 2 for a, b in zip(miles, miles[1:])] + [miles[-1]]
    spans = [b - a for a, b in zip(edges, edges[1:])]
    total = sum(spans) or 1
    by_level = {name: 0.0 for name in LEVELS}
    for checkpoint, span in zip(checkpoints, spans):
        by_level[LEVELS[checkpoint["level"]]] += span
    return {
        "miles_by_level": {name: round(value, 1) for name, value in by_level.items()},
        "average_risk": round(sum(c["level"] * s for c, s in zip(checkpoints, spans)) / total, 3),
        "worst_level": max(c["level"] for c in checkpoints),
    }


def rank_key(route):
    """No Travel first (it rules a route out), then the brief's order of preference."""
    summary = route["summary"]
    miles = summary["miles_by_level"]
    return (
        miles["No Travel"],
        miles["Severe"],
        miles["High"],
        summary["average_risk"],
        route["duration_hours"],
    )
