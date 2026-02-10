#!/usr/bin/env node
import { cli, define } from "gunshi";
import { HTMLRewriter } from "html-rewriter-wasm";
import { access, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

type OverwriteMode = "ignore" | "cache" | "update";

type LinkPredicate = (url: URL, baseUrl: URL) => boolean;

interface PageStats {
  url: string;
  path: string;
  size: number;
  links: number;
  assets: number;
  cached: boolean;
}

function originPredicate(baseUrl: URL): LinkPredicate {
  return (url) => url.origin === baseUrl.origin;
}

function subtreePredicate(baseUrl: URL): LinkPredicate {
  return (url) => url.href.startsWith(baseUrl.href);
}

function ensureUrl(urlString: string): URL {
  if (!urlString.includes("://")) {
    urlString = "https://" + urlString;
  }
  return new URL(urlString);
}

function getDefaultOutput(url: URL): string {
  const pathname = url.pathname;
  const cleanedPath = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const parts = cleanedPath.split("/").filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : url.hostname;
}

function applyReplaceHost(url: URL, newHost: string): URL {
  const newUrl = new URL(url.href);
  newUrl.hostname = newHost;
  return newUrl;
}

async function logFileStats(stats: PageStats) {
  console.log(JSON.stringify(stats));
}

async function downloadAsset(
  url: URL,
  outputDir: string,
  overwrite: OverwriteMode,
  stripHost: boolean,
  replacementHost?: string,
): Promise<boolean> {
  const assetOutputPath = stripHost
    ? join(outputDir, url.pathname)
    : join(outputDir, url.hostname, url.pathname);

  try {
    await access(assetOutputPath);

    if (overwrite === "ignore") {
      const assetStats = await stat(assetOutputPath);
      logFileStats({
        url: url.href,
        path: assetOutputPath,
        size: assetStats.size,
        links: 0,
        assets: 0,
        cached: true,
      });
      return true;
    }

    if (overwrite === "cache") {
      const assetStats = await stat(assetOutputPath);
      logFileStats({
        url: url.href,
        path: assetOutputPath,
        size: assetStats.size,
        links: 0,
        assets: 0,
        cached: true,
      });
      return true;
    }
  } catch {}

  const fetchUrl = replacementHost ? applyReplaceHost(url, replacementHost) : url;
  const response = await fetch(fetchUrl.href);
  if (!response.ok) {
    return false;
  }

  const assetData = await response.arrayBuffer();
  await mkdir(dirname(assetOutputPath), { recursive: true });
  await writeFile(assetOutputPath, Buffer.from(assetData));

  logFileStats({
    url: url.href,
    path: assetOutputPath,
    size: assetData.byteLength,
    links: 0,
    assets: 0,
    cached: false,
  });

  return true;
}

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

  const links = new Set<string>();
  const assets = new Set<string>();

  const rewriter = new HTMLRewriter((_chunk) => {});

  rewriter.on("a[href]", {
    element(element) {
      const href = element.getAttribute("href");
      if (!href) return;

      try {
        let linkUrl = new URL(href, url);
        if (replacementHost) {
          linkUrl = applyReplaceHost(linkUrl, replacementHost);
        }
        if (predicate(linkUrl, url) && !processed.has(linkUrl.href.split("#")[0])) {
          links.add(linkUrl.href);
        }
      } catch {}
    },
  });

  rewriter.on("img[src]", {
    element(element) {
      const src = element.getAttribute("src");
      if (!src) return;

      try {
        let assetUrl = new URL(src, url);
        if (replacementHost) {
          assetUrl = applyReplaceHost(assetUrl, replacementHost);
        }
        assets.add(assetUrl.href);
      } catch {}
    },
  });

  rewriter.on("link[href]", {
    element(element) {
      const href = element.getAttribute("href");
      if (!href) return;

      try {
        let assetUrl = new URL(href, url);
        if (replacementHost) {
          assetUrl = applyReplaceHost(assetUrl, replacementHost);
        }
        assets.add(assetUrl.href);
      } catch {}
    },
  });

  rewriter.on("script[src]", {
    element(element) {
      const src = element.getAttribute("src");
      if (!src) return;

      try {
        let assetUrl = new URL(src, url);
        if (replacementHost) {
          assetUrl = applyReplaceHost(assetUrl, replacementHost);
        }
        assets.add(assetUrl.href);
      } catch {}
    },
  });

  rewriter.on("link[href]", {
    element(element) {
      const href = element.getAttribute("href");
      if (!href) return;

      try {
        let assetUrl = new URL(src, url);
        if (replacementHost) {
          assetUrl = applyReplaceHost(assetUrl, replacementHost);
        }
        assets.add(assetUrl.href);
      } catch {}
    },
  });

  rewriter.on("script[src]", {
    element(element) {
      const src = element.getAttribute("src");
      if (!src) return;

      try {
        let assetUrl = new URL(src, url);
        if (replaceHost) {
          assetUrl = replaceHost(assetUrl, replaceHost);
        }
        assets.add(assetUrl.href);
      } catch {}
    },
  });

  const encoder = new TextEncoder();
  await rewriter.write(encoder.encode(html));
  await rewriter.end();
  rewriter.free();

  const urlPrefix = url.href.endsWith("/") ? url.href.slice(0, -1) : url.href;
  const hasChildResources = [...links, ...assets].some((resource) => {
    return resource.startsWith(urlPrefix + "/");
  });

  let filePath = url.pathname;
  if (filePath.endsWith("/") || filePath === "") {
    filePath = filePath + "index.html";
  } else if (hasChildResources) {
    filePath = filePath + "/index.html";
  } else if (!filePath.endsWith(".html") && !filePath.endsWith(".htm")) {
    filePath = filePath + ".html";
  }

  const outputPath = stripHost
    ? join(outputDir, filePath)
    : join(outputDir, url.hostname, filePath);

  let cached = false;

  try {
    await access(outputPath);

    if (overwrite === "ignore") {
      const fileStats = await stat(outputPath);
      logFileStats({
        url: url.href,
        path: outputPath,
        size: fileStats.size,
        links: links.size,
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

  for (const link of links) {
    const linkWithoutHash = link.split("#")[0];
    if (!queue.has(linkWithoutHash) && !processed.has(linkWithoutHash)) {
      queue.add(linkWithoutHash);
    }
  }

  for (const asset of assets) {
    try {
      await downloadAsset(new URL(asset), outputDir, overwrite, stripHost, replacementHost);
    } catch {}
  }

  const fileStats = await stat(outputPath);
  logFileStats({
    url: url.href,
    path: outputPath,
    size: fileStats.size,
    links: links.size,
    assets: assets.size,
    cached,
  });
}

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

    const outputDir = resolve(process.cwd(), output ?? ".");
    const parsedUrls = urlList.map((u) => ensureUrl(u));

    if (replacementHost) {
      for (let i = 0; i < parsedUrls.length; i++) {
        parsedUrls[i] = applyReplaceHost(parsedUrls[i], replacementHost);
      }
    }

    const linkPredicate =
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

if (import.meta.url === `file://${process.argv[1]}`) {
  await cli(process.argv.slice(2), command);
}
