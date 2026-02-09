#!/usr/bin/env node
import { cli, define } from 'gunshi';
import { HTMLRewriter } from 'html-rewriter-wasm';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

type OverwriteMode = 'ignore' | 'cache' | 'update';

type LinkPredicate = (url: URL, baseUrl: URL) => boolean;

function originPredicate(baseUrl: URL): LinkPredicate {
  return (url) => url.origin === baseUrl.origin;
}

function subtreePredicate(baseUrl: URL): LinkPredicate {
  return (url) => url.href.startsWith(baseUrl.href);
}

function getDefaultOutput(url: URL): string {
  const pathname = url.pathname;
  const cleanedPath = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const parts = cleanedPath.split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : url.hostname;
}

async function scrapePage(url: URL, outputDir: string, predicate: LinkPredicate, queue: Set<string>, processed: Set<string>, overwrite: OverwriteMode) {
  if (processed.has(url.href)) return;
  
  processed.add(url.href);
  
  let filePath = url.pathname;
  if (filePath.endsWith('/') || filePath === '') {
    filePath = filePath + 'index.html';
  } else if (!filePath.endsWith('.html') && !filePath.endsWith('.htm')) {
    filePath = filePath + '.html';
  }
  
  const outputPath = join(outputDir, url.hostname, filePath);
  
  let html: string;
  
  try {
    await access(outputPath);
    
    if (overwrite === 'ignore') {
      return;
    }
    
    if (overwrite === 'cache') {
      html = await readFile(outputPath, 'utf-8');
    } else {
      const response = await fetch(url.href);
      if (!response.ok) {
        return;
      }
      html = await response.text();
      await writeFile(outputPath, html);
    }
  } catch {
    const response = await fetch(url.href);
    if (!response.ok) {
      return;
    }
    html = await response.text();
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, html);
  }
  
  const links = new Set<string>();
  const assets = new Set<string>();
  
  const rewriter = new HTMLRewriter((_chunk) => {});
  
  rewriter.on('a[href]', {
    element(element) {
      const href = element.getAttribute('href');
      if (!href) return;
      
      try {
        const linkUrl = new URL(href, url);
        if (predicate(linkUrl, url) && !processed.has(linkUrl.href)) {
          links.add(linkUrl.href);
        }
      } catch {}
    }
  });
  
  rewriter.on('img[src]', {
    element(element) {
      const src = element.getAttribute('src');
      if (!src) return;
      
      try {
        const assetUrl = new URL(src, url);
        assets.add(assetUrl.href);
      } catch {}
    }
  });
  
  rewriter.on('link[href]', {
    element(element) {
      const href = element.getAttribute('href');
      if (!href) return;
      
      try {
        const assetUrl = new URL(href, url);
        assets.add(assetUrl.href);
      } catch {}
    }
  });
  
  rewriter.on('script[src]', {
    element(element) {
      const src = element.getAttribute('src');
      if (!src) return;
      
      try {
        const assetUrl = new URL(src, url);
        assets.add(assetUrl.href);
      } catch {}
    }
  });
  
  const encoder = new TextEncoder();
  await rewriter.write(encoder.encode(html));
  await rewriter.end();
  rewriter.free();
  
  for (const link of links) {
    if (!queue.has(link) && !processed.has(link)) {
      queue.add(link);
    }
  }
  
  for (const asset of assets) {
    try {
      const assetPath = new URL(asset);
      const assetOutputPath = join(outputDir, assetPath.hostname, assetPath.pathname);
      
      try {
        await access(assetOutputPath);
        
        if (overwrite === 'ignore') {
          continue;
        }
        
        if (overwrite === 'cache') {
          continue;
        }
      } catch {}
      
      const assetResponse = await fetch(asset);
      if (assetResponse.ok) {
        const assetData = await assetResponse.arrayBuffer();
        await mkdir(dirname(assetOutputPath), { recursive: true });
        await writeFile(assetOutputPath, Buffer.from(assetData));
      }
    } catch {}
  }
}

const command = define({
  args: {
    urls: { type: 'positional', description: 'URLs to scrape', multiple: true },
    url: { type: 'string', description: 'URL to start scraping' },
    output: { type: 'string', description: 'Output directory' },
    predicate: { type: 'string', description: 'Link predicate: origin or subtree', default: 'subtree' },
    overwrite: { type: 'string', description: 'Overwrite mode: ignore, cache, or update', default: 'cache' },
  },
  async run(ctx) {
    const { url, urls, output, predicate, overwrite } = ctx.values;
    const urlList = url ? [url] : (urls ?? []);
    
    if (urlList.length === 0) {
      console.error('No URLs provided. Use positional arguments or --url.');
      return;
    }
    
    const outputDir = output ?? getDefaultOutput(new URL(urlList[0]));
    const linkPredicate = predicate === 'origin' ? originPredicate(new URL(urlList[0])) : subtreePredicate(new URL(urlList[0]));
    
    const queue = new Set<string>(urlList);
    const processed = new Set<string>();
    
    while (queue.size > 0) {
      const nextUrl = Array.from(queue)[0];
      queue.delete(nextUrl);
      
      await scrapePage(new URL(nextUrl), outputDir, linkPredicate, queue, processed, overwrite as OverwriteMode);
    }
    
    console.log(`Scraping complete. ${processed.size} pages processed.`);
  },
});

if (import.meta.url === `file://${process.argv[1]}`) {
  await cli(process.argv.slice(2), command);
}
