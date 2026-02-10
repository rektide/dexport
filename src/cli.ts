#!/usr/bin/env node
import { cli, define } from "gunshi";
import { realpath } from "node:fs/promises";
import type { OverwriteMode, LinkPredicate } from "./types.ts";
import { ensureUrl, applyReplaceHost } from "./url/util.ts";
import { originPredicate, subtreePredicate } from "./url/predicates.ts";
import { scrapePage } from "./scraper/scraper.ts";

const command = define({
  args: {
    urls: { type: "positional", description: "URLs to scrape", multiple: true },
    url: { type: "string", description: "URL to start scraping" },
    output: { type: "string", description: "Output directory" },
    predicate: {
      type: "string",
      description: "Link predicate: origin or subtree",
      default: "subtree",
    },
    overwrite: {
      type: "string",
      description: "Overwrite mode: ignore, cache, or update",
      default: "cache",
    },
    "strip-host": { type: "boolean", description: "Remove hostname from output paths" },
    "replace-host": {
      type: "string",
      description: "Replace hostname in URLs with specified hostname",
    },
  },
  async run(ctx) {
    const {
      url,
      urls,
      output,
      predicate,
      overwrite,
      "strip-host": stripHost,
      "replace-host": replacementHost,
    } = ctx.values;
    const urlList = url ? [url] : (urls ?? []);

    if (urlList.length === 0) {
      console.error("No URLs provided. Use positional arguments or --url.");
      return;
    }

    const outputDir = output ?? ".";
    const parsedUrls = urlList.map((u) => ensureUrl(u));

    if (replacementHost) {
      for (let i = 0; i < parsedUrls.length; i++) {
        parsedUrls[i] = applyReplaceHost(parsedUrls[i], replacementHost);
      }
    }

    const linkPredicate: LinkPredicate =
      predicate === "origin" ? originPredicate(parsedUrls[0]) : subtreePredicate(parsedUrls[0]);

    const queue = new Set<string>(parsedUrls.map((u) => u.href));
    const processed = new Set<string>();

    while (queue.size > 0) {
      const nextUrl = Array.from(queue)[0];
      queue.delete(nextUrl);

      let urlObj = ensureUrl(nextUrl);
      if (replacementHost) {
        urlObj = applyReplaceHost(urlObj, replacementHost);
      }

      await scrapePage(
        urlObj,
        outputDir,
        linkPredicate,
        queue,
        processed,
        overwrite as OverwriteMode,
        stripHost,
        replacementHost,
      );
    }

    console.error(`Scraping complete. ${processed.size} pages processed.`);
  },
});

if (import.meta.url === `file://${await realpath(process.argv[1])}`) {
  await cli(process.argv.slice(2), command);
}
