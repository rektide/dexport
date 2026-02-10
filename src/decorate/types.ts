import { HTMLRewriter } from "html-rewriter-wasm";

export interface DecoratorResult {
  [key: string]: unknown;
}

export interface Decorator {
  name: string;
  decorate(rewriter: HTMLRewriter): DecoratorResult;
}
