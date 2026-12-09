import { openLigaDbAdapter } from "@/lib/sources/openligadb";
import type { SourceAdapter } from "@/types/source";

export const sourceAdapters = new Map<string, SourceAdapter>([
  [openLigaDbAdapter.id, openLigaDbAdapter],
]);
