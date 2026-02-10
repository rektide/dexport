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
