import Link from "next/link";
import { competitions, sources } from "@/config/sources";

export const metadata = {
  title: "Data resources | OSNF Sports",
  description:
    "Commercial-use license, provider terms, coverage, and attribution for OSNF Sports.",
};

export default function ResourcesPage() {
  return (
    <main className="flex-1 px-6 py-12">
      <div className="mx-auto w-full max-w-5xl">
        <Link
          className="text-sm font-medium text-blue-700 underline underline-offset-4 dark:text-blue-300"
          href="/"
        >
          Back to home
        </Link>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">
          Data resources
        </h1>
        <p className="mt-3 max-w-3xl leading-7 text-zinc-700 dark:text-zinc-300">
          This page lists every provider currently used by OSNF Sports and its
          published commercial-use terms. Data is fetched and cached on the
          server; the browser does not call providers directly.
        </p>

        <div className="mt-8 space-y-5">
          {sources.map((source) => {
            const coveredCompetitions = competitions.filter((competition) =>
              [
                ...competition.primarySources,
                ...competition.fallbackSources,
              ].includes(source.id),
            );

            return (
              <article
                className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
                key={source.id}
              >
                <h2 className="text-xl font-semibold text-zinc-950 dark:text-white">
                  <a
                    className="underline decoration-zinc-400 underline-offset-4"
                    href={source.baseUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {source.name}
                  </a>
                </h2>
                <p className="mt-3 leading-7 text-zinc-700 dark:text-zinc-300">
                  {source.commercialNote}
                </p>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-zinc-950 dark:text-white">
                      Data license
                    </dt>
                    <dd className="mt-1">
                      <a
                        className="text-blue-700 underline underline-offset-4 dark:text-blue-300"
                        href={source.licenseUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        OpenLigaDB ODbL 1.0 license
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-950 dark:text-white">
                      API terms
                    </dt>
                    <dd className="mt-1">
                      <a
                        className="text-blue-700 underline underline-offset-4 dark:text-blue-300"
                        href={source.termsUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        OpenLigaDB API terms of use
                      </a>
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-zinc-950 dark:text-white">
                      Required attribution
                    </dt>
                    <dd className="mt-1">{source.attributionText}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-zinc-950 dark:text-white">
                      Configured coverage
                    </dt>
                    <dd className="mt-1">
                      {coveredCompetitions.length > 0
                        ? coveredCompetitions
                            .map((competition) => competition.name)
                            .join(", ")
                        : "No competitions"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                  OpenLigaDB&apos;s data license does not grant rights to club
                  names, trademarks, crests, or logos. The app does not embed
                  provider-supplied team images. Provider records are
                  community-entered and may be incomplete or delayed.
                </p>
              </article>
            );
          })}
        </div>

        <section className="mt-8 rounded-2xl border border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
          <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
            Unavailable coverage
          </h2>
          <p className="mt-2 leading-7 text-zinc-700 dark:text-zinc-300">
            No provider with verified commercial-use terms is currently
            configured for Cricket or Motorsport, or for unsupported football
            competitions. These events are not generated or substituted.
          </p>
        </section>

        <p className="mt-6 leading-7 text-zinc-700 dark:text-zinc-300">
          Publicly served normalized event data from OpenLigaDB is offered
          under ODbL 1.0 where it constitutes a modified database. The app
          code is separate. This page is informational and is not legal advice.
        </p>
        <p className="mt-4 leading-7 text-zinc-700 dark:text-zinc-300">
          The provider identifies its English license and API-terms pages as
          courtesy translations. Its authoritative German pages are the{" "}
          <a
            className="text-blue-700 underline underline-offset-4 dark:text-blue-300"
            href="https://www.openligadb.de/lizenz"
            rel="noreferrer"
            target="_blank"
          >
            data license
          </a>{" "}
          and{" "}
          <a
            className="text-blue-700 underline underline-offset-4 dark:text-blue-300"
            href="https://www.openligadb.de/nutzungsbedingungen"
            rel="noreferrer"
            target="_blank"
          >
            API terms
          </a>
          .
        </p>
        <a
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xl border border-zinc-300 px-5 py-3 font-medium text-zinc-900 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-zinc-700 dark:text-white dark:hover:bg-zinc-800 dark:focus-visible:outline-blue-300"
          download
          href="/legal.pdf"
        >
          Download legal.pdf
        </a>
      </div>
    </main>
  );
}
