import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { parse as parseEnv } from "dotenv";
import type { Database } from "../src/types/database.ts";

function readEnvFile(fileName: string): Record<string, string> {
  const path = resolve(process.cwd(), fileName);
  return existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
}

async function createSnapshot(): Promise<void> {
  try {
    const localEnv = readEnvFile(".env.local");
    const defaultEnv = readEnvFile(".env");
    const supabaseUrl =
      process.env.VITE_SUPABASE_URL?.trim() ||
      localEnv.VITE_SUPABASE_URL?.trim() ||
      defaultEnv.VITE_SUPABASE_URL?.trim();
    const publishableKey =
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      localEnv.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      defaultEnv.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

    if (!supabaseUrl || !publishableKey) {
      console.warn(
        "Snapshot generation skipped: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are required.",
      );
      return;
    }

    const supabase = createClient<Database>(supabaseUrl, publishableKey);
    const timeoutSignal = AbortSignal.timeout(10_000);
    const [entitiesResult, regionsResult] = await Promise.all([
      supabase
        .from("entities_full")
        .select("*")
        .order("start_year")
        .order("name")
        .abortSignal(timeoutSignal),
      supabase
        .from("regions")
        .select("*")
        .order("sort_order")
        .abortSignal(timeoutSignal),
    ]);

    if (entitiesResult.error) {
      throw new Error(`entities_full query failed: ${entitiesResult.error.message}`);
    }
    if (regionsResult.error) {
      throw new Error(`regions query failed: ${regionsResult.error.message}`);
    }

    const entities = entitiesResult.data;
    const regions = regionsResult.data;
    if (entities.length < 100) {
      throw new Error(`Expected at least 100 entities; received ${entities.length}.`);
    }
    if (regions.length !== 6) {
      throw new Error(`Expected 6 regions; received ${regions.length}.`);
    }

    const snapshotPath = resolve(
      process.cwd(),
      "src",
      "data",
      "snapshot.json",
    );
    if (existsSync(snapshotPath)) {
      const existingSnapshot: {
        entities?: unknown;
        regions?: unknown;
      } = JSON.parse(readFileSync(snapshotPath, "utf8"));
      if (
        isDeepStrictEqual(existingSnapshot.entities, entities) &&
        isDeepStrictEqual(existingSnapshot.regions, regions)
      ) {
        console.log("Snapshot unchanged");
        return;
      }
    }

    // Write only after both queries and sanity checks succeed, preserving any prior snapshot on failure.
    const generatedAt = new Date().toISOString();
    const snapshot = { generatedAt, entities, regions };
    writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
    console.log(
      `Snapshot written: ${entities.length} entities, ${regions.length} regions (${generatedAt}).`,
    );
  } catch (error) {
    console.warn(
      "Snapshot generation skipped:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

await createSnapshot();
