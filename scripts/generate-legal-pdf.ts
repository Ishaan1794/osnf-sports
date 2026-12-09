import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { appContactEmail } from "@/config/brand";
import { competitions, sources } from "@/config/sources";

const wrapLine = (line: string, width: number): string[] => {
  const words = line.split(/\s+/).filter(Boolean);
  const wrapped: string[] = [];
  let current = "";

  for (const word of words) {
    if (current && `${current} ${word}`.length > width) {
      wrapped.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }

  if (current) {
    wrapped.push(current);
  }

  return wrapped.length > 0 ? wrapped : [""];
};

const escapePdfText = (value: string): string =>
  value
    .replace(/[^\x20-\x7e]/g, "-")
    .replace(/[\\()]/g, "\\$&");

const activeSource = sources[0];
if (!activeSource) {
  throw new Error("Cannot generate the legal PDF without an active source.");
}

const activeCompetitions = competitions.filter((competition) =>
  [
    ...competition.primarySources,
    ...competition.fallbackSources,
  ].includes(activeSource.id),
);
const unavailableSports = [...new Set(
  competitions
    .map((competition) => competition.sport)
    .filter(
      (sport) =>
        !competitions.some(
          (competition) =>
            competition.sport === sport && competition.available,
        ),
    ),
)];

const documentLines = [
  "OSNF - Data Sources and Legal Information",
  `Generated: ${new Date().toISOString().slice(0, 10)}`,
  "",
  "Active source",
  `${activeSource.name} - ${activeSource.baseUrl}`,
  `Data license: ${activeSource.licenseUrl}`,
  `API terms: ${activeSource.termsUrl}`,
  "Authoritative German pages: https://www.openligadb.de/lizenz and",
  "https://www.openligadb.de/nutzungsbedingungen",
  "ODbL 1.0 text: https://opendatacommons.org/licenses/odbl/1-0/",
  activeSource.commercialNote ?? "",
  "",
  "Attribution",
  activeSource.attributionText,
  "This attribution is shown in the website footer and on the resources page.",
  "",
  "API use",
  "API access is currently free and registration-free; its terms may change.",
  "This app retrieves data centrally, caches schedules for six hours, and",
  "uses a User-Agent with the app name and operator contact:",
  `OSNF Sports/1.0 (+mailto:${appContactEmail})`,
  "The adapter enforces at least 60 seconds between requests per competition.",
  "",
  "Configured football competitions",
  ...activeCompetitions.map((competition) => `- ${competition.name}`),
  "",
  "Rights and sharing",
  "ODbL 1.0 permits commercial use with attribution. A publicly distributed",
  "modified database must remain under ODbL 1.0. Normalized event data made",
  "available by this app is offered under ODbL 1.0 where it is a modified",
  "database; the license does not apply to the app's code.",
  "The data license does not grant rights to club names, trademarks, crests,",
  "logos, or externally hosted images. This app does not embed provider team",
  "images. Check separate rights before commercial publication.",
  "",
  `No provider is currently configured for: ${unavailableSports.join(", ")}.`,
  "Events for unavailable competitions are not invented or substituted.",
  "Provider records are community-entered and may be incomplete or delayed.",
  "",
  `Contact: ${appContactEmail}`,
  "Made by OSNF",
  "Informational summary only; not legal advice.",
];

const lines = documentLines.flatMap((line) => wrapLine(line, 88));
const stream = [
  "BT",
  "/F1 10 Tf",
  "50 750 Td",
  "14 TL",
  ...lines.flatMap((line, index) => [
    ...(index === 0 ? [] : ["T*"]),
    `(${escapePdfText(line)}) Tj`,
  ]),
  "ET",
].join("\n");

const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  `<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`,
];

let pdf = "%PDF-1.4\n";
const offsets = [0];
for (const [index, object] of objects.entries()) {
  offsets.push(Buffer.byteLength(pdf, "ascii"));
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
}

const xrefOffset = Buffer.byteLength(pdf, "ascii");
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
pdf += offsets
  .slice(1)
  .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
  .join("");
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

const main = async (): Promise<void> => {
  const outputPath = resolve(process.cwd(), "public", "legal.pdf");
  await mkdir(resolve(process.cwd(), "public"), { recursive: true });
  await writeFile(outputPath, pdf, "ascii");
  console.log(`Generated ${outputPath}`);
};

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "PDF generation failed.",
  );
  process.exitCode = 1;
});
