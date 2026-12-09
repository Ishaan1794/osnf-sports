import { loadEnvConfig } from "@next/env";
import { getEvents } from "@/lib/sources/service";
import type { Event, Sport } from "@/types/event";
import type { DateRange } from "@/types/source";

const sports: Sport[] = [
  "football",
  "motorsport",
  "cricket",
];

const now = new Date();
const range: DateRange = {
  from: now,
  to: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
};

const getMissingEventFields = (event: Event): string[] => {
  const missing: string[] = [];
  if (event.gender === "unknown") {
    missing.push("gender");
  }
  if (event.level === "unknown") {
    missing.push("level");
  }
  if (!event.status) {
    missing.push("status");
  }
  if (!event.venue) {
    missing.push("venue");
  }
  return missing;
};

const printCompetitionResults = (
  sport: Sport,
  result: Awaited<ReturnType<typeof getEvents>>,
): void => {
  console.log(`\n${sport.toUpperCase()}`);
  for (const entry of result.competitionCounts) {
    const availability = entry.available ? "" : " (not available yet)";
    console.log(
      `- ${entry.name}: ${entry.eventCount}${availability}`,
    );
    if (entry.eventCount === 0 && entry.reason) {
      console.log(`  Reason: ${entry.reason}`);
    }
  }

  if (result.warnings.length > 0) {
    for (const warning of result.warnings) {
      console.log(`  Warning: ${warning}`);
    }
  }
};

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());
  const results = await Promise.all(
    sports.map(async (sport) => ({
      sport,
      result: await getEvents(range, { forceRefresh: false }, sport),
    })),
  );
  const events = results.flatMap(({ result }) => result.events);
  const emptySupportedCompetitions = results.flatMap(({ result }) =>
    result.competitionCounts.filter(
      (competition) => competition.available && competition.eventCount === 0,
    ),
  );

  console.log(
    `Real events from ${range.from.toISOString()} through ${range.to.toISOString()} (UTC):`,
  );
  for (const { sport, result } of results) {
    printCompetitionResults(sport, result);
  }

  console.log(`\nTotal real events: ${events.length}`);
  console.log("Events missing required classification or venue fields:");
  const missingEvents = events.flatMap((event) => {
    const missing = getMissingEventFields(event);
    return missing.length > 0 ? [{ event, missing }] : [];
  });
  if (missingEvents.length === 0) {
    console.log("- None");
  } else {
    for (const { event, missing } of missingEvents) {
      console.log(
        `- ${event.competition.name} / ${event.id}: ${missing.join(", ")}`,
      );
    }
  }

  console.log("\nCompetitions with no events in the requested week:");
  if (emptySupportedCompetitions.length === 0) {
    console.log("- None");
  } else {
    for (const competition of emptySupportedCompetitions) {
      console.log(
        `- ${competition.name}: ${competition.reason ?? "No events were returned."}`,
      );
    }
  }

  if (results.some(({ result }) => result.failedCompetitions.length > 0)) {
    process.exitCode = 1;
  }
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Source checks failed.",
  );
  process.exitCode = 1;
});
