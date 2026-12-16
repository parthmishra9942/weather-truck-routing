from datetime import datetime, timedelta, timezone
from unittest import mock

from django.test import SimpleTestCase

from . import geo, risk, weather


class RiskRuleTests(SimpleTestCase):
    def test_wind_thresholds(self):
        for mph, level in [(24.9, 0), (25, 1), (35, 2), (45, 3), (54.9, 3), (55, 4)]:
            self.assertEqual(risk.wind_level(mph, 10_000), level, mph)

    def test_load_rules(self):
        self.assertEqual(risk.wind_level(45, 30_000), risk.SEVERE)
        self.assertEqual(risk.wind_level(45, 30_001), risk.NO_TRAVEL)
        self.assertEqual(risk.wind_level(35, 40_000), risk.HIGH)
        self.assertEqual(risk.wind_level(35, 40_001), risk.SEVERE)
        self.assertEqual(risk.wind_level(55, 0), risk.NO_TRAVEL)

    def test_rain_and_snow(self):
        self.assertEqual([risk.rain_level(v) for v in (0.09, 0.10, 0.25, 0.50, 1.00, 1.01)], [0, 1, 2, 3, 3, 4])
        self.assertEqual([risk.snow_level(v) for v in (0.4, 0.5, 1.0, 2.0, 3.0, 3.1)], [0, 1, 2, 3, 3, 4])

    def test_fewest_severe_miles_beats_shorter_time(self):
        def route(severe, high, hours):
            miles = {"No Travel": 0, "Severe": severe, "High": high}
            return {"summary": {"miles_by_level": miles, "average_risk": 0}, "duration_hours": hours}

        safe, quick = route(0, 100, 20), route(10, 0, 10)
        self.assertIs(min([quick, safe], key=risk.rank_key), safe)


class PlanApiTests(SimpleTestCase):
    def body(self, **extra):
        departure = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
        return {"origin": "Dallas, TX", "destination": "Houston, TX", "departure": departure,
                "load_lb": 35000, "spacing": 25, **extra}

    def post(self, body):
        return self.client.post("/api/plan", body, content_type="application/json")

    def test_rejects_bad_input(self):
        self.assertEqual(self.post(self.body(spacing=7)).status_code, 422)
        self.assertEqual(self.post({}).status_code, 422)

    def test_plan_with_mocked_services(self):
        route = {"distance_miles": 240.0, "duration_hours": 4.0, "points": [(32.78, -96.8), (29.76, -95.37)]}
        calm = {"wind_mph": 5, "rain_in": 0, "snow_in": 0}
        now = int(datetime.now(timezone.utc).timestamp()) // 3600 * 3600
        hours = {now + 3600 * i: calm for i in range(72)}
        with mock.patch.object(geo, "three_routes", return_value=[route]), mock.patch.object(
            weather, "forecasts", side_effect=lambda points: {weather.cell(*p): hours for p in points}
        ):
            response = self.post(self.body())
        data = response.json()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(data["recommended_id"], 1)
        self.assertEqual(len(data["heatmap"][0][2]), 49)
        self.assertFalse(data["do_not_travel"])
