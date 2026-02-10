import type { PageStats } from "./types.ts";

async function logFileStats(stats: PageStats) {
  console.log(JSON.stringify(stats));
}

export { logFileStats };
