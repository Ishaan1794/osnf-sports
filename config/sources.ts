import type {
  CompetitionSourceConfig,
  SourceDefinition,
} from "@/types/source";

export const sources: SourceDefinition[] = [
  {
    id: "openligadb",
    name: "OpenLigaDB",
    baseUrl: "https://api.openligadb.de",
    licenseUrl: "https://www.openligadb.de/en/license",
    termsUrl: "https://www.openligadb.de/en/terms-of-use",
    keyRequired: false,
    rateLimit: {
      publishedPerMinute: null,
      clientRequestsPerSecond: 0.2,
    },
    minimumRequestIntervalSeconds: 60,
    liveDataOnFreeTier: "yes",
    commercialUse: "yes",
    commercialNote:
      "The ODbL 1.0 data license permits commercial use with attribution and share-alike obligations for publicly distributed modified databases. API access is currently free without registration; its access terms may change.",
    attributionRequired: true,
    attributionText:
      "Data from OpenLigaDB (www.openligadb.de), licensed under ODbL 1.0",
    notes:
      "Retrieve centrally, cache schedule data, identify this app in the User-Agent, and follow the provider's fair-use limits. The data license does not cover club names, trademarks, crests, or logos.",
  },
];

const defaultCacheTTL = {
  live: 60,
  schedule: 21_600,
} as const;

const availableCompetition = (
  config: Omit<CompetitionSourceConfig, "cacheTTL" | "available">,
): CompetitionSourceConfig => ({
  ...config,
  available: true,
  cacheTTL: defaultCacheTTL,
});

const unavailableCompetition = (
  config: Omit<
    CompetitionSourceConfig,
    "cacheTTL" | "available" | "unavailableReason"
  >,
): CompetitionSourceConfig => ({
  ...config,
  available: false,
  unavailableReason:
    "No provider with verified commercial-use terms is configured for this competition.",
  cacheTTL: defaultCacheTTL,
});

const openLigaDbCompetition = (
  id: string,
  name: string,
  gender: CompetitionSourceConfig["gender"],
  level: CompetitionSourceConfig["level"],
  leagueShortcut: string,
): CompetitionSourceConfig =>
  availableCompetition({
    id,
    name,
    sport: "football",
    gender,
    level,
    primarySources: ["openligadb"],
    fallbackSources: [],
    sourceCompetitionIds: { openligadb: leagueShortcut },
  });

const unavailableFootballCompetition = (
  id: string,
  name: string,
  gender: CompetitionSourceConfig["gender"],
  level: CompetitionSourceConfig["level"],
): CompetitionSourceConfig =>
  unavailableCompetition({
    id,
    name,
    sport: "football",
    gender,
    level,
    primarySources: [],
    fallbackSources: [],
    sourceCompetitionIds: {},
  });

const unavailableCricketCompetition = (
  id: string,
  name: string,
  gender: CompetitionSourceConfig["gender"],
  level: CompetitionSourceConfig["level"],
  format: NonNullable<CompetitionSourceConfig["format"]> = "unknown",
): CompetitionSourceConfig =>
  unavailableCompetition({
    id,
    name,
    sport: "cricket",
    gender,
    level,
    format,
    primarySources: [],
    fallbackSources: [],
    sourceCompetitionIds: {},
  });

const unavailableMotorsportCompetition = (
  id: string,
  name: string,
): CompetitionSourceConfig =>
  unavailableCompetition({
    id,
    name,
    sport: "motorsport",
    gender: "unknown",
    level: "unknown",
    primarySources: [],
    fallbackSources: [],
    sourceCompetitionIds: {},
  });

export const competitions: CompetitionSourceConfig[] = [
  openLigaDbCompetition(
    "premier-league",
    "Premier League",
    "men",
    "domestic",
    "pl",
  ),
  unavailableFootballCompetition("la-liga", "La Liga", "men", "domestic"),
  unavailableFootballCompetition("serie-a", "Serie A", "men", "domestic"),
  openLigaDbCompetition(
    "bundesliga",
    "Bundesliga",
    "men",
    "domestic",
    "bl1",
  ),
  unavailableFootballCompetition("ligue-1", "Ligue 1", "men", "domestic"),
  openLigaDbCompetition(
    "champions-league",
    "UEFA Champions League",
    "men",
    "club",
    "ucl",
  ),
  unavailableFootballCompetition(
    "copa-del-rey",
    "Copa del Rey",
    "men",
    "domestic",
  ),
  openLigaDbCompetition(
    "world-cup",
    "FIFA World Cup",
    "men",
    "international",
    "wm2026_xlife@2026",
  ),
  openLigaDbCompetition(
    "europa-league",
    "UEFA Europa League",
    "men",
    "club",
    "uel2026",
  ),
  unavailableFootballCompetition("fa-cup", "FA Cup", "men", "domestic"),
  unavailableFootballCompetition(
    "world-cup-qualifiers",
    "FIFA World Cup Qualifiers",
    "unknown",
    "international",
  ),
  unavailableFootballCompetition(
    "womens-super-league",
    "Women's Super League",
    "women",
    "domestic",
  ),
  unavailableFootballCompetition("liga-f", "Liga F", "women", "domestic"),
  unavailableCricketCompetition(
    "international-cricket-men",
    "International Cricket (Men)",
    "men",
    "international",
  ),
  unavailableCricketCompetition(
    "international-cricket-women",
    "International Cricket (Women)",
    "women",
    "international",
  ),
  unavailableCricketCompetition(
    "ipl",
    "Indian Premier League",
    "men",
    "domestic",
    "T20",
  ),
  unavailableCricketCompetition(
    "wpl",
    "Women's Premier League",
    "women",
    "domestic",
    "T20",
  ),
  unavailableCricketCompetition(
    "bbl",
    "Big Bash League",
    "men",
    "domestic",
    "T20",
  ),
  unavailableCricketCompetition(
    "wbbl",
    "Women's Big Bash League",
    "women",
    "domestic",
    "T20",
  ),
  unavailableMotorsportCompetition("formula-one", "Formula One"),
  unavailableMotorsportCompetition("motogp", "MotoGP"),
  unavailableMotorsportCompetition("wrc", "World Rally Championship"),
  unavailableMotorsportCompetition(
    "wec",
    "World Endurance Championship / Le Mans",
  ),
  unavailableMotorsportCompetition("indycar", "IndyCar"),
  unavailableMotorsportCompetition("nascar", "NASCAR"),
];

export const sourceById = new Map(sources.map((source) => [source.id, source]));

export const competitionById = new Map(
  competitions.map((competition) => [competition.id, competition]),
);
