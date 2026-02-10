import { HTMLRewriter } from "html-rewriter-wasm";
import { Decorator, DecoratorResult } from "../decorate/types.ts";
import { decorators } from "../decorate/registry.ts";

export const lastIndexedDecorator: Decorator = {
  name: "last-indexed",
  decorate(rewriter: HTMLRewriter): DecoratorResult {
    let lastIndexed: string | undefined;

    rewriter.on('script[type="application/ld+json"]', {
      text(text) {
        const content = text.text;
        if (!content) return;

        try {
          const data = JSON.parse(content);
          const dateModified = data.dateModified;

          if (typeof dateModified === "string" && !lastIndexed) {
            lastIndexed = dateModified;
          }
        } catch {}
      },
    });

    return {
      "last-indexed": lastIndexed,
    };
  },
};

decorators.set(lastIndexedDecorator.name, lastIndexedDecorator);
