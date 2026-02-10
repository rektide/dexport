import { HTMLRewriter } from "html-rewriter-wasm";
import { applyReplaceHost } from "../url/util.ts";

interface ExtractedResources {
  links: Set<string>;
  assets: Set<string>;
}

function extractResources(html: string, url: URL, replacementHost?: string): ExtractedResources {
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
        links.add(linkUrl.href);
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

  const encoder = new TextEncoder();
  rewriter.write(encoder.encode(html));
  rewriter.end();
  rewriter.free();

  return { links, assets };
}

export { extractResources };
