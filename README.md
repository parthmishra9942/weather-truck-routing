# Weather-Aware Truck Routing

React + Django app that compares three truck routes by forecast weather, load weight and travel time.

**Live demo:** https://weather-truck-routing-f2d2.onrender.com (free hosting, so the first load can be slow)

![The planner showing a trip from Casper to Amarillo](docs/screenshot.jpg)

## Features
- Three routes with the recommended one explained in plain words.
- The chosen route is coloured stretch by stretch with its risk level.
- A 0-48 hour slider with play, moving the truck along the route over the weather heatmap.
- Checkpoint table: select a row to fly to that point.

## Run locally
    cd frontend && npm install && npm run build
    cd ../backend && pip install -r requirements.txt && python manage.py runserver
Open http://localhost:8000. For front-end hot reload, run `npm run dev` with the backend on port 8000.
Tests: `python manage.py test planner`. Hosting: `Dockerfile` and `render.yaml` (Render).

## How it works
1. Places are geocoded ('City, ST' and 'lat,lon' offline, anything else through Nominatim).
2. OSRM gives the routes. It often returns fewer than three alternatives, so extra routes are built through side points.
3. Checkpoints are placed every 10, 25 or 50 miles. Each ETA is the departure plus the matching share of the drive time.
4. Open-Meteo gives the hourly forecast at each ETA, cached per 0.2 degree cell so routes share lookups.
5. Each checkpoint gets the worst of its wind, rain and snow level, then the load rules apply.

## Recommendation
Routes are ordered by: No Travel miles, Severe miles, High miles, average risk, travel time.
Each checkpoint stands for the road halfway to its neighbours.

## Heatmap
A distance-weighted field over points along and beside the routes. Colour is the worst condition as a share of its
No Travel limit. All 49 hours arrive with the plan, so the slider redraws without new requests.

## Assumptions and limits
- A value exactly on a shared threshold takes the higher level.
- The routing is OSRM's car profile, so bridge heights and truck restrictions are not considered.
- Driver rest breaks are not added to ETAs.
- OSRM, Nominatim and Open-Meteo are free public services with rate limits.
