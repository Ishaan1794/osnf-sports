"use client";

import {
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import type { Event, Gender, Sport } from "@/types/event";

const sports: { id: Sport; label: string }[] = [
  { id: "football", label: "Football" },
  { id: "cricket", label: "Cricket" },
  { id: "motorsport", label: "Motorsport" },
];

const genderLabels: Record<Gender, string> = {
  men: "Men",
  women: "Women",
  mixed: "Mixed",
  unknown: "Gender not specified",
};

interface CompetitionCount {
  id: string;
  name: string;
  available: boolean;
  eventCount: number;
  reason?: string;
}

interface SourceAttribution {
  id: string;
  name: string;
  licenseUrl: string;
  attributionText: string;
}

interface EventsResponse {
  events: Event[];
  competitions: CompetitionCount[];
  meta: {
    warnings: string[];
    sourceAttributions: SourceAttribution[];
    stale: boolean;
  };
  error?: string;
}

interface EventDetailResponse {
  event?: Event;
  meta?: {
    sourceAttribution?: SourceAttribution;
  };
  error?: string;
}

type ScheduleState =
  | {
      requestKey: string;
      kind: "success";
      payload: EventsResponse;
    }
  | { requestKey: string; kind: "error"; message: string }
  | null;

interface DateChoice {
  key: string;
  label: string;
  day: string;
  today: boolean;
}

interface CalendarDay {
  key: string;
  day: number;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  hasEvents: boolean;
}

const sportThemes: Record<
  Sport,
  {
    activeTab: string;
    inactiveTab: string;
    eventDot: string;
    detailPanel: string;
    accentText: string;
    cardGradients: string[];
  }
> = {
  football: {
    activeTab: "border-sky-300 bg-sky-300 text-slate-950",
    inactiveTab:
      "border-transparent text-sky-200 hover:bg-sky-950/60 hover:text-sky-100",
    eventDot: "bg-sky-300",
    detailPanel:
      "border-[#74c7ff]/40 bg-gradient-to-br from-[#0c4a6e]/90 via-[#164e63]/85 to-[#312e81]/90",
    accentText: "text-sky-200",
    cardGradients: [
      "border-[#74c7ff]/55 bg-gradient-to-br from-[#0c4a6e]/95 via-[#075985]/90 to-[#1d4ed8]/90",
      "border-[#38bdf8]/55 bg-gradient-to-br from-[#1e3a8a]/95 via-[#0369a1]/90 to-[#0e7490]/90",
      "border-[#a5b4fc]/55 bg-gradient-to-br from-[#312e81]/95 via-[#4338ca]/90 to-[#155e75]/90",
      "border-[#67e8f9]/55 bg-gradient-to-br from-[#164e63]/95 via-[#0f766e]/90 to-[#1e40af]/90",
      "border-[#c4b5fd]/55 bg-gradient-to-br from-[#3730a3]/95 via-[#5b21b6]/90 to-[#075985]/90",
    ],
  },
  cricket: {
    activeTab: "border-emerald-300 bg-emerald-300 text-emerald-950",
    inactiveTab:
      "border-transparent text-emerald-200 hover:bg-emerald-950/60 hover:text-emerald-100",
    eventDot: "bg-emerald-300",
    detailPanel:
      "border-[#86efac]/40 bg-gradient-to-br from-[#14532d]/90 via-[#047857]/85 to-[#365314]/90",
    accentText: "text-emerald-200",
    cardGradients: [
      "border-[#86efac]/55 bg-gradient-to-br from-[#14532d]/95 via-[#047857]/90 to-[#0f766e]/90",
      "border-[#a3e635]/55 bg-gradient-to-br from-[#365314]/95 via-[#15803d]/90 to-[#0f766e]/90",
      "border-[#6ee7b7]/55 bg-gradient-to-br from-[#064e3b]/95 via-[#047857]/90 to-[#365314]/90",
      "border-[#5eead4]/55 bg-gradient-to-br from-[#166534]/95 via-[#0f766e]/90 to-[#155e75]/90",
      "border-[#bef264]/55 bg-gradient-to-br from-[#3f6212]/95 via-[#166534]/90 to-[#065f46]/90",
    ],
  },
  motorsport: {
    activeTab: "border-orange-300 bg-orange-300 text-orange-950",
    inactiveTab:
      "border-transparent text-orange-200 hover:bg-orange-950/60 hover:text-orange-100",
    eventDot: "bg-orange-300",
    detailPanel:
      "border-[#fb923c]/40 bg-gradient-to-br from-[#7c2d12]/90 via-[#b91c1c]/85 to-[#7e22ce]/90",
    accentText: "text-orange-200",
    cardGradients: [
      "border-[#fb923c]/55 bg-gradient-to-br from-[#7c2d12]/95 via-[#c2410c]/90 to-[#b91c1c]/90",
      "border-[#f87171]/55 bg-gradient-to-br from-[#7f1d1d]/95 via-[#dc2626]/90 to-[#9a3412]/90",
      "border-[#d8b4fe]/55 bg-gradient-to-br from-[#7e22ce]/95 via-[#9f1239]/90 to-[#c2410c]/90",
      "border-[#fdba74]/55 bg-gradient-to-br from-[#9a3412]/95 via-[#be123c]/90 to-[#7f1d1d]/90",
      "border-[#fca5a5]/55 bg-gradient-to-br from-[#b91c1c]/95 via-[#7c3aed]/90 to-[#7c2d12]/90",
    ],
  },
};

const getLocalDayKey = (date: Date): string =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

const dateFromKey = (key: string): Date => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};

const dateColors = [
  {
    selected: "border-fuchsia-200 bg-fuchsia-300 font-semibold text-fuchsia-950",
    idle: "border-fuchsia-900/70 bg-fuchsia-950/30 text-fuchsia-100 hover:bg-fuchsia-900/50",
  },
  {
    selected: "border-violet-200 bg-violet-300 font-semibold text-violet-950",
    idle: "border-violet-900/70 bg-violet-950/30 text-violet-100 hover:bg-violet-900/50",
  },
  {
    selected: "border-sky-200 bg-sky-300 font-semibold text-sky-950",
    idle: "border-sky-900/70 bg-sky-950/30 text-sky-100 hover:bg-sky-900/50",
  },
  {
    selected: "border-cyan-200 bg-cyan-300 font-semibold text-cyan-950",
    idle: "border-cyan-900/70 bg-cyan-950/30 text-cyan-100 hover:bg-cyan-900/50",
  },
  {
    selected: "border-emerald-200 bg-emerald-300 font-semibold text-emerald-950",
    idle: "border-emerald-900/70 bg-emerald-950/30 text-emerald-100 hover:bg-emerald-900/50",
  },
  {
    selected: "border-amber-200 bg-amber-300 font-semibold text-amber-950",
    idle: "border-amber-900/70 bg-amber-950/30 text-amber-100 hover:bg-amber-900/50",
  },
  {
    selected: "border-orange-200 bg-orange-300 font-semibold text-orange-950",
    idle: "border-orange-900/70 bg-orange-950/30 text-orange-100 hover:bg-orange-900/50",
  },
];

const getDateColors = (key: string) => dateColors[dateFromKey(key).getDay()];

const shiftDateKey = (key: string, days: number): string => {
  const date = dateFromKey(key);
  date.setDate(date.getDate() + days);
  return getLocalDayKey(date);
};

const getLocalMonthRange = (key: string): { from: string; to: string } => {
  const [year, month] = key.split("-").map(Number);
  const from = new Date(year, month - 1, 1);
  const nextMonth = new Date(year, month, 1);

  return {
    from: from.toISOString(),
    to: new Date(nextMonth.getTime() - 1).toISOString(),
  };
};

const formatTime = (value: string): string =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));

const makeDateChoices = (
  selectedDate: string,
  todayKey: string,
): DateChoice[] => {
  const yearStart = `${todayKey.slice(0, 4)}-01-01`;
  const yearEnd = `${todayKey.slice(0, 4)}-12-31`;

  return Array.from({ length: 11 }, (_, index) => {
    const key = shiftDateKey(selectedDate, index - 3);
    const date = dateFromKey(key);
    const label =
      key === todayKey
        ? "Today"
        : key === shiftDateKey(todayKey, -1)
          ? "Yesterday"
          : key === shiftDateKey(todayKey, 1)
            ? "Tomorrow"
            : new Intl.DateTimeFormat(undefined, {
                weekday: "short",
              }).format(date);

    return {
      key,
      label,
      day: new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      }).format(date),
      today: key === todayKey,
    };
  }).filter((choice) => choice.key >= yearStart && choice.key <= yearEnd);
};

const makeCalendarDays = (
  selectedDate: string,
  todayKey: string,
  events: Event[],
): CalendarDay[] => {
  const selected = dateFromKey(selectedDate);
  const firstOfMonth = new Date(
    selected.getFullYear(),
    selected.getMonth(),
    1,
    12,
  );
  const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(
    selected.getFullYear(),
    selected.getMonth(),
    1 - mondayOffset,
    12,
  );
  const eventDates = new Set(
    events.map((event) => getLocalDayKey(new Date(event.startTime))),
  );

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
      12,
    );
    const key = getLocalDayKey(date);

    return {
      key,
      day: date.getDate(),
      inMonth: date.getMonth() === selected.getMonth(),
      today: key === todayKey,
      selected: key === selectedDate,
      hasEvents: eventDates.has(key),
    };
  });
};

const shiftMonth = (key: string, offset: number): string => {
  const date = dateFromKey(key);
  const day = date.getDate();
  const nextMonth = new Date(
    date.getFullYear(),
    date.getMonth() + offset,
    1,
    12,
  );
  const lastDay = new Date(
    nextMonth.getFullYear(),
    nextMonth.getMonth() + 1,
    0,
    12,
  ).getDate();
  nextMonth.setDate(Math.min(day, lastDay));
  return getLocalDayKey(nextMonth);
};

const getScore = (event: Event, participantId: string): string | undefined => {
  const resultScore = event.result?.entries.find(
    (entry) => entry.participantId === participantId,
  )?.score;
  const participantScore = event.participants.find(
    (participant) => participant.id === participantId,
  )?.score;
  const score = resultScore ?? participantScore;
  return score === undefined ? undefined : String(score);
};

function LoadingSchedule() {
  return (
    <div
      aria-label="Loading events"
      className="grid gap-4 motion-reduce:animate-none animate-pulse sm:grid-cols-2"
    >
      {[0, 1, 2, 3].map((item) => (
        <div
          className="h-48 rounded-2xl border border-zinc-800 bg-zinc-900"
          key={item}
        />
      ))}
    </div>
  );
}

function LoadingIntro({
  sport,
  elapsedSeconds,
}: {
  sport: Sport;
  elapsedSeconds: number;
}) {
  const sportLabel = sports.find((item) => item.id === sport)?.label ?? sport;

  return (
    <main
      aria-busy="true"
      aria-label="Preparing sports schedule"
      className="flex min-h-dvh items-center justify-center bg-black px-5 py-12 text-zinc-100"
    >
      <section className="w-full max-w-xl rounded-3xl border border-white/10 bg-gradient-to-br from-zinc-900 via-[#10131d] to-[#101b20] p-8 text-center shadow-2xl sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
          OSNF Sports
        </p>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Preparing your schedule
        </h1>
        <p className="mx-auto mt-4 max-w-md leading-7 text-zinc-300">
          Checking verified {sportLabel.toLowerCase()} sources. Your dashboard
          will open as soon as the schedule is ready.
        </p>
        <div
          aria-label="Fetching event schedules"
          aria-valuetext={`Fetching schedules for ${elapsedSeconds} seconds`}
          className="mx-auto mt-8 h-2 max-w-xs overflow-hidden rounded-full bg-zinc-800"
          role="progressbar"
        >
          <div className="h-full w-full rounded-full bg-gradient-to-r from-sky-400 via-fuchsia-400 to-emerald-300 motion-safe:animate-pulse motion-reduce:animate-none" />
        </div>
        <p className="mt-5 text-sm font-medium text-zinc-200">
          Fetching schedules · {elapsedSeconds}{" "}
          {elapsedSeconds === 1 ? "second" : "seconds"}
        </p>
        {elapsedSeconds >= 8 ? (
          <p className="mt-2 text-sm text-amber-200">
            This is taking longer than usual. We&apos;re still checking.
          </p>
        ) : null}
        <p className="mt-2 text-xs text-zinc-500">
          Only verified event data is shown.
        </p>
      </section>
    </main>
  );
}

interface CalendarPanelProps {
  sport: Sport;
  selectedDate: string;
  todayKey: string;
  events: Event[];
  onSelectDate: (date: string) => void;
  onShiftMonth: (offset: number) => void;
}

function CalendarPanel({
  sport,
  selectedDate,
  todayKey,
  events,
  onSelectDate,
  onShiftMonth,
}: CalendarPanelProps) {
  const theme = sportThemes[sport];
  const selected = dateFromKey(selectedDate);
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(selected);
  const calendarDays = makeCalendarDays(selectedDate, todayKey, events);
  const yearStart = `${todayKey.slice(0, 4)}-01-01`;
  const yearEnd = `${todayKey.slice(0, 4)}-12-31`;
  const atYearStart = selectedDate.slice(0, 7) === yearStart.slice(0, 7);
  const atYearEnd = selectedDate.slice(0, 7) === yearEnd.slice(0, 7);

  return (
    <section aria-label="Calendar" className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          aria-label="Previous month"
          className="min-h-10 min-w-10 rounded-xl border border-zinc-800 text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
          disabled={atYearStart}
          onClick={() => onShiftMonth(-1)}
          type="button"
        >
          ‹
        </button>
        <h3 className="text-sm font-semibold text-white">{monthLabel}</h3>
        <button
          aria-label="Next month"
          className="min-h-10 min-w-10 rounded-xl border border-zinc-800 text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
          disabled={atYearEnd}
          onClick={() => onShiftMonth(1)}
          type="button"
        >
          ›
        </button>
      </div>
      <div className="mb-2 grid grid-cols-7 text-center text-xs text-zinc-500">
        {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
          <span key={`${day}-${index}`}>{day}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((day) => {
          const withinYear = day.key >= yearStart && day.key <= yearEnd;

          return (
            <button
              aria-label={new Intl.DateTimeFormat(undefined, {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              }).format(dateFromKey(day.key))}
              aria-pressed={day.selected}
              className={`relative flex aspect-square min-h-9 items-center justify-center rounded-lg text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-300 motion-reduce:transition-none ${
                day.selected
                  ? getDateColors(day.key).selected
                  : day.today
                    ? `border ${getDateColors(day.key).idle} ring-1 ring-white/30`
                    : day.inMonth
                      ? getDateColors(day.key).idle
                      : "text-zinc-600 hover:bg-zinc-900"
              }`}
              disabled={!withinYear}
              key={day.key}
              onClick={() => onSelectDate(day.key)}
              type="button"
            >
              {day.day}
              {day.hasEvents && !day.selected ? (
                <span
                  className={`absolute bottom-1 h-1 w-1 rounded-full ${theme.eventDot}`}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface MatchDetailsPanelProps {
  sport: Sport;
  event: Event | null;
  detailEvent: Event | null;
  loading: boolean;
  error: string | null;
  attribution?: SourceAttribution;
}

function MatchDetailsPanel({
  sport,
  event,
  detailEvent,
  loading,
  error,
  attribution,
}: MatchDetailsPanelProps) {
  const theme = sportThemes[sport];
  if (!event) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-700 bg-black/30 p-5 text-sm leading-6 text-zinc-400">
        Select a match to see its details and any available lineups.
      </div>
    );
  }

  const shownEvent = detailEvent ?? event;
  const [home, away] = shownEvent.participants;

  return (
    <section
      aria-label="Selected match"
      className={`rounded-2xl border bg-gradient-to-br p-5 backdrop-blur-sm ${theme.detailPanel}`}
    >
      <p className={`text-sm font-semibold ${theme.accentText}`}>
        {shownEvent.competition.name}
      </p>
      <p className="mt-1 text-xs text-zinc-400">
        {genderLabels[shownEvent.gender]}
      </p>
      <h3 className="mt-4 text-lg font-semibold leading-6 text-white">
        {home?.name ?? "Match"}
        {away ? ` vs ${away.name}` : ""}
      </h3>
      <div className="mt-4 space-y-2 text-sm text-zinc-300">
        <p>
          {new Intl.DateTimeFormat(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date(shownEvent.startTime))}
        </p>
        <p className="capitalize text-zinc-400">
          {shownEvent.status.replaceAll("_", " ")}
        </p>
        {shownEvent.result ? (
          <p className="font-medium text-white">{shownEvent.result.summary}</p>
        ) : null}
      </div>

      <div className="mt-5 border-t border-zinc-800 pt-4">
        <h4 className="font-medium text-white">Lineups</h4>
        {loading ? (
          <p className="mt-2 text-sm text-zinc-400">Loading match details…</p>
        ) : error ? (
          <p className="mt-2 rounded-xl border border-red-900 bg-red-950/40 p-3 text-sm text-red-100">
            {error}
          </p>
        ) : shownEvent.lineup ? (
          <div className="mt-3 space-y-4 text-sm">
            <div>
              <p className="font-medium text-zinc-200">Starters</p>
              {shownEvent.lineup.starters.length > 0 ? (
                <ul className="mt-2 space-y-1 text-zinc-400">
                  {shownEvent.lineup.starters.map((player) => (
                    <li key={player.id}>
                      {player.name}
                      {player.teamName ? ` · ${player.teamName}` : ""}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-zinc-500">No starters listed.</p>
              )}
            </div>
            <div>
              <p className="font-medium text-zinc-200">Substitutes</p>
              {shownEvent.lineup.substitutes.length > 0 ? (
                <ul className="mt-2 space-y-1 text-zinc-400">
                  {shownEvent.lineup.substitutes.map((player) => (
                    <li key={player.id}>
                      {player.name}
                      {player.teamName ? ` · ${player.teamName}` : ""}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-zinc-500">No substitutes listed.</p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            This record does not include player names or lineups.
          </p>
        )}
      </div>
      {attribution ? (
        <a
          className={`mt-5 inline-block text-xs leading-5 underline underline-offset-4 ${theme.accentText}`}
          href={attribution.licenseUrl}
          rel="noreferrer"
          target="_blank"
        >
          {attribution.attributionText}
        </a>
      ) : null}
    </section>
  );
}

export default function EventsDashboard() {
  const [sport, setSport] = useState<Sport>("football");
  const theme = sportThemes[sport];
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [todayKey, setTodayKey] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<
    "events" | "calendar" | "details"
  >("events");
  const [scheduleState, setScheduleState] = useState<ScheduleState>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [detailEvent, setDetailEvent] = useState<Event | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailRequest = useRef<AbortController | null>(null);
  const selectedMonth = selectedDate?.slice(0, 7) ?? null;
  const requestKey = `${sport}:${selectedMonth}:${reloadKey}`;
  const loading =
    !selectedMonth || scheduleState?.requestKey !== requestKey;
  const result =
    scheduleState?.requestKey === requestKey &&
    scheduleState.kind === "success"
      ? scheduleState.payload
      : null;
  const error =
    scheduleState?.requestKey === requestKey &&
    scheduleState.kind === "error"
      ? scheduleState.message
      : null;

  useEffect(() => {
    const localToday = getLocalDayKey(new Date());
    startTransition(() => {
      setTodayKey(localToday);
      setSelectedDate(localToday);
    });
  }, []);

  useEffect(() => {
    if (!selectedMonth) {
      return;
    }

    const controller = new AbortController();
    const range = getLocalMonthRange(`${selectedMonth}-01`);
    const parameters = new URLSearchParams({
      sport,
      from: range.from,
      to: range.to,
    });

    const loadEvents = async (): Promise<void> => {
      try {
        const response = await fetch(`/api/events?${parameters.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = (await response.json()) as EventsResponse;
        if (!response.ok) {
          throw new Error(payload.error ?? "Events could not be loaded.");
        }
        setScheduleState({
          requestKey: `${sport}:${selectedMonth}:${reloadKey}`,
          kind: "success",
          payload,
        });
      } catch (caught) {
        if (!controller.signal.aborted) {
          setScheduleState({
            requestKey: `${sport}:${selectedMonth}:${reloadKey}`,
            kind: "error",
            message:
              caught instanceof Error
                ? caught.message
                : "Events could not be loaded. Please try again.",
          });
        }
      }
    };

    void loadEvents();
    return () => controller.abort();
  }, [sport, selectedMonth, reloadKey]);

  useEffect(() => {
    if (!loading) {
      return;
    }

    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [loading, requestKey]);

  useEffect(
    () => () => detailRequest.current?.abort(),
    [],
  );

  const dateChoices = useMemo(
    () =>
      selectedDate && todayKey
        ? makeDateChoices(selectedDate, todayKey)
        : [],
    [selectedDate, todayKey],
  );
  const dayEvents = useMemo(
    () =>
      result && selectedDate
        ? result.events.filter(
            (event) =>
              getLocalDayKey(new Date(event.startTime)) === selectedDate,
          )
        : [],
    [result, selectedDate],
  );
  const allCompetitionsUnavailable =
    (result?.competitions.length ?? 0) > 0 &&
    result?.competitions.every((competition) => !competition.available);
  const selectedAttribution = selectedEvent
    ? result?.meta.sourceAttributions.find(
        (attribution) => attribution.id === selectedEvent.source,
      )
    : undefined;

  const selectDate = (date: string): void => {
    detailRequest.current?.abort();
    detailRequest.current = null;
    setSelectedDate(date);
    setSelectedEvent(null);
    setDetailEvent(null);
    setDetailLoading(false);
    setDetailError(null);
    setMobileView("events");
  };

  const moveCalendarMonth = (offset: number): void => {
    if (!selectedDate || !todayKey) {
      return;
    }

    const nextDate = shiftMonth(selectedDate, offset);
    const yearStart = `${todayKey.slice(0, 4)}-01-01`;
    const yearEnd = `${todayKey.slice(0, 4)}-12-31`;
    if (nextDate >= yearStart && nextDate <= yearEnd) {
      detailRequest.current?.abort();
      detailRequest.current = null;
      setSelectedDate(nextDate);
      setSelectedEvent(null);
      setDetailEvent(null);
      setDetailLoading(false);
      setDetailError(null);
    }
  };

  const openDetails = async (event: Event): Promise<void> => {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setSelectedEvent(event);
    setDetailEvent(event);
    setDetailLoading(true);
    setDetailError(null);
    setMobileView("details");

    try {
      const response = await fetch(
        `/api/events/${encodeURIComponent(event.id)}`,
        { cache: "no-store", signal: controller.signal },
      );
      const payload = (await response.json()) as EventDetailResponse;
      if (!response.ok || !payload.event) {
        throw new Error(payload.error ?? "Match details could not be loaded.");
      }
      setDetailEvent(payload.event);
    } catch (caught) {
      if (!controller.signal.aborted) {
        setDetailError(
          caught instanceof Error
            ? caught.message
            : "Match details could not be loaded.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setDetailLoading(false);
      }
    }
  };

  if (scheduleState === null && loading) {
    return <LoadingIntro elapsedSeconds={elapsedSeconds} sport={sport} />;
  }

  return (
    <main className="min-h-dvh flex-1 bg-black px-4 py-8 text-zinc-100 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-7xl">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-cyan-300">
              OSNF Sports
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-4xl">
              Scores &amp; schedules
            </h1>
            <p className="mt-3 max-w-2xl leading-7 text-zinc-400">
              Choose a sport and a day to explore verified matches and results.
            </p>
          </div>
          <Link
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 font-medium text-zinc-100 hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            href="/resources"
          >
            Data resources
          </Link>
        </header>

        <section aria-label="Choose a sport" className="mt-8">
          <div
            aria-label="Sports"
            className="grid w-full max-w-2xl grid-cols-3 gap-1 rounded-2xl border border-zinc-800 bg-zinc-950 p-1.5"
            role="tablist"
          >
            {sports.map((item) => (
              <button
                aria-selected={sport === item.id}
                className={`min-h-11 min-w-0 rounded-xl border px-2 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 motion-reduce:transition-none sm:px-5 sm:text-base ${
                  sport === item.id
                    ? sportThemes[item.id].activeTab
                    : sportThemes[item.id].inactiveTab
                }`}
                key={item.id}
                onClick={() => {
                  setSport(item.id);
                  detailRequest.current?.abort();
                  detailRequest.current = null;
                  setSelectedEvent(null);
                  setDetailEvent(null);
                  setDetailLoading(false);
                  setDetailError(null);
                  setMobileView("events");
                }}
                role="tab"
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${
                    item.id === "football"
                      ? "bg-sky-400"
                      : item.id === "cricket"
                        ? "bg-emerald-400"
                        : "bg-orange-400"
                  }`}
                />
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section aria-label="Select a date" className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Choose a day</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Times are shown in your local timezone.
              </p>
            </div>
            {todayKey ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="min-h-11 rounded-xl border border-cyan-800 bg-cyan-950 px-4 py-2 text-sm font-medium text-cyan-100 hover:bg-cyan-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 lg:hidden"
                  onClick={() => setMobileView("calendar")}
                  type="button"
                >
                  Calendar
                </button>
                {selectedDate !== todayKey ? (
                  <button
                    className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                    onClick={() => selectDate(todayKey)}
                    type="button"
                  >
                    Go to today
                  </button>
                ) : null}
                <label className="flex min-h-11 items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200">
                  Browse dates
                  <input
                    aria-label="Browse dates in the current year"
                    className="min-w-0 bg-transparent text-zinc-100 accent-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-300"
                    max={`${todayKey.slice(0, 4)}-12-31`}
                    min={`${todayKey.slice(0, 4)}-01-01`}
                    onChange={(change) =>
                      selectDate(change.currentTarget.value || todayKey)
                    }
                    type="date"
                    value={selectedDate ?? todayKey}
                  />
                </label>
              </div>
            ) : null}
          </div>
          <div
            aria-label="Days"
            className="flex snap-x gap-2 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-2"
            role="tablist"
          >
            {dateChoices.map((choice) => (
              <button
                aria-label={new Intl.DateTimeFormat(undefined, {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                }).format(dateFromKey(choice.key))}
                aria-selected={selectedDate === choice.key}
                className={`flex min-w-24 snap-start flex-col items-center rounded-xl border px-4 py-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 motion-reduce:transition-none ${
                  selectedDate === choice.key
                    ? getDateColors(choice.key).selected
                    : `${getDateColors(choice.key).idle} ${
                        choice.today ? "ring-1 ring-white/30" : ""
                      }`
                }`}
                key={choice.key}
                onClick={() => selectDate(choice.key)}
                role="tab"
                type="button"
              >
                <span className="font-medium">{choice.label}</span>
                <span className="mt-1 text-xs opacity-80">{choice.day}</span>
              </button>
            ))}
          </div>
        </section>

        <section aria-live="polite" className="mt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium uppercase tracking-wide text-cyan-300">
                Selected date
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-white">
                {selectedDate
                  ? new Intl.DateTimeFormat(undefined, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    }).format(dateFromKey(selectedDate))
                  : "Loading schedule"}
              </h2>
            </div>
            {!loading && !error ? (
              <p className="text-sm text-zinc-400">
                {dayEvents.length} events
              </p>
            ) : null}
          </div>

          {loading ? <LoadingSchedule /> : null}

          {!loading && error ? (
            <div className="rounded-2xl border border-red-900 bg-red-950/40 p-6 text-red-100">
              <h3 className="font-semibold">
                Events are temporarily unavailable
              </h3>
              <p className="mt-2 leading-6 text-red-100/90">{error}</p>
              <button
                className="mt-4 min-h-11 rounded-xl border border-red-700 px-4 py-2 font-medium hover:bg-red-900/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-200"
                onClick={() => setReloadKey((key) => key + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : null}

          {!loading && !error && result && dayEvents.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h3 className="font-semibold text-white">
                {allCompetitionsUnavailable
                  ? "Coverage is not available yet"
                  : "No events listed for this day"}
              </h3>
              <p className="mt-2 leading-6 text-zinc-300">
                {allCompetitionsUnavailable
                  ? `There is no verified commercial-use source configured for ${
                      sports.find((item) => item.id === sport)?.label ?? sport
                    } yet.`
                  : "Try another date. We only show events returned by the source."}
              </p>
              <Link
                className="mt-4 inline-block font-medium text-cyan-200 underline underline-offset-4"
                href="/resources"
              >
                View source coverage
              </Link>
            </div>
          ) : null}

          {!loading && !error && result && dayEvents.length > 0 ? (
            <>
              {result.meta.stale ? (
                <p className="mb-4 rounded-xl border border-amber-800 bg-amber-950/40 px-4 py-3 text-sm leading-6 text-amber-100">
                  Showing cached event data because the source could not be
                  refreshed.
                </p>
              ) : null}

              <div
                aria-label="Events for selected date"
                className="grid gap-4 pb-4 md:grid-cols-2"
              >
                {dayEvents.map((event, index) => {
                  const attribution = result.meta.sourceAttributions.find(
                    (item) => item.id === event.source,
                  );
                  const [home, away] = event.participants;
                  const statusClass =
                    event.status === "live"
                      ? "border-red-900 bg-red-950 text-red-200"
                      : event.status === "finished"
                        ? "border-zinc-700 bg-zinc-800 text-zinc-300"
                        : "border-cyan-900 bg-cyan-950 text-cyan-200";

                  return (
                    <article
                      className={`overflow-hidden rounded-2xl border backdrop-blur-sm ${theme.cardGradients[index % theme.cardGradients.length]}`}
                      key={event.id}
                    >
                      <button
                        aria-label={`View ${event.competition.name} match details`}
                        className="block min-h-11 w-full p-5 text-left transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-cyan-300 motion-reduce:transition-none"
                        onClick={() => void openDetails(event)}
                        type="button"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className={`truncate font-semibold ${theme.accentText}`}>
                              {event.competition.name}
                            </p>
                            <p className="mt-1 text-xs text-zinc-400">
                              {genderLabels[event.gender]}
                              {event.format ? ` · ${event.format}` : ""}
                              {event.sessionType
                                ? ` · ${event.sessionType}`
                                : ""}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium capitalize ${statusClass}`}
                          >
                            {event.status.replaceAll("_", " ")}
                          </span>
                        </div>

                        <div className="mt-5 space-y-2">
                          {home ? (
                            <div className="flex items-center justify-between gap-3 rounded-xl bg-black/40 px-4 py-3 text-sm font-medium text-white">
                              <span className="min-w-0 truncate">
                                {home.name}
                              </span>
                              <span className={`shrink-0 text-lg font-semibold ${theme.accentText}`}>
                                {getScore(event, home.id) ?? ""}
                              </span>
                            </div>
                          ) : null}
                          {home && away && !event.result ? (
                            <p className="text-center text-xs font-medium uppercase tracking-widest text-zinc-500">
                              vs
                            </p>
                          ) : null}
                          {away ? (
                            <div className="flex items-center justify-between gap-3 rounded-xl bg-black/40 px-4 py-3 text-sm font-medium text-white">
                              <span className="min-w-0 truncate">
                                {away.name}
                              </span>
                              <span className={`shrink-0 text-lg font-semibold ${theme.accentText}`}>
                                {getScore(event, away.id) ?? ""}
                              </span>
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-5 border-t border-zinc-800 pt-4">
                          <div>
                            <p className="text-xs text-zinc-400">Local time</p>
                            <time
                              className="mt-1 block font-medium text-white"
                              dateTime={event.startTime}
                            >
                              {formatTime(event.startTime)}
                            </time>
                          </div>
                        </div>
                        {event.name ? (
                          <p className="mt-3 text-sm text-zinc-400">
                            {event.name}
                          </p>
                        ) : null}
                        <span className={`mt-4 inline-block text-sm font-medium ${theme.accentText}`}>
                          View match details
                        </span>
                      </button>
                      {attribution ? (
                        <p className="border-t border-zinc-800 bg-black/30 px-5 py-3 text-xs leading-5 text-zinc-400">
                          <a
                            className="underline decoration-zinc-600 underline-offset-4 hover:text-cyan-200"
                            href={attribution.licenseUrl}
                            rel="noreferrer"
                            target="_blank"
                          >
                            {attribution.attributionText}
                          </a>
                        </p>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </>
          ) : null}
        </section>
      </div>

          <aside className="sticky top-6 hidden self-start space-y-4 lg:block">
            {todayKey && selectedDate ? (
              <CalendarPanel
                events={result?.events ?? []}
                onSelectDate={selectDate}
                onShiftMonth={moveCalendarMonth}
                sport={sport}
                selectedDate={selectedDate}
                todayKey={todayKey}
              />
            ) : null}
            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-400">
                Selected match
              </h2>
              <MatchDetailsPanel
                attribution={selectedAttribution}
                detailEvent={detailEvent}
                error={detailError}
                event={selectedEvent}
                loading={detailLoading}
                sport={sport}
              />
            </div>
          </aside>
        </div>

        {mobileView === "calendar" && todayKey && selectedDate ? (
          <section
            aria-label="Calendar page"
            className="fixed inset-0 z-50 overflow-y-auto bg-black p-5 lg:hidden"
          >
            <header className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
                  OSNF Sports
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Calendar
                </h2>
              </div>
              <button
                className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100"
                onClick={() => setMobileView("events")}
                type="button"
              >
                Back to matches
              </button>
            </header>
            <CalendarPanel
              events={result?.events ?? []}
              onSelectDate={selectDate}
              onShiftMonth={moveCalendarMonth}
              sport={sport}
              selectedDate={selectedDate}
              todayKey={todayKey}
            />
            <div className="mt-6">
              <h3 className="mb-3 font-semibold text-white">
                {new Intl.DateTimeFormat(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                }).format(dateFromKey(selectedDate))}
              </h3>
              {loading ? (
                <LoadingSchedule />
              ) : dayEvents.length > 0 ? (
                <div className="space-y-3">
                  {dayEvents.map((event, index) => (
                    <button
                      className={`block w-full rounded-xl border p-4 text-left backdrop-blur-sm ${theme.cardGradients[index % theme.cardGradients.length]}`}
                      key={event.id}
                      onClick={() => void openDetails(event)}
                      type="button"
                    >
                      <span className={`block text-sm font-medium ${theme.accentText}`}>
                        {event.competition.name}
                      </span>
                      <span className="mt-1 block text-sm text-white">
                        {event.participants
                          .map((participant) => participant.name)
                          .join(" vs ")}
                      </span>
                      <span className="mt-2 block text-xs text-zinc-400">
                        {formatTime(event.startTime)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
                  No events listed for this day.
                </p>
              )}
            </div>
          </section>
        ) : null}

        {mobileView === "details" && selectedEvent ? (
          <section
            aria-label="Match details page"
            className="fixed inset-0 z-50 overflow-y-auto bg-black p-5 lg:hidden"
          >
            <header className="mb-6 flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-white">Match details</h2>
              <button
                className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100"
                onClick={() => setMobileView("events")}
                type="button"
              >
                Back to matches
              </button>
            </header>
            <MatchDetailsPanel
              attribution={selectedAttribution}
              detailEvent={detailEvent}
              error={detailError}
              event={selectedEvent}
              loading={detailLoading}
              sport={sport}
            />
          </section>
        ) : null}
      </div>
    </main>
  );
}
