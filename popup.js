import {
  DEFAULT_SETTINGS,
  ENGINE_DEFINITIONS,
  LANGUAGES,
  getLanguageMeta,
  isEngineConfigured
} from './translate-engines.js';

const SPEECH_LANGS = Object.freeze({
  zh: 'zh-CN',
  en: 'en-US',
  ja: 'ja-JP',
  ko: 'ko-KR',
  fr: 'fr-FR',
  de: 'de-DE',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-PT',
  ru: 'ru-RU',
  ar: 'ar-SA',
  hi: 'hi-IN',
  th: 'th-TH',
  vi: 'vi-VN',
  id: 'id-ID',
  tr: 'tr-TR'
});

const FALLBACK_MESSAGES = Object.freeze({
  engine_google: '谷歌',
  engine_microsoft: '微软',
  engine_custom: '自定义 AI',
  inputPlaceholder: '输入文本...',
  translateButton: '翻译',
  translating: '翻译中...',
  translationDone: '已翻译',
  emptyInput: '请输入要翻译的文本。',
  copyDone: '已复制',
  copyFailed: '复制失败',
  speakUnsupported: '当前浏览器不支持朗读。',
  speaking: '朗读中',
  unconfiguredKey: '未配置密钥',
  resultPlaceholder: '翻译结果',
  detectedLanguage: '已检测：$1',
  settings: '设置',
  swapLanguages: '交换语言',
  copy: '复制',
  speak: '朗读'
});

const elements = {
  engineTabs: Array.from(document.querySelectorAll('.engine-tab')),
  sourceLang: document.querySelector('#source-lang'),
  targetLang: document.querySelector('#target-lang'),
  swapLanguages: document.querySelector('#swap-languages'),
  inputText: document.querySelector('#input-text'),
  translateButton: document.querySelector('#translate-button'),
  resultText: document.querySelector('#result-text'),
  copyResult: document.querySelector('#copy-result'),
  speakResult: document.querySelector('#speak-result'),
  openOptions: document.querySelector('#open-options'),
  statusText: document.querySelector('#status-text')
};

let settings = { ...DEFAULT_SETTINGS };
let currentEngine = DEFAULT_SETTINGS.engine;
let translateTimer = 0;
let latestRequestId = 0;
let statusTimer = 0;

document.addEventListener('DOMContentLoaded', async () => {
  applyStaticI18n();
  populateLanguageSelects();
  await loadSettings();
  bindEvents();
});

const t = (key, substitutions) =>
  chrome.i18n.getMessage(key, substitutions) || FALLBACK_MESSAGES[key] || key;

const applyStaticI18n = () => {
  document.title = t('extensionName');
  elements.inputText.placeholder = t('inputPlaceholder');
  elements.translateButton.textContent = t('translateButton');
  elements.resultText.textContent = t('resultPlaceholder');
  elements.swapLanguages.title = t('swapLanguages');
  elements.swapLanguages.setAttribute('aria-label', t('swapLanguages'));
  elements.copyResult.title = t('copy');
  elements.copyResult.setAttribute('aria-label', t('copy'));
  elements.speakResult.title = t('speak');
  elements.speakResult.setAttribute('aria-label', t('speak'));
  elements.openOptions.title = t('settings');

  elements.engineTabs.forEach((tab) => {
    const engine = ENGINE_DEFINITIONS.find(({ id }) => id === tab.dataset.engine);
    tab.textContent = t(engine?.labelKey || '');
  });
};

const populateLanguageSelects = () => {
  const sourceFragment = document.createDocumentFragment();
  const targetFragment = document.createDocumentFragment();

  LANGUAGES.forEach((language) => {
    sourceFragment.append(createLanguageOption(language));

    if (language.code !== 'auto') {
      targetFragment.append(createLanguageOption(language));
    }
  });

  elements.sourceLang.append(sourceFragment);
  elements.targetLang.append(targetFragment);
};

const createLanguageOption = (language) => {
  const option = document.createElement('option');
  option.value = language.code;
  option.textContent = getLanguageLabel(language.code);
  return option;
};

const getLanguageLabel = (code) => {
  const language = getLanguageMeta(code);
  return language ? t(language.labelKey) || language.nameZh : code;
};

const loadSettings = async () => {
  settings = await storageGet(DEFAULT_SETTINGS);
  currentEngine = isEngineConfigured(settings.engine, settings)
    ? settings.engine
    : DEFAULT_SETTINGS.engine;
  elements.sourceLang.value = settings.sourceLang || DEFAULT_SETTINGS.sourceLang;
  elements.targetLang.value = settings.targetLang || DEFAULT_SETTINGS.targetLang;
  updateEngineTabs();
};

const bindEvents = () => {
  elements.engineTabs.forEach((tab) => {
    tab.addEventListener('click', () => selectEngine(tab.dataset.engine));
  });

  elements.sourceLang.addEventListener('change', persistPopupPreferences);
  elements.targetLang.addEventListener('change', persistPopupPreferences);
  elements.swapLanguages.addEventListener('click', swapLanguages);
  elements.translateButton.addEventListener('click', () => requestTranslate());
  elements.copyResult.addEventListener('click', copyResultText);
  elements.speakResult.addEventListener('click', speakResultText);
  elements.openOptions.addEventListener('click', () => chrome.runtime.openOptionsPage());

  elements.inputText.addEventListener('input', () => {
    resizeTextarea();

    if (settings.autoTranslate) {
      window.clearTimeout(translateTimer);
      translateTimer = window.setTimeout(() => requestTranslate({ silentEmpty: true }), 500);
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') {
      return;
    }

    Object.entries(changes).forEach(([key, change]) => {
      settings[key] = change.newValue;
    });
    updateEngineTabs();
  });
};

const selectEngine = async (engine) => {
  if (!isEngineConfigured(engine, settings)) {
    setStatus(t('unconfiguredKey'), 'error');
    return;
  }

  currentEngine = engine;
  updateEngineTabs();
  await storageSet({ engine });
};

const updateEngineTabs = () => {
  if (!isEngineConfigured(currentEngine, settings)) {
    currentEngine = DEFAULT_SETTINGS.engine;
  }

  elements.engineTabs.forEach((tab) => {
    const engine = tab.dataset.engine;
    const isActive = engine === currentEngine;
    const isAvailable = isEngineConfigured(engine, settings);
    const label = t(ENGINE_DEFINITIONS.find(({ id }) => id === engine)?.labelKey || '');

    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.setAttribute('aria-disabled', String(!isAvailable));
    tab.title = isAvailable ? label : t('unconfiguredKey');
  });
};

const swapLanguages = async () => {
  const sourceLang = elements.sourceLang.value;
  const targetLang = elements.targetLang.value;

  if (sourceLang === 'auto') {
    elements.sourceLang.value = targetLang;
    elements.targetLang.value = targetLang === 'en' ? 'zh' : 'en';
  } else {
    elements.sourceLang.value = targetLang;
    elements.targetLang.value = sourceLang;
  }

  await persistPopupPreferences();
};

const persistPopupPreferences = async () => {
  await storageSet({
    engine: currentEngine,
    sourceLang: elements.sourceLang.value,
    targetLang: elements.targetLang.value
  });
};

const requestTranslate = async ({ silentEmpty = false } = {}) => {
  const text = elements.inputText.value.trim();

  if (!text) {
    if (!silentEmpty) {
      setStatus(t('emptyInput'), 'error');
    }
    return;
  }

  const requestId = ++latestRequestId;
  setLoading(true);
  setStatus(t('translating'));

  try {
    await persistPopupPreferences();
    const response = await runtimeSendMessage({
      type: 'TRANSLATE_TEXT',
      payload: {
        engine: currentEngine,
        text,
        sourceLang: elements.sourceLang.value,
        targetLang: elements.targetLang.value
      }
    });

    if (requestId !== latestRequestId) {
      return;
    }

    if (!response?.ok) {
      throw new Error(response?.error || '翻译失败，请稍后重试。');
    }

    setResult(response.data.translatedText);

    if (elements.sourceLang.value === 'auto' && response.data.detectedSourceLang) {
      setStatus(t('detectedLanguage', getLanguageLabel(response.data.detectedSourceLang)), 'success');
    } else {
      setStatus(t('translationDone'), 'success');
    }
  } catch (error) {
    if (requestId === latestRequestId) {
      setStatus(error.message || '翻译失败，请稍后重试。', 'error', false);
    }
  } finally {
    if (requestId === latestRequestId) {
      setLoading(false);
    }
  }
};

const setResult = (text) => {
  elements.resultText.textContent = text || t('resultPlaceholder');
  elements.resultText.classList.toggle('placeholder', !text);
};

const copyResultText = async () => {
  const text = elements.resultText.classList.contains('placeholder')
    ? ''
    : elements.resultText.textContent.trim();

  if (!text) {
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      legacyCopy(text);
    }
    setStatus(t('copyDone'), 'success');
  } catch (error) {
    setStatus(t('copyFailed'), 'error');
  }
};

const speakResultText = () => {
  const text = elements.resultText.classList.contains('placeholder')
    ? ''
    : elements.resultText.textContent.trim();

  if (!text) {
    return;
  }

  if (!window.speechSynthesis) {
    setStatus(t('speakUnsupported'), 'error');
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LANGS[elements.targetLang.value] || elements.targetLang.value;
  window.speechSynthesis.speak(utterance);
  setStatus(t('speaking'), 'success');
};

const resizeTextarea = () => {
  elements.inputText.style.height = 'auto';
  const nextHeight = Math.max(80, Math.min(elements.inputText.scrollHeight, 132));
  elements.inputText.style.height = `${nextHeight}px`;
};

const setLoading = (isLoading) => {
  elements.translateButton.disabled = isLoading;
  elements.translateButton.textContent = isLoading ? t('translating') : t('translateButton');
};

const setStatus = (message, type = '', autoHide = true) => {
  window.clearTimeout(statusTimer);
  elements.statusText.textContent = message || '';
  elements.statusText.className = `status ${type}`.trim();

  if (message && autoHide) {
    statusTimer = window.setTimeout(() => {
      elements.statusText.textContent = '';
      elements.statusText.className = 'status';
    }, 2500);
  }
};

const runtimeSendMessage = (message) =>
  new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve(response);
    });
  });

const storageGet = (defaults) =>
  new Promise((resolve, reject) => {
    chrome.storage.sync.get(defaults, (items) => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve({
        ...defaults,
        ...items
      });
    });
  });

const storageSet = (values) =>
  new Promise((resolve, reject) => {
    chrome.storage.sync.set(values, () => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });

const legacyCopy = (text) => {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  document.execCommand('copy');
  textarea.remove();
};
