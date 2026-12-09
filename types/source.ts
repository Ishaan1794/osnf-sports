import type {
  CompetitionLevel,
  CricketFormat,
  Event,
  Gender,
  Sport,
} from "@/types/event";

export type CommercialUse = "yes" | "no" | "unclear";

export type SourceHealthStatus =
  | "unknown"
  | "working"
  | "failing"
  | "rate-limited"
  | "key-missing";

export interface SourceDefinition {
  id: string;
  name: string;
  baseUrl: string;
  licenseUrl: string;
  termsUrl: string;
  keyRequired: boolean;
  apiKeyEnv?: string;
  minimumRequestIntervalSeconds?: number;
  rateLimit: {
    publishedPerMinute: number | null;
    clientRequestsPerSecond: number;
  };
  liveDataOnFreeTier: "yes" | "no" | "unclear";
  commercialUse: CommercialUse;
  commercialNote?: string;
  attributionRequired: boolean;
  attributionText: string;
  notes: string;
}

export interface CacheTTLs {
  live: number;
  schedule: number;
}

export interface CompetitionSourceConfig {
  id: string;
  name: string;
  sport: Sport;
  gender: Gender;
  level: CompetitionLevel;
  format?: CricketFormat;
  available: boolean;
  unavailableReason?: string;
  primarySources: string[];
  fallbackSources: string[];
  sourceCompetitionIds: Record<string, string>;
  cacheTTL: CacheTTLs;
}

export interface DateRange {
  from: Date;
  to: Date;
}

export interface FetchOptions {
  forceRefresh: boolean;
}

export interface SourceBatch {
  events: Event[];
  stale: boolean;
  warnings: string[];
}

export interface SourceAdapter {
  readonly id: string;
  fetchEvents(
    competition: CompetitionSourceConfig,
    range: DateRange,
    options: FetchOptions,
  ): Promise<SourceBatch>;
  fetchEvent(
    competition: CompetitionSourceConfig,
    providerEventId: string,
    options: FetchOptions,
  ): Promise<SourceBatch>;
}

export interface SourceHealth {
  id: string;
  name: string;
  status: SourceHealthStatus;
  lastSuccessAt: string | null;
  lastError: string | null;
  cacheAgeSeconds: number | null;
}

export interface SourceHealthResponse extends SourceHealth {
  keyRequired: boolean;
  keyMissing: boolean;
  apiKeyEnv?: string;
  rateLimit: SourceDefinition["rateLimit"];
  liveDataOnFreeTier: SourceDefinition["liveDataOnFreeTier"];
  commercialUse: CommercialUse;
  commercialNote?: string;
  licenseUrl: string;
  termsUrl: string;
  attributionRequired: boolean;
  attributionText: string;
  notes: string;
}
