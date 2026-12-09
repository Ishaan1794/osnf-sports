import type {
  CompetitionSourceConfig,
  DateRange,
} from "@/types/source";
import type { Event, EventStatus, Sport } from "@/types/event";

export type JsonRecord = Record<string, unknown>;

export const asRecord = (value: unknown): JsonRecord | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;

export const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

export const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" ? value : undefined;

export const asNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export const asStringOrNumber = (
  value: unknown,
): string | number | undefined =>
  typeof value === "string" || typeof value === "number" ? value : undefined;

export const parseDate = (value: unknown): string | undefined => {
  const input = asString(value);
  if (!input) {
    return undefined;
  }

  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

export const isInRange = (startTime: string, range: DateRange): boolean => {
  const time = Date.parse(startTime);
  return time >= range.from.getTime() && time <= range.to.getTime();
};

export const utcDateKey = (date: Date): string =>
  date.toISOString().slice(0, 10);

export const getUtcDays = (range: DateRange): string[] => {
  const days: string[] = [];
  const cursor = new Date(range.from);
  cursor.setUTCHours(0, 0, 0, 0);
  const finalDay = new Date(range.to);
  finalDay.setUTCHours(0, 0, 0, 0);

  while (cursor <= finalDay) {
    days.push(utcDateKey(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return days;
};

export const eventId = (
  sourceId: string,
  competition: CompetitionSourceConfig,
  providerEventId: string,
): string => `${sourceId}:${competition.id}:${providerEventId}`;

export const getEventStatus = (
  value: string | undefined,
): EventStatus => {
  const normalized = value?.toLowerCase() ?? "";

  if (normalized.includes("postpon")) {
    return "postponed";
  }
  if (
    normalized.includes("cancel") ||
    normalized.includes("abandon") ||
    normalized.includes("void")
  ) {
    return "cancelled";
  }
  if (
    normalized.includes("live") ||
    normalized.includes("in_progress") ||
    normalized.includes("in progress") ||
    normalized.includes("in_play") ||
    normalized.includes("in play") ||
    normalized.includes("half")
  ) {
    return "live";
  }
  if (
    normalized.includes("finished") ||
    normalized.includes("final") ||
    normalized.includes("complete") ||
    normalized.includes("full time")
  ) {
    return "finished";
  }

  return "scheduled";
};

export const createBaseEvent = (
  competition: CompetitionSourceConfig,
  source: string,
  id: string,
  startTime: string,
  fetchedAt: string,
  sport: Sport = competition.sport,
): Event => ({
  id,
  sport,
  competition: {
    id: competition.id,
    name: competition.name,
  },
  gender: competition.gender,
  level: competition.level,
  ...(competition.format ? { format: competition.format } : {}),
  startTime,
  participants: [],
  source,
  fetchedAt,
  status: "scheduled",
});
