import {
  competitionById,
  competitions,
  sourceById,
  sources,
} from "@/config/sources";
import {
  fetchJson,
  getSourceHealth,
  markSourceKeyMissing,
  SourceFetchError,
} from "@/lib/sources/fetcher";
import { sourceAdapters } from "@/lib/sources";
import { appSourceUserAgent } from "@/config/brand";
import type { Event, Sport } from "@/types/event";
import type {
  CompetitionSourceConfig,
  DateRange,
  FetchOptions,
  SourceBatch,
  SourceHealthResponse,
} from "@/types/source";

export interface CompetitionEventCount {
  id: string;
  name: string;
  available: boolean;
  eventCount: number;
  reason?: string;
}

export interface EventsResult {
  events: Event[];
  competitionCounts: CompetitionEventCount[];
  warnings: string[];
  stale: boolean;
  failedCompetitions: string[];
  requestedSport?: Sport;
}

export interface EventDetailResult {
  event: Event | null;
  warnings: string[];
  stale: boolean;
}

export type CompetitionHealthStatus =
  | "unknown"
  | "working"
  | "stale"
  | "failing"
  | "rate-limited"
  | "unavailable";

export interface CompetitionHealth {
  id: string;
  status: CompetitionHealthStatus;
  lastCheckedAt: string | null;
  lastError: string | null;
  lastEventCount: number | null;
}

const competitionHealth = new Map<
  string,
  Omit<CompetitionHealth, "id">
>();

const recordCompetitionHealth = (
  competitionId: string,
  health: Omit<CompetitionHealth, "id">,
): void => {
  competitionHealth.set(competitionId, health);
};

export const getCompetitionHealth = (
  competition: CompetitionSourceConfig,
): CompetitionHealth => {
  const recorded = competitionHealth.get(competition.id);
  return {
    id: competition.id,
    status: competition.available
      ? recorded?.status ?? "unknown"
      : "unavailable",
    lastCheckedAt: recorded?.lastCheckedAt ?? null,
    lastError: recorded?.lastError ?? competition.unavailableReason ?? null,
    lastEventCount: recorded?.lastEventCount ?? null,
  };
};

const isSourceConfigured = (sourceId: string): boolean => {
  const definition = sourceById.get(sourceId);
  if (!definition?.keyRequired || !definition.apiKeyEnv) {
    return true;
  }

  const key = process.env[definition.apiKeyEnv]?.trim();
  if (key) {
    return true;
  }

  markSourceKeyMissing(sourceId);
  return false;
};

const sourcesInPriorityOrder = (
  competition: CompetitionSourceConfig,
): string[] => [
  ...competition.primarySources,
  ...competition.fallbackSources,
];

export const isCompetitionAvailable = (
  competition: CompetitionSourceConfig,
): boolean => {
  if (competition.available) {
    return true;
  }

  return sourcesInPriorityOrder(competition).some((sourceId) => {
    const source = sourceById.get(sourceId);
    return (
      !!competition.sourceCompetitionIds[sourceId] &&
      !!source?.keyRequired &&
      !!source.apiKeyEnv &&
      !!process.env[source.apiKeyEnv]?.trim()
    );
  });
};

const getCompetitionEvents = async (
  competition: CompetitionSourceConfig,
  range: DateRange,
  options: FetchOptions,
): Promise<{
  events: Event[];
  warnings: string[];
  stale: boolean;
  reason?: string;
  failed: boolean;
}> => {
  const warnings: string[] = [];
  let sawConfiguredSource = false;
  let sawSuccessfulSource = false;
  let sawStaleResponse = false;
  let lastFailure: string | undefined;
  let emptyReason: string | undefined;

  for (const sourceId of sourcesInPriorityOrder(competition)) {
    const source = sourceById.get(sourceId);
    const adapter = sourceAdapters.get(sourceId);
    if (!source || !adapter || !competition.sourceCompetitionIds[sourceId]) {
      continue;
    }

    sawConfiguredSource = true;
    if (!isSourceConfigured(sourceId)) {
      warnings.push(
        `${competition.name}: ${source.name} key missing; checking the configured fallback.`,
      );
      continue;
    }

    try {
      const batch = await adapter.fetchEvents(competition, range, options);
      sawSuccessfulSource = true;
      sawStaleResponse ||= batch.stale;
      recordCompetitionHealth(competition.id, {
        status: batch.stale ? "stale" : "working",
        lastCheckedAt: new Date().toISOString(),
        lastError: batch.stale
          ? batch.warnings.join(" ") || "The provider returned cached data."
          : null,
        lastEventCount: batch.events.length,
      });
      if (batch.events.length === 0 && batch.warnings.length > 0) {
        emptyReason = batch.warnings[batch.warnings.length - 1];
      }
      warnings.push(
        ...batch.warnings.map(
          (warning) => `${competition.name}: ${warning}`,
        ),
      );
      if (batch.events.length > 0) {
        return {
          events: batch.events,
          warnings,
          stale: batch.stale,
          failed: false,
        };
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The source request failed.";
      const rateLimited =
        error instanceof SourceFetchError && error.statusCode === 429;
      recordCompetitionHealth(competition.id, {
        status: rateLimited ? "rate-limited" : "failing",
        lastCheckedAt: new Date().toISOString(),
        lastError: message,
        lastEventCount: null,
      });
      lastFailure = `${source.name}: ${message}`;
      warnings.push(`${competition.name}: ${lastFailure}`);
    }
  }

  if (!sawSuccessfulSource && lastFailure) {
    return {
      events: [],
      warnings,
      stale: sawStaleResponse,
      reason: lastFailure,
      failed: true,
    };
  }

  if (!sawConfiguredSource || !sawSuccessfulSource) {
    return {
      events: [],
      warnings,
      stale: false,
        reason:
          lastFailure ?? "No configured source is available for this competition.",
      failed: false,
    };
  }

  return {
    events: [],
    warnings,
    stale: sawStaleResponse,
    reason:
      emptyReason ??
      "No events were published for this competition in the requested date range.",
    failed: false,
  };
};

export const getEvents = async (
  range: DateRange,
  options: FetchOptions,
  sport?: Sport,
): Promise<EventsResult> => {
  const selectedCompetitions = competitions.filter(
    (competition) =>
      sport === undefined || competition.sport === sport,
  );
  const availableCompetitions = selectedCompetitions.filter(
    isCompetitionAvailable,
  );
  const unavailableCompetitions = selectedCompetitions.filter(
    (competition) => !isCompetitionAvailable(competition),
  );

  const batches = await Promise.all(
    availableCompetitions.map(async (competition) => ({
      competition,
      result: await getCompetitionEvents(competition, range, options),
    })),
  );

  const warnings = batches.flatMap(({ result }) => result.warnings);
  const events = batches.flatMap(({ result }) => result.events);
  const counts = batches.map(({ competition, result }) => ({
    id: competition.id,
    name: competition.name,
    available: true,
    eventCount: result.events.length,
    ...(result.events.length === 0 && result.reason
      ? { reason: result.reason }
      : {}),
  }));
  const unavailableCounts = unavailableCompetitions.map((competition) => ({
    id: competition.id,
    name: competition.name,
    available: false,
    eventCount: 0,
    reason:
      competition.unavailableReason ??
      "No verified source is currently available.",
  }));

  return {
    events: events.sort(
      (left, right) =>
        Date.parse(left.startTime) - Date.parse(right.startTime),
    ),
    competitionCounts: [...counts, ...unavailableCounts],
    warnings: [...new Set(warnings)],
    stale: batches.some(({ result }) => result.stale),
    failedCompetitions: batches
      .filter(({ result }) => result.failed)
      .map(({ competition }) => competition.id),
    ...(sport ? { requestedSport: sport } : {}),
  };
};

export const getEventById = async (
  id: string,
  options: FetchOptions,
): Promise<EventDetailResult> => {
  const [sourceId, competitionId, providerEventId] = id.split(":");
  if (!sourceId || !competitionId || !providerEventId) {
    return { event: null, warnings: [], stale: false };
  }

  const competition = competitionById.get(competitionId);
  const source = sourceById.get(sourceId);
  const adapter = sourceAdapters.get(sourceId);
  if (!competition || !source || !adapter) {
    return { event: null, warnings: [], stale: false };
  }

  if (!competition.sourceCompetitionIds[sourceId]) {
    return { event: null, warnings: [], stale: false };
  }

  if (!isSourceConfigured(sourceId)) {
    return {
      event: null,
      warnings: [`${source.name} requires ${source.apiKeyEnv}.`],
      stale: false,
    };
  }

  const batch: SourceBatch = await adapter.fetchEvent(
    competition,
    providerEventId,
    options,
  );
  return {
    event: batch.events[0] ?? null,
    warnings: batch.warnings,
    stale: batch.stale,
  };
};

const sourceProbe = async (sourceId: string): Promise<void> => {
  const source = sourceById.get(sourceId);
  if (!source) {
    return;
  }
  if (!isSourceConfigured(sourceId)) {
    return;
  }

  const year = new Date().getUTCFullYear();
  await fetchJson<unknown>(
    `${source.baseUrl}/getavailableleagues/${year}`,
    {
      sourceId,
      ttlSeconds: 21_600,
      headers: { "User-Agent": appSourceUserAgent },
    },
  );
};

export const probeSources = async (): Promise<void> => {
  await Promise.all(
    sources.map(async (source) => {
      try {
        await sourceProbe(source.id);
      } catch {
        // The fetcher records the failure for the health response.
      }
    }),
  );
};

export const getSourcesHealth = (): SourceHealthResponse[] =>
  sources.map((source) => {
    const health = getSourceHealth(source);
    const keyMissing =
      source.keyRequired &&
      !!source.apiKeyEnv &&
      !process.env[source.apiKeyEnv]?.trim();

    return {
      ...health,
      ...(keyMissing ? { status: "key-missing" as const } : {}),
      keyRequired: source.keyRequired,
      keyMissing,
      ...(source.apiKeyEnv ? { apiKeyEnv: source.apiKeyEnv } : {}),
      rateLimit: source.rateLimit,
      liveDataOnFreeTier: source.liveDataOnFreeTier,
      commercialUse: source.commercialUse,
      ...(source.commercialNote
        ? { commercialNote: source.commercialNote }
        : {}),
      licenseUrl: source.licenseUrl,
      termsUrl: source.termsUrl,
      attributionRequired: source.attributionRequired,
      attributionText: source.attributionText,
      notes: source.notes,
    };
  });
