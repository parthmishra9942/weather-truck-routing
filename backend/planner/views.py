import json
from datetime import datetime, timedelta, timezone

from django.http import JsonResponse
from django.views.decorators.http import require_POST

from .geo import PlanError
from .service import build_plan


def parse(body):
    try:
        data = json.loads(body)
        origin, destination = str(data["origin"]).strip(), str(data["destination"]).strip()
        departure = datetime.fromisoformat(str(data["departure"]).replace("Z", "+00:00"))
        load_lb = float(data["load_lb"])
        spacing = int(data.get("spacing", 25))
    except (ValueError, KeyError, TypeError) as error:
        raise PlanError("Send origin, destination, departure (ISO time) and load_lb.") from error
    if not origin or not destination:
        raise PlanError("Origin and destination are required.")
    if departure.tzinfo is None:
        raise PlanError("The departure time needs a timezone.")
    now = datetime.now(timezone.utc)
    if not now - timedelta(hours=1) <= departure <= now + timedelta(days=14):
        raise PlanError("Departure must be between now and 14 days from now.")
    if not 0 <= load_lb <= 80_000:
        raise PlanError("Load weight must be between 0 and 80,000 lb.")
    if spacing not in (10, 25, 50):
        raise PlanError("Spacing must be 10, 25 or 50 miles.")
    return origin, destination, departure, load_lb, spacing


@require_POST
def plan(request):
    try:
        return JsonResponse(build_plan(*parse(request.body)))
    except PlanError as error:
        return JsonResponse({"error": str(error)}, status=422)
