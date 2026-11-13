import { DEFAULT_SETTINGS, translateText } from './translate-engines.js';

const MESSAGE_TYPES = Object.freeze({
  translate: 'TRANSLATE_TEXT',
  expandUrl: 'EXPAND_SHORT_URL'
});
const MAX_EXPAND_URL_LENGTH = 4096;
const SHORTENER_HOSTS = Object.freeze(new Set([
  'bit.ly',
  'buff.ly',
  'cutt.ly',
  'goo.gl',
  'is.gd',
  'lnkd.in',
  'ow.ly',
  'rb.gy',
  'rebrand.ly',
  'shorturl.at',
  't.co',
  'tiny.cc',
  'tinyurl.com',
  'trib.al',
  'urlgeni.us',
  'v.gd',
  'x.co',
  'youtu.be'
]));

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handlers = {
    [MESSAGE_TYPES.translate]: () => handleTranslate(message.payload),
    [MESSAGE_TYPES.expandUrl]: () => handleExpandUrl(message.payload)
  };
  const handler = handlers[message?.type];

  if (!handler) {
    return undefined;
  }

  handler()
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) =>
      sendResponse({
        ok: false,
        error: error.message || 'errorOperationFailed'
      })
    );

  return true;
});

const handleTranslate = async (payload) => {
  const settings = await getSettings();
  return translateText(payload, settings);
};

const handleExpandUrl = async (payload) => {
  let url = parseHttpUrl(payload?.url);
  assertShortenerHost(url);
  const originalUrl = url.href;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    for (let redirectCount = 0; redirectCount < 8; redirectCount += 1) {
      rejectPrivateUrl(url);
      const response = await fetch(url.href, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer'
      });

      if (!isRedirectStatus(response.status)) {
        return {
          originalUrl,
          finalUrl: url.href,
          status: response.status
        };
      }

      const location = response.headers.get('location');

      if (!location) {
        throw new Error('errorShortUrlLocationMissing');
      }

      const nextUrl = parseHttpUrl(location, url);

      if (!isShortenerHost(nextUrl)) {
        return {
          originalUrl,
          finalUrl: nextUrl.href,
          status: response.status
        };
      }

      url = nextUrl;
    }

    throw new Error('errorShortUrlTooManyRedirects');
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('errorShortUrlTimeout');
    }

    throw error.message ? error : new Error('errorShortUrlExpandFailed');
  } finally {
    clearTimeout(timeoutId);
  }
};

const parseHttpUrl = (value, baseUrl) => {
  try {
    const rawValue = String(value || '');

    if (rawValue.length > MAX_EXPAND_URL_LENGTH) {
      throw new Error('url too long');
    }

    const url = new URL(rawValue, baseUrl);

    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('invalid protocol');
    }

    return url;
  } catch (error) {
    throw new Error('errorInvalidHttpUrl');
  }
};

const isRedirectStatus = (status) => [301, 302, 303, 307, 308].includes(status);

const assertShortenerHost = (url) => {
  if (!isShortenerHost(url)) {
    throw new Error('errorShortenerOnly');
  }
};

const isShortenerHost = (url) => SHORTENER_HOSTS.has(normalizeHostname(url.hostname));

const rejectPrivateUrl = (url) => {
  const hostname = normalizeHostname(url.hostname);
  const ipv4 = parseIpv4(hostname);

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    isBlockedIpv4(ipv4) ||
    isBlockedIpv6(hostname)
  ) {
    throw new Error('errorPrivateUrlUnsupported');
  }
};

const normalizeHostname = (hostname) => hostname.toLowerCase().replace(/^\[|\]$/g, '');

const parseIpv4 = (hostname) => {
  const parts = hostname.split('.');

  if (parts.length !== 4) {
    return null;
  }

  const octets = parts.map((part) => Number(part));

  if (octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }

  return octets;
};

const isBlockedIpv4 = (octets) => {
  if (!octets) {
    return false;
  }

  const [first, second] = octets;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 198 && (second === 18 || second === 19)) ||
    first >= 224
  );
};

const isBlockedIpv6 = (hostname) => {
  if (!hostname.includes(':')) {
    return false;
  }

  if (hostname.startsWith('::ffff:')) {
    return isBlockedIpv4(parseIpv4(hostname.slice(7)));
  }

  return (
    hostname === '::' ||
    hostname === '::1' ||
    hostname.startsWith('fc') ||
    hostname.startsWith('fd') ||
    hostname.startsWith('fe80:') ||
    hostname.startsWith('ff')
  );
};

const getSettings = () =>
  new Promise((resolve, reject) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve({
        ...DEFAULT_SETTINGS,
        ...items
      });
    });
  });
