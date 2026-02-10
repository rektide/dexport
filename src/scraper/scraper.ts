import { access, mkdir, stat, writeFile } from "node:fs/promises";
import type { OverwriteMode, LinkPredicate } from "../types.ts";
import { logFileStats } from "../stats.ts";
import { getPageOutputPath } from "../url/paths.ts";
import { extractResources } from "./html.ts";
import { downloadAsset } from "./downloader.ts";
import { seenAssets } from "./seen.ts";

async function scrapePage(
  url: URL,
  outputDir: string,
  predicate: LinkPredicate,
  queue: Set<string>,
  processed: Set<string>,
  overwrite: OverwriteMode,
  stripHost: boolean,
  replacementHost?: string,
): Promise<void> {
  const urlWithoutHash = url.href.split("#")[0];
  if (processed.has(urlWithoutHash)) return;

  processed.add(urlWithoutHash);

  const response = await fetch(url.href);
  if (!response.ok) {
    return;
  }

  const html = await response.text();

  const { links, assets } = extractResources(html, url, replacementHost);

  const filteredLinks = new Set<string>();
  for (const link of links) {
    try {
      const linkUrl = new URL(link);
      if (predicate(linkUrl, url) && !processed.has(linkUrl.href.split("#")[0])) {
        filteredLinks.add(link);
      }
    } catch {}
  }

  const hasChildResources = [...filteredLinks, ...assets].some((resource) => {
    const urlPrefix = url.href.endsWith("/") ? url.href.slice(0, -1) : url.href;
    return resource.startsWith(urlPrefix + "/");
  });

  const outputPath = getPageOutputPath(url, outputDir, stripHost, hasChildResources);

  const { dirname } = await import("node:path");
  let cached = false;

  try {
    await access(outputPath);

    if (overwrite === "ignore") {
      const fileStats = await stat(outputPath);
      logFileStats({
        url: url.href,
        path: outputPath,
        size: fileStats.size,
        links: filteredLinks.size,
        assets: assets.size,
        cached: true,
      });
      return;
    }

    if (overwrite === "cache") {
      cached = true;
    } else {
      await mkdir(dirname(outputPath), { recursive: true });
      await writeFile(outputPath, html);
    }
  } catch {
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, html);
  }

  for (const link of filteredLinks) {
    const linkWithoutHash = link.split("#")[0];
    if (!queue.has(linkWithoutHash) && !processed.has(linkWithoutHash)) {
      queue.add(linkWithoutHash);
    }
  }

  for (const asset of assets) {
    if (seenAssets.has(asset)) continue;

    seenAssets.add(asset);

    try {
      await downloadAsset(new URL(asset), outputDir, overwrite, stripHost, replacementHost);
    } catch {}
  }

  const fileStats = await stat(outputPath);
  logFileStats({
    url: url.href,
    path: outputPath,
    size: fileStats.size,
    links: filteredLinks.size,
    assets: assets.size,
    cached,
  });
}

export { scrapePage };
