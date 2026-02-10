import { HTMLRewriter } from "html-rewriter-wasm";
import { Decorator, DecoratorResult } from "./types.ts";

const decorators = new Map<string, Decorator>();

export function registerDecorator(decorator: Decorator): void {
  decorators.set(decorator.name, decorator);
}

export function getDecorator(name: string): Decorator | undefined {
  return decorators.get(name);
}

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
