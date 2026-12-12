import "server-only";
import type { InsightsRepository } from "./repository";
import { jsonRepository } from "./json-store";

/**
 * The repository used by the whole dashboard.
 * To move to Supabase: implement `InsightsRepository` with the Supabase
 * client (e.g. `supabase-store.ts`) and export it here instead.
 */
export const repo: InsightsRepository = jsonRepository;

export type { InsightsRepository };
