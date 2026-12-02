export type RequestHeaders = Record<string, string>;
export type RequestHeadersResolver = () => RequestHeaders | undefined;

let defaultHeadersResolver: RequestHeadersResolver = () => undefined;

export function setDefaultHeadersResolver(resolver: RequestHeadersResolver): void {
  defaultHeadersResolver = resolver;
}

export function getDefaultHeaders(): RequestHeaders | undefined {
  return defaultHeadersResolver();
}
