import { join } from "node:path";

function getAssetOutputPath(url: URL, outputDir: string, stripHost: boolean): string {
  return stripHost ? join(outputDir, url.pathname) : join(outputDir, url.hostname, url.pathname);
}

function getPageOutputPath(
  url: URL,
  outputDir: string,
  stripHost: boolean,
  hasChildResources: boolean,
): string {
  let filePath = url.pathname;
  if (filePath.endsWith("/") || filePath === "") {
    filePath = filePath + "index.html";
  } else if (hasChildResources) {
    filePath = filePath + "/index.html";
  } else if (!filePath.endsWith(".html") && !filePath.endsWith(".htm")) {
    filePath = filePath + ".html";
  }

  return stripHost ? join(outputDir, filePath) : join(outputDir, url.hostname, filePath);
}

export { getAssetOutputPath, getPageOutputPath };
