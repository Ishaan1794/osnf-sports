export type Sport = "football" | "motorsport" | "cricket";

export type Gender = "men" | "women" | "mixed" | "unknown";

export type CompetitionLevel =
  | "international"
  | "club"
  | "domestic"
  | "unknown";

export type EventStatus =
  | "scheduled"
  | "live"
  | "finished"
  | "postponed"
  | "cancelled";

export type CricketFormat = "Test" | "ODI" | "T20" | "T20I" | "unknown";

export type MotorsportSessionType =
  | "Race"
  | "Qualifying"
  | "Practice"
  | "Sprint";

export type LiveClockUnit = "minute" | "lap" | "over";

export interface Participant {
  id: string;
  name: string;
  abbreviation?: string;
  logoUrl?: string;
  teamName?: string;
  score?: string | number;
}

export interface ResultEntry {
  participantId: string;
  position?: number | null;
  score?: string | number;
  points?: number;
  detail?: string;
}

export interface Result {
  summary?: string;
  entries: ResultEntry[];
}

export interface Lineup {
  formation?: string;
  starters: Participant[];
  substitutes: Participant[];
}

export interface GridPosition {
  participantId: string;
  position: number;
  time?: string;
}

export interface Event {
  id: string;
  sport: Sport;
  name?: string;
  competition: {
    id: string;
    name: string;
  };
  gender: Gender;
  level: CompetitionLevel;
  format?: CricketFormat;
  sessionType?: MotorsportSessionType;
  status: EventStatus;
  liveClock?: {
    unit: LiveClockUnit;
    value?: string;
    period?: number;
  };
  startTime: string;
  venue?: string;
  participants: Participant[];
  result?: Result;
  lineup?: Lineup;
  gridPositions?: GridPosition[];
  broadcaster?: {
    name: string;
    url?: string;
  };
  source: string;
  fetchedAt: string;
}
