import { access, mkdir, stat, writeFile } from "node:fs/promises";
import { logFileStats } from "../stats.ts";
import type { OverwriteMode } from "../types.ts";
import { applyReplaceHost } from "../url/util.ts";
import { getAssetOutputPath } from "../url/paths.ts";

async function downloadAsset(
  url: URL,
  outputDir: string,
  overwrite: OverwriteMode,
  stripHost: boolean,
  replacementHost?: string,
): Promise<boolean> {
  const assetOutputPath = getAssetOutputPath(url, outputDir, stripHost);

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
  const { dirname } = await import("node:path");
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

export { downloadAsset };
