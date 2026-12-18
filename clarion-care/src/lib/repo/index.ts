"use client";

import { isSupabaseConfigured } from "../config";
import { createLocalRepo } from "./local";
import { createSupabaseRepo } from "./supabase";
import type { Repo } from "./types";

let repo: Repo | null = null;

/** Supabase when env vars are set, otherwise the local demo store. */
export function getRepo(): Repo {
  repo ??= isSupabaseConfigured ? createSupabaseRepo() : createLocalRepo();
  return repo;
}

export type { Repo } from "./types";
