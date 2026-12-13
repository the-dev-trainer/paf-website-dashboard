import "server-only";
import type { InsightsRepository } from "./repository";
import { supabaseRepository } from "./supabase-store";

/** The repository used by the whole dashboard and the client space. */
export const repo: InsightsRepository = supabaseRepository;

export type { InsightsRepository };
