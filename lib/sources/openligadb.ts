import { appSourceUserAgent } from "@/config/brand";
import { fetchJson } from "@/lib/sources/fetcher";
import {
  asArray,
  asNumber,
  asRecord,
  asString,
  asStringOrNumber,
  createBaseEvent,
  eventId,
  getEventStatus,
  isInRange,
  parseDate,
} from "@/lib/sources/normalize";
import type {
  CompetitionSourceConfig,
  DateRange,
  FetchOptions,
  SourceAdapter,
  SourceBatch,
} from "@/types/source";
import type { Event, Participant } from "@/types/event";

const BASE_URL = "https://api.openligadb.de";

interface CachedEvent {
  event: Event;
  expiresAt: number;
  stale: boolean;
}

const eventCache = new Map<string, CachedEvent>();

const getEventCacheKey = (
  competition: CompetitionSourceConfig,
  providerEventId: string,
): string => `${competition.id}:${providerEventId}`;

const getRows = (value: unknown): Record<string, unknown>[] => {
  const rows = asArray(value);
  if (rows.length > 0) {
    return rows.flatMap((row) => {
      const record = asRecord(row);
      return record ? [record] : [];
    });
  }

  const record = asRecord(value);
  return record ? [record] : [];
};

const getSeasons = (
  mapping: string,
  range: DateRange,
): { shortcut: string; years: number[] } | undefined => {
  const separator = mapping.lastIndexOf("@");
  const shortcut =
    separator < 0 ? mapping : mapping.slice(0, separator);
  const fixedSeason =
    separator < 0 ? undefined : Number(mapping.slice(separator + 1));

  if (!shortcut || (fixedSeason !== undefined && !Number.isInteger(fixedSeason))) {
    return undefined;
  }
  if (fixedSeason !== undefined) {
    return { shortcut, years: [fixedSeason] };
  }

  const seasonStart = (date: Date): number =>
    date.getUTCFullYear() - (date.getUTCMonth() < 6 ? 1 : 0);
  const firstYear = seasonStart(range.from);
  const lastYear = seasonStart(range.to);
  const years: number[] = [];

  for (let year = firstYear; year <= lastYear; year += 1) {
    years.push(year);
  }

  return { shortcut, years };
};

const getTeam = (
  value: unknown,
  fallbackId: string,
): Participant | undefined => {
  const team = asRecord(value);
  const name = asString(team?.teamName);
  if (!name) {
    return undefined;
  }

  const id = asStringOrNumber(team?.teamId);
  const abbreviation =
    asString(team?.shortName) ?? asString(team?.tla);

  return {
    id: id === undefined ? fallbackId : String(id),
    name,
    ...(abbreviation ? { abbreviation } : {}),
  };
};

const getFinalScore = (
  value: unknown,
): { home: number; away: number; label: string } | undefined => {
  const finalResult = getRows(value).find((result) => {
    const name = (asString(result.resultName) ?? "").toLowerCase();
    return (
      name.includes("final") ||
      name.includes("end") ||
      name.includes("full time")
    );
  });
  if (!finalResult) {
    return undefined;
  }

  const home = asNumber(finalResult.pointsTeam1);
  const away = asNumber(finalResult.pointsTeam2);
  if (home === undefined || away === undefined) {
    return undefined;
  }

  return {
    home,
    away,
    label: asString(finalResult.resultName) ?? "Final score",
  };
};

const getVenue = (value: unknown): string | undefined => {
  const location = asRecord(value);
  const stadium = asString(location?.locationStadium);
  const city = asString(location?.locationCity);
  if (stadium && city) {
    return `${stadium}, ${city}`;
  }
  return stadium ?? city;
};

const normalizeMatch = (
  match: Record<string, unknown>,
  competition: CompetitionSourceConfig,
  fetchedAt: string,
): Event | undefined => {
  const providerId = asStringOrNumber(match.matchID);
  const startTime = parseDate(match.matchDateTimeUTC);
  const id = providerId === undefined ? undefined : String(providerId);
  const home = id ? getTeam(match.team1, `${id}-home`) : undefined;
  const away = id ? getTeam(match.team2, `${id}-away`) : undefined;

  if (!id || !startTime || !home || !away) {
    return undefined;
  }

  const finalScore =
    match.matchIsFinished === true
      ? getFinalScore(match.matchResults)
      : undefined;
  const groupName = asString(asRecord(match.group)?.groupName);
  const venue = getVenue(match.location);
  const statusText =
    asString(match.matchStatus) ?? asString(match.status);
  const status =
    match.matchIsFinished === true
      ? "finished"
      : statusText
        ? getEventStatus(statusText)
        : "scheduled";

  return {
    ...createBaseEvent(
      competition,
      "openligadb",
      eventId("openligadb", competition, id),
      startTime,
      fetchedAt,
    ),
    ...(groupName ? { name: groupName } : {}),
    status,
    participants: [
      ...(finalScore ? [{ ...home, score: finalScore.home }] : [home]),
      ...(finalScore ? [{ ...away, score: finalScore.away }] : [away]),
    ],
    ...(finalScore
      ? {
          result: {
                summary: `${finalScore.label}: ${finalScore.home} - ${finalScore.away}`,
            entries: [
              { participantId: home.id, score: finalScore.home },
              { participantId: away.id, score: finalScore.away },
            ],
          },
        }
      : {}),
    ...(venue ? { venue } : {}),
  };
};

const requestMatches = async (
  competition: CompetitionSourceConfig,
  shortcut: string,
  season: number,
  options: FetchOptions,
) => {
  const url = `${BASE_URL}/getmatchdata/${encodeURIComponent(
    shortcut,
  )}/${season}`;
  return fetchJson<unknown>(url, {
    sourceId: "openligadb",
    ttlSeconds: competition.cacheTTL.schedule,
    forceRefresh: options.forceRefresh,
    headers: { "User-Agent": appSourceUserAgent },
    rateLimitKey: competition.id,
  });
};

export const openLigaDbAdapter: SourceAdapter = {
  id: "openligadb",

  async fetchEvents(
    competition: CompetitionSourceConfig,
    range: DateRange,
    options: FetchOptions,
  ): Promise<SourceBatch> {
    const now = Date.now();
    for (const [key, cached] of eventCache) {
      if (cached.expiresAt <= now) {
        eventCache.delete(key);
      }
    }

    const mapping = competition.sourceCompetitionIds.openligadb;
    const league = mapping ? getSeasons(mapping, range) : undefined;
    if (!league) {
      return { events: [], stale: false, warnings: [] };
    }

    const payloads = await Promise.all(
      league.years.map((year) =>
        requestMatches(competition, league.shortcut, year, options),
      ),
    );
    const events = new Map<string, Event>();
    let missingVenueCount = 0;
    const warnings = payloads.flatMap((payload) =>
      payload.warning ? [payload.warning] : [],
    );

    for (const payload of payloads) {
      for (const match of getRows(payload.data)) {
        const event = normalizeMatch(
          match,
          competition,
          payload.fetchedAt,
        );
        if (event && isInRange(event.startTime, range)) {
          events.set(event.id, event);
          const providerEventId = asStringOrNumber(match.matchID);
          if (providerEventId !== undefined) {
            eventCache.set(
              getEventCacheKey(competition, String(providerEventId)),
              {
                event,
                expiresAt:
                  Date.now() + competition.cacheTTL.schedule * 1000,
                stale: payload.stale,
              },
            );
          }
          if (!event.venue) {
            missingVenueCount += 1;
          }
        }
      }
    }
    if (missingVenueCount > 0) {
      warnings.push(
        `OpenLigaDB returned ${missingVenueCount} event(s) without venue data; no venue was inferred.`,
      );
    }

    return {
      events: [...events.values()].sort(
        (left, right) =>
          Date.parse(left.startTime) - Date.parse(right.startTime),
      ),
      stale: payloads.some((payload) => payload.stale),
      warnings: [...new Set(warnings)],
    };
  },

  async fetchEvent(
    competition: CompetitionSourceConfig,
    providerEventId: string,
    options: FetchOptions,
  ): Promise<SourceBatch> {
    const key = getEventCacheKey(competition, providerEventId);
    const cached = eventCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        events: [cached.event],
        stale: cached.stale,
        warnings: [],
      };
    }
    if (cached) {
      eventCache.delete(key);
    }

    const url = `${BASE_URL}/getmatchdata/${encodeURIComponent(
      providerEventId,
    )}`;
    const payload = await fetchJson<unknown>(url, {
      sourceId: "openligadb",
      ttlSeconds: competition.cacheTTL.schedule,
      forceRefresh: options.forceRefresh,
      headers: { "User-Agent": appSourceUserAgent },
      rateLimitKey: competition.id,
    });
    const match = getRows(payload.data)[0];
    const event = match
      ? normalizeMatch(match, competition, payload.fetchedAt)
      : undefined;
    if (event) {
      eventCache.set(key, {
        event,
        expiresAt: Date.now() + competition.cacheTTL.schedule * 1000,
        stale: payload.stale,
      });
    }

    return {
      events: event ? [event] : [],
      stale: payload.stale,
      warnings: [
        ...(payload.warning ? [payload.warning] : []),
        ...(!event ? ["OpenLigaDB returned no matching event record."] : []),
      ],
    };
  },
};
