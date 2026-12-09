import { sourceById } from "@/config/sources";
import type {
  SourceDefinition,
  SourceHealth,
  SourceHealthStatus,
} from "@/types/source";

interface CacheEntry {
  data: unknown;
  fetchedAt: number;
  expiresAt: number;
}

export interface FetchResult<T> {
  data: T;
  fetchedAt: string;
  cacheAgeSeconds: number;
  stale: boolean;
  warning?: string;
}

interface FetchJsonOptions {
  sourceId: string;
  ttlSeconds: number | ((data: unknown) => number);
  forceRefresh?: boolean;
  headers?: HeadersInit;
  timeoutMs?: number;
  rateLimitKey?: string;
}

interface HealthRecord {
  status: SourceHealthStatus;
  lastSuccessAt: number | null;
  lastError: string | null;
  lastCacheAt: number | null;
}

export class SourceFetchError extends Error {
  constructor(
    message: string,
    readonly sourceId: string,
    readonly statusCode?: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "SourceFetchError";
  }
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<FetchResult<unknown>>>();
const health = new Map<string, HealthRecord>();
const requestQueues = new Map<string, Promise<void>>();
const nextRequestAt = new Map<string, number>();
const nextRequestAtByKey = new Map<string, number>();
const rateLimitBackoff = new Map<
  string,
  { retryAt: number; retryCount: number }
>();

const emptyHealthRecord = (): HealthRecord => ({
  status: "unknown",
  lastSuccessAt: null,
  lastError: null,
  lastCacheAt: null,
});

const getHealthRecord = (sourceId: string): HealthRecord => {
  const record = health.get(sourceId);
  if (record) {
    return record;
  }

  const initial = emptyHealthRecord();
  health.set(sourceId, initial);
  return initial;
};

const getRetryAfterSeconds = (response: Response): number | undefined => {
  const retryAfter = response.headers.get("retry-after");
  if (!retryAfter) {
    return undefined;
  }

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds);
  }

  const retryAt = Date.parse(retryAfter);
  return Number.isNaN(retryAt)
    ? undefined
    : Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
};

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const queueSourceRequest = async <T>(
  source: SourceDefinition,
  rateLimitKey: string | undefined,
  request: () => Promise<T>,
): Promise<T> => {
  const previous = requestQueues.get(source.id) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(async () => {
    const intervalMs = 1000 / source.rateLimit.clientRequestsPerSecond;
    const scopedKey = rateLimitKey
      ? `${source.id}:${rateLimitKey}`
      : undefined;
    const delayMs = Math.max(
      0,
      (nextRequestAt.get(source.id) ?? 0) - Date.now(),
      scopedKey
        ? (nextRequestAtByKey.get(scopedKey) ?? 0) - Date.now()
        : 0,
    );

    if (delayMs > 0) {
      await wait(delayMs);
    }

    const requestStartedAt = Date.now();
    nextRequestAt.set(source.id, requestStartedAt + intervalMs);
    if (scopedKey && source.minimumRequestIntervalSeconds) {
      nextRequestAtByKey.set(
        scopedKey,
        requestStartedAt + source.minimumRequestIntervalSeconds * 1000,
      );
    }
    return request();
  });

  requestQueues.set(
    source.id,
    current.then(
      () => undefined,
      () => undefined,
    ),
  );

  return current;
};

const markSuccess = (sourceId: string, fetchedAt: number): void => {
  health.set(sourceId, {
    status: "working",
    lastSuccessAt: fetchedAt,
    lastError: null,
    lastCacheAt: fetchedAt,
  });
  rateLimitBackoff.delete(sourceId);
};

const markFailure = (
  sourceId: string,
  error: SourceFetchError,
): void => {
  const record = getHealthRecord(sourceId);
  const rateLimited = error.statusCode === 429;
  health.set(sourceId, {
    ...record,
    status: rateLimited ? "rate-limited" : "failing",
    lastError: error.message,
  });

  if (rateLimited) {
    const backoff = rateLimitBackoff.get(sourceId);
    const retryCount = (backoff?.retryCount ?? 0) + 1;
    const fallbackSeconds = Math.min(60, 2 ** (retryCount - 1) * 2);
    const retryAfterSeconds = error.retryAfterSeconds ?? fallbackSeconds;
    rateLimitBackoff.set(sourceId, {
      retryAt: Date.now() + retryAfterSeconds * 1000,
      retryCount,
    });
  }
};

export const markSourceFailure = (
  sourceId: string,
  message: string,
  statusCode?: number,
): SourceFetchError => {
  const error = new SourceFetchError(message, sourceId, statusCode);
  markFailure(sourceId, error);
  return error;
};

const toFetchError = (sourceId: string, error: unknown): SourceFetchError => {
  if (error instanceof SourceFetchError) {
    return error;
  }

  if (error instanceof Error && error.name === "AbortError") {
    return new SourceFetchError(
      "The source request timed out.",
      sourceId,
    );
  }

  return new SourceFetchError(
    error instanceof Error ? error.message : "The source request failed.",
    sourceId,
  );
};

export const markSourceKeyMissing = (sourceId: string): void => {
  const record = getHealthRecord(sourceId);
  health.set(sourceId, {
    ...record,
    status: "key-missing",
    lastError: null,
  });
};

export const fetchJson = async <T = unknown>(
  url: string,
  options: FetchJsonOptions,
): Promise<FetchResult<T>> => {
  const source = sourceById.get(options.sourceId);
  if (!source) {
    throw new SourceFetchError(
      `Source "${options.sourceId}" is not registered.`,
      options.sourceId,
    );
  }

  const cacheKey = `${options.sourceId}:${url}`;
  const now = Date.now();
  const cached = cache.get(cacheKey);

  if (!options.forceRefresh && cached && cached.expiresAt > now) {
    return {
      data: cached.data as T,
      fetchedAt: new Date(cached.fetchedAt).toISOString(),
      cacheAgeSeconds: Math.floor((now - cached.fetchedAt) / 1000),
      stale: false,
    };
  }

  const activeRequest = inFlight.get(cacheKey);
  if (activeRequest) {
    return (await activeRequest) as FetchResult<T>;
  }

  const request = queueSourceRequest(source, options.rateLimitKey, async () => {
    const backoff = rateLimitBackoff.get(options.sourceId);
    if (backoff && backoff.retryAt > Date.now()) {
      throw new SourceFetchError(
        "The source is in rate-limit backoff.",
        options.sourceId,
        429,
        Math.ceil((backoff.retryAt - Date.now()) / 1000),
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 8000,
    );

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...Object.fromEntries(new Headers(options.headers).entries()),
        },
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new SourceFetchError(
          `The source returned HTTP ${response.status}.`,
          options.sourceId,
          response.status,
          getRetryAfterSeconds(response),
        );
      }

      const data: unknown = await response.json();
      const fetchedAt = Date.now();
      const ttlSeconds =
        typeof options.ttlSeconds === "function"
          ? options.ttlSeconds(data)
          : options.ttlSeconds;

      cache.set(cacheKey, {
        data,
        fetchedAt,
        expiresAt: fetchedAt + Math.max(0, ttlSeconds) * 1000,
      });
      markSuccess(options.sourceId, fetchedAt);

      return {
        data,
        fetchedAt: new Date(fetchedAt).toISOString(),
        cacheAgeSeconds: 0,
        stale: false,
      };
    } finally {
      clearTimeout(timeout);
    }
  });

  const trackedRequest = request.catch((caught: unknown) => {
    const error = toFetchError(options.sourceId, caught);
    markFailure(options.sourceId, error);
    throw error;
  });

  inFlight.set(cacheKey, trackedRequest);

  try {
    return (await trackedRequest) as FetchResult<T>;
  } catch (caught) {
    if (cached) {
      const error = toFetchError(options.sourceId, caught);
      return {
        data: cached.data as T,
        fetchedAt: new Date(cached.fetchedAt).toISOString(),
        cacheAgeSeconds: Math.floor((Date.now() - cached.fetchedAt) / 1000),
        stale: true,
        warning: `${error.message} Serving stale cached data.`,
      };
    }

    throw caught;
  } finally {
    inFlight.delete(cacheKey);
  }
};

export const getSourceHealth = (
  source: SourceDefinition,
): SourceHealth => {
  const record = getHealthRecord(source.id);
  const cacheAgeSeconds =
    record.lastCacheAt === null
      ? null
      : Math.max(0, Math.floor((Date.now() - record.lastCacheAt) / 1000));

  return {
    id: source.id,
    name: source.name,
    status: record.status,
    lastSuccessAt:
      record.lastSuccessAt === null
        ? null
        : new Date(record.lastSuccessAt).toISOString(),
    lastError: record.lastError,
    cacheAgeSeconds,
  };
};
