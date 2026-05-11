import { DEFAULT_SETTINGS, translateText } from './translate-engines.js';

const MESSAGE_TYPES = Object.freeze({
  translate: 'TRANSLATE_TEXT'
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== MESSAGE_TYPES.translate) {
    return undefined;
  }

  handleTranslate(message.payload)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) =>
      sendResponse({
        ok: false,
        error: error.message || '翻译失败，请稍后重试。'
      })
    );

  return true;
});

const handleTranslate = async (payload) => {
  const settings = await getSettings();
  return translateText(payload, settings);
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
