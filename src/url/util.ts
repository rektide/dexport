function ensureUrl(urlString: string): URL {
  if (!urlString.includes("://")) {
    urlString = "https://" + urlString;
  }
  return new URL(urlString);
}

function applyReplaceHost(url: URL, newHost: string): URL {
  const newUrl = new URL(url.href);
  newUrl.hostname = newHost;
  return newUrl;
}

function getDefaultOutput(url: URL): string {
  const pathname = url.pathname;
  const cleanedPath = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const parts = cleanedPath.split("/").filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : url.hostname;
}

export { ensureUrl, applyReplaceHost, getDefaultOutput };
