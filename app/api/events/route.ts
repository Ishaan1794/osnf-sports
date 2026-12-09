import { getEvents } from "@/lib/sources/service";
import { sourceById } from "@/config/sources";
import type { DateRange } from "@/types/source";
import type { Sport } from "@/types/event";

const sports: Sport[] = [
  "football",
  "motorsport",
  "cricket",
];
const refreshCooldownBySport = new Map<string, number>();
const maxRangeDays = 120;
const refreshCooldownSeconds = 10;

const parseDate = (
  value: string | null,
  endOfDay: boolean,
): Date | undefined => {
  if (!value) {
    return undefined;
  }

  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!dateOnly && !/(Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return undefined;
  }

  const date = new Date(
    dateOnly
      ? `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
      : value,
  );
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const getDateRange = (url: URL): DateRange | string => {
  const fromValue = url.searchParams.get("from");
  const toValue = url.searchParams.get("to");
  const now = new Date();
  const from = fromValue
    ? parseDate(fromValue, false)
    : now;
  const to = toValue
    ? parseDate(toValue, true)
    : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  if (!from || !to) {
    return "Dates must be YYYY-MM-DD or ISO timestamps with a timezone.";
  }
  if (from.getTime() > to.getTime()) {
    return "'from' must be earlier than or equal to 'to'.";
  }
  if (to.getTime() - from.getTime() > maxRangeDays * 24 * 60 * 60 * 1000) {
    return `Date ranges may not exceed ${maxRangeDays} days.`;
  }

  return { from, to };
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sportValue = url.searchParams.get("sport");
  const refreshValue = url.searchParams.get("refresh");

  if (sportValue && !sports.includes(sportValue as Sport)) {
    return Response.json(
      { error: "Unsupported sport.", supportedSports: sports },
      { status: 400 },
    );
  }
  if (refreshValue && refreshValue !== "0" && refreshValue !== "1") {
    return Response.json(
      { error: "refresh must be either 0 or 1." },
      { status: 400 },
    );
  }

  const range = getDateRange(url);
  if (typeof range === "string") {
    return Response.json({ error: range }, { status: 400 });
  }

  const sport = sportValue as Sport | null;
  const forceRefresh = refreshValue === "1";
  const cooldownKey = sport ?? "all";
  const now = Date.now();
  const previousRefresh = refreshCooldownBySport.get(cooldownKey) ?? 0;
  const retryAfter = Math.ceil(
    (previousRefresh + refreshCooldownSeconds * 1000 - now) / 1000,
  );

  if (forceRefresh && retryAfter > 0) {
    return Response.json(
      {
        error: "Fresh data was requested too recently.",
        retryAfterSeconds: retryAfter,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      },
    );
  }

  if (forceRefresh) {
    refreshCooldownBySport.set(cooldownKey, now);
  }

  const result = await getEvents(
    range,
    { forceRefresh },
    sport ?? undefined,
  );
  const availableCount = result.competitionCounts.filter(
    (competition) => competition.available,
  ).length;
  const sourceUnavailable =
    result.events.length === 0 &&
    availableCount > 0 &&
    result.failedCompetitions.length === availableCount;
  const status = sourceUnavailable ? 503 : 200;
  const sourceAttributions = [
    ...new Set(result.events.map((event) => event.source)),
  ].flatMap((sourceId) => {
    const source = sourceById.get(sourceId);
    return source
      ? [
          {
            id: source.id,
            name: source.name,
            licenseUrl: source.licenseUrl,
            attributionText: source.attributionText,
          },
        ]
      : [];
  });
  const meta = {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    fetchedAt: new Date().toISOString(),
    stale: result.stale,
    warnings: result.warnings,
    sourceAttributions,
    unavailableCompetitions: result.competitionCounts.filter(
      (competition) => !competition.available,
    ),
    emptyCompetitions: result.competitionCounts.filter(
      (competition) => competition.eventCount === 0,
    ),
  };

  return Response.json(
    {
      events: result.events,
      competitions: result.competitionCounts,
      meta,
      ...(sourceUnavailable
        ? { error: "All configured sources failed for this request." }
        : {}),
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
