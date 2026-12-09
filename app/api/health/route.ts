import { competitions } from "@/config/sources";
import {
  getCompetitionHealth,
  getSourcesHealth,
  isCompetitionAvailable,
  probeSources,
} from "@/lib/sources/service";
import type { Sport } from "@/types/event";

const sports: Sport[] = ["football", "motorsport", "cricket"];

const getSportsHealth = () => {
  const sourceHealth = getSourcesHealth();

  return sports.map((sport) => {
    const sportCompetitions = competitions.filter(
      (competition) => competition.sport === sport,
    );
    const availableCompetitions = sportCompetitions.filter(
      isCompetitionAvailable,
    );
    const unavailableCompetitions = sportCompetitions.filter(
      (competition) => !isCompetitionAvailable(competition),
    );
    const needsKeyCompetitions = unavailableCompetitions.filter(
      (competition) =>
        [...competition.primarySources, ...competition.fallbackSources].some(
          (sourceId) =>
            sourceHealth.some(
              (source) =>
                source.id === sourceId &&
                source.keyRequired &&
                source.keyMissing,
            ),
        ),
    );
    const sourceIds = new Set(
      sportCompetitions.flatMap((competition) => [
        ...competition.primarySources,
        ...competition.fallbackSources,
      ]),
    );
    const sourceFailures = sourceHealth
      .filter(
        (source) =>
          sourceIds.has(source.id) &&
          (source.status === "failing" || source.status === "rate-limited"),
      )
      .map((source) => ({
        id: source.id,
        name: source.name,
        status: source.status,
        lastError: source.lastError,
      }));
    const relevantSources = sourceHealth.filter((source) =>
      sourceIds.has(source.id),
    );
    const allAvailableSourcesFailed =
      availableCompetitions.length > 0 &&
      relevantSources.length > 0 &&
      relevantSources.every(
        (source) =>
          source.status === "failing" || source.status === "rate-limited",
      );
    const status =
      allAvailableSourcesFailed
        ? "failing"
        : availableCompetitions.length === 0
          ? needsKeyCompetitions.length > 0
            ? "needs-key"
            : "unavailable"
          : unavailableCompetitions.length > 0 || sourceFailures.length > 0
            ? "partial"
            : "working";

    return {
      sport,
      status,
      availableCompetitionCount: availableCompetitions.length,
      totalCompetitionCount: sportCompetitions.length,
      needsKeyCompetitions: needsKeyCompetitions.map(({ id, name }) => ({
        id,
        name,
      })),
      unavailableCompetitions: unavailableCompetitions.map(
        ({ id, name, unavailableReason }) => ({
          id,
          name,
          reason: unavailableReason ?? "No verified source is configured.",
        }),
      ),
      sourceFailures,
    };
  });
};

export async function GET() {
  await probeSources();

  return Response.json(
    {
      checkedAt: new Date().toISOString(),
      sources: getSourcesHealth(),
      sports: getSportsHealth(),
      competitions: competitions.map((competition) => ({
        name: competition.name,
        sport: competition.sport,
        available: isCompetitionAvailable(competition),
        ...getCompetitionHealth(competition),
        unavailableReason: competition.unavailableReason ?? null,
        cacheTTL: competition.cacheTTL,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
