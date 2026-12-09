# Data sources and commercial-use terms

The app only registers sources whose published data license permits commercial use. Source adapters run on the server, cache provider responses, and expose normalized events through the app API. No fixtures or scores are hardcoded.

## Active source

| Provider | License and coverage | Attribution |
| --- | --- | --- |
| [OpenLigaDB](https://www.openligadb.de/) | Match data is licensed under [ODbL 1.0](https://www.openligadb.de/en/license), which explicitly permits commercial use. The API is currently free and does not require registration; its access terms may change. The app maps the Premier League, Bundesliga, UEFA Champions League, UEFA Europa League, and FIFA World Cup when the provider has matching records. | Data from OpenLigaDB (www.openligadb.de), licensed under ODbL 1.0 |

### License and API conditions

- Credit OpenLigaDB wherever users can find the data; this notice is shown in the site footer and on the resources page.
- If the app publicly distributes a modified database, the database must remain under ODbL 1.0. The normalized event data exposed by this app is made available under ODbL 1.0; this does not license the app's code under ODbL.
- OpenLigaDB's API terms ask clients to use one central cache, provide a meaningful User-Agent with an operator contact, and make no more than one request every 30-60 seconds per league during live matches. Outside live matches, a few requests per day are usually enough. The adapter enforces a 60-second per-competition request interval and caches schedules for six hours.
- The configured User-Agent is `OSNF Sports/1.0 (+mailto:contactosnfhere@gmail.com)`.
- The provider's records are community-entered and are not guaranteed to be accurate, complete, or timely. API availability is not guaranteed.
- The data license does not grant rights to club names, trademarks, crests, or externally hosted images. The app does not load provider-supplied team image URLs. Those separate rights must be assessed before commercial publication.

See the official [data license](https://www.openligadb.de/en/license), [API terms](https://www.openligadb.de/en/terms-of-use), and [ODbL 1.0 text](https://opendatacommons.org/licenses/odbl/1-0/).
The provider labels its English license and API-terms pages as courtesy translations; the authoritative German pages are the [data license](https://www.openligadb.de/lizenz) and [API terms](https://www.openligadb.de/nutzungsbedingungen).

## Coverage and verification

The following season endpoints returned HTTP 200 and real records during source verification:

| Competition | Endpoint | Raw season records |
| --- | --- | ---: |
| Premier League | `https://api.openligadb.de/getmatchdata/pl/2026` | 380 |
| Bundesliga | `https://api.openligadb.de/getmatchdata/bl1/2026` | 306 |
| UEFA Champions League | `https://api.openligadb.de/getmatchdata/ucl/2026` | 144 |
| UEFA Europa League | `https://api.openligadb.de/getmatchdata/uel2026/2026` | 144 |
| FIFA World Cup | `https://api.openligadb.de/getmatchdata/wm2026_xlife/2026` | 48 |

The adapter reads the provider's explicit `matchDateTimeUTC` field and filters results against the requested UTC range. It does not use external team-logo URLs. Competition availability depends on the provider's current league catalog and community-maintained records; a zero event count means no matching event was returned, not that the competition has no scheduled matches.

No commercially cleared data source is currently configured for Cricket or Motorsport, or for La Liga, Serie A, Ligue 1, Copa del Rey, FA Cup, World Cup qualifiers, Women's Super League, or Liga F. Those competitions remain unavailable in `/api/health`; the app does not invent or substitute events.

### Latest seven-day check

`npm run check:sources` ran from `2026-12-09T09:19:47Z` through `2026-12-16T09:19:47Z` and returned 46 real events: 46 Football, 0 Motorsport, and 0 Cricket.

| Sport | Competition | Real events | Availability |
| --- | --- | ---: | --- |
| Football | Premier League | 10 | Available |
| Football | La Liga | 0 | Unavailable: no commercially cleared source |
| Football | Serie A | 0 | Unavailable: no commercially cleared source |
| Football | Bundesliga | 9 | Available |
| Football | Ligue 1 | 0 | Unavailable: no commercially cleared source |
| Football | UEFA Champions League | 9 | Available |
| Football | Copa del Rey | 0 | Unavailable: no commercially cleared source |
| Football | FIFA World Cup | 0 | Available; no events in this range |
| Football | UEFA Europa League | 18 | Available |
| Football | FA Cup | 0 | Unavailable: no commercially cleared source |
| Football | FIFA World Cup Qualifiers | 0 | Unavailable: no commercially cleared source |
| Football | Women's Super League | 0 | Unavailable: no commercially cleared source |
| Football | Liga F | 0 | Unavailable: no commercially cleared source |
| Motorsport | Formula One | 0 | Unavailable: no commercially cleared source |
| Motorsport | MotoGP | 0 | Unavailable: no commercially cleared source |
| Motorsport | World Rally Championship | 0 | Unavailable: no commercially cleared source |
| Motorsport | World Endurance Championship / Le Mans | 0 | Unavailable: no commercially cleared source |
| Motorsport | IndyCar | 0 | Unavailable: no commercially cleared source |
| Motorsport | NASCAR | 0 | Unavailable: no commercially cleared source |
| Cricket | International Cricket (Men) | 0 | Unavailable: no commercially cleared source |
| Cricket | International Cricket (Women) | 0 | Unavailable: no commercially cleared source |
| Cricket | Indian Premier League | 0 | Unavailable: no commercially cleared source |
| Cricket | Women's Premier League | 0 | Unavailable: no commercially cleared source |
| Cricket | Big Bash League | 0 | Unavailable: no commercially cleared source |
| Cricket | Women's Big Bash League | 0 | Unavailable: no commercially cleared source |

The check also found 34 returned events without venue data (Premier League 10, Champions League 9, Europa League 15). Venues are not inferred; the API response includes a warning and `npm run check:sources` lists the affected event IDs.

This document summarizes the published provider terms and is not legal advice or a guarantee against third-party rights claims. Review the linked terms before a commercial launch.
