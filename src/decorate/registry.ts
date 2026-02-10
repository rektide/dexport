import { HTMLRewriter } from "html-rewriter-wasm";
import { Decorator, DecoratorResult } from "./types.ts";

export const decorators = new Map<string, Decorator>();

export async function decorateHtml(html: string): Promise<DecoratorResult> {
  const result: DecoratorResult = {};

  for (const decorator of decorators.values()) {
    const rewriter = new HTMLRewriter(() => {});
    const decoratorResult = decorator.decorate(rewriter);

    const encoder = new TextEncoder();
    await rewriter.write(encoder.encode(html));
    await rewriter.end();
    rewriter.free();

    Object.assign(result, decoratorResult);
  }

  return result;
}
