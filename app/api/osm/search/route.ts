import { NextResponse } from "next/server";
import {
  nominatimQueries,
  nominatimSearchUrl,
  parseNominatimResults,
} from "@/app/lib/nominatim";

const NOMINATIM_USER_AGENT =
  "AcciSure/1.0 (accident location search; contact=ops@accisure.local)";

const cache = new Map<string, { expires: number; body: unknown }>();
const CACHE_MS = 10 * 60 * 1000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 3) {
    return NextResponse.json([]);
  }

  const cached = cache.get(query.toLowerCase());
  if (cached && cached.expires > Date.now()) {
    return NextResponse.json(cached.body);
  }

  const queries = nominatimQueries(query);
  let lastError: string | null = null;

  for (let index = 0; index < queries.length; index += 1) {
    if (index > 0) await sleep(1100);
    try {
      const response = await fetch(nominatimSearchUrl(queries[index]!), {
        headers: {
          Accept: "application/json",
          "User-Agent": NOMINATIM_USER_AGENT,
        },
        cache: "no-store",
      });
      if (!response.ok) {
        lastError = "Unable to search OpenStreetMap for that location.";
        continue;
      }
      const payload = await response.json();
      if (parseNominatimResults(payload).length > 0) {
        cache.set(query.toLowerCase(), {
          expires: Date.now() + CACHE_MS,
          body: payload,
        });
        return NextResponse.json(payload);
      }
    } catch {
      lastError = "Unable to search OpenStreetMap for that location.";
    }
  }

  if (lastError) {
    return NextResponse.json({ message: lastError }, { status: 502 });
  }
  return NextResponse.json([]);
}
