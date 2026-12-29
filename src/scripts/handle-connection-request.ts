import { MessageType } from '@/constants/message-types';
import { postWindowMessage } from '@/content/window-messages';
import { isConnectionRequestApiUrl, isLinkedInProfileUrl } from '@/helpers/url-helpers';

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Reads any kind of body: text, Blob, buffer. */
const readText = (body: unknown) => new Response(body as BodyInit | null).text();

async function reportRequest(url: string, payloadText: Promise<string>, response: unknown) {
  const payload = parseJson(await payloadText);
  if (!payload) return;

  postWindowMessage({
    type: MessageType.CONNECTION_REQUEST_SENT,
    url,
    data: { payload, response },
  });
}

const logError = (error: unknown) => {
  console.error('[LI] Failed to capture a connection request', error);
};

/** Only requests sent from a regular profile page are supported so far. */
const isSupportedRequest = (url: string) =>
  isConnectionRequestApiUrl(url) && isLinkedInProfileUrl(window.location.href);

function patchXhr() {
  const urls = new WeakMap<XMLHttpRequest, string>();
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: any[]) {
    urls.set(this, String(args[1]));
    return originalOpen.apply(this, args as Parameters<typeof originalOpen>);
  } as typeof originalOpen;

  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body) {
    const url = urls.get(this) ?? '';

    if (isSupportedRequest(url)) {
      const payloadText = readText(body);

      this.addEventListener('load', () => {
        if (this.status < 200 || this.status >= 300) return;

        const response =
          this.responseType === 'json'
            ? Promise.resolve(this.response)
            : readText(this.response).then(parseJson);

        response.then((data) => reportRequest(url, payloadText, data)).catch(logError);
      });
    }

    return originalSend.call(this, body);
  };
}

function patchFetch() {
  const originalFetch = window.fetch;

  window.fetch = function (input, init) {
    const url = input instanceof Request ? input.url : String(input);
    if (!isSupportedRequest(url)) return originalFetch.call(window, input, init);

    // Read before sending, which uses up the body of a Request.
    const payloadText =
      input instanceof Request && !init?.body ? input.clone().text() : readText(init?.body);

    const result = originalFetch.call(window, input, init);

    result
      .then(async (response) => {
        if (!response.ok) return;

        const data = parseJson(await response.clone().text());
        await reportRequest(url, payloadText, data);
      })
      .catch(logError);

    return result;
  };
}

export function handleConnectionRequest() {
  patchXhr();
  patchFetch();
}
