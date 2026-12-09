import { getEventById } from "@/lib/sources/service";
import { sourceById } from "@/config/sources";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const result = await getEventById(decodeURIComponent(id), {
      forceRefresh: false,
    });

    if (!result.event) {
      return Response.json(
        {
          error: result.warnings[0] ?? "Event not found.",
          warnings: result.warnings,
        },
        { status: result.warnings.length > 0 ? 503 : 404 },
      );
    }

    const source = sourceById.get(result.event.source);
    return Response.json(
      {
        event: result.event,
        meta: {
          stale: result.stale,
          warnings: result.warnings,
          ...(source
            ? {
                sourceAttribution: {
                  licenseUrl: source.licenseUrl,
                  attributionText: source.attributionText,
                },
              }
            : {}),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The event source request failed.",
      },
      { status: 502 },
    );
  }
}
