export type OverwriteMode = "ignore" | "cache" | "update";

export type LinkPredicate = (url: URL, baseUrl: URL) => boolean;

export interface PageStats {
  url: string;
  path: string;
  size: number;
  links: number;
  assets: number;
  cached: boolean;
}
