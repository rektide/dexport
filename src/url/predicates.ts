import type { LinkPredicate } from "../types.ts";

function originPredicate(baseUrl: URL): LinkPredicate {
  return (url) => url.origin === baseUrl.origin;
}

function subtreePredicate(baseUrl: URL): LinkPredicate {
  return (url) => url.href.startsWith(baseUrl.href);
}

export { originPredicate, subtreePredicate };
