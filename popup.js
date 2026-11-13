import {
  DEFAULT_SETTINGS,
  ENGINE_DEFINITIONS,
  LANGUAGES,
  MAX_TRANSLATION_LENGTH,
  getLanguageMeta,
  isEngineConfigured
} from './translate-engines.js';
import {
  addTimeAmount,
  createTextDiff,
  decodeBase64Text,
  decodeUrlText,
  diffDateTimes,
  encodeBase64Text,
  encodeUrlText,
  getCurrentTimeInfo,
  localTimeToTimestamp,
  timestampToLocalTime
} from './tool-utils.js';

const NOTES_STORAGE_DEFAULTS = Object.freeze({ notes: '' });
const MAX_NOTES_LENGTH = 4000;
const TOOL_OUTPUT_PLACEHOLDER = 'toolResultPlaceholder';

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
  translationTooLong: '翻译文本最多 $1 个字符。',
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
  speak: '朗读',
  translateTab: '翻译',
  notesTab: '记录',
  notesPlaceholder: '记录临时内容...',
  clearNotes: '清空记录',
  notesSaved: '记录已保存',
  notesCleared: '记录已清空',
  notesTooLong: '记录最多 4000 个字符。',
  notesSaveFailed: '记录保存失败。',
  toolsLabel: '工具',
  notesLabel: '记录内容',
  toolsTab: '工具',
  toolSelectLabel: '选择工具',
  tool_time: '时间与计划',
  tool_diff: '文本对比',
  tool_url: 'URL 编码',
  tool_base64: 'Base64',
  tool_expand: '短链接展开',
  currentTime: '当前时间',
  timestampPlaceholder: '时间戳（秒或毫秒）',
  timestampConvert: '转本地时间',
  datetimeConvert: '转时间戳',
  dateDiff: '计算间隔',
  planAmountPlaceholder: '数量',
  unit_minutes: '分钟',
  unit_hours: '小时',
  unit_days: '天',
  unit_weeks: '周',
  planAdd: '计算结束时间',
  diffModeLabel: '对比粒度',
  diffWord: '单词',
  diffChar: '字符',
  diffOldPlaceholder: '原文本',
  diffNewPlaceholder: '新文本',
  diffRun: '对比',
  urlPlaceholder: '输入 URL 或文本',
  encode: '编码',
  decode: '解码',
  base64Placeholder: '输入文本或 Base64',
  shortUrlPlaceholder: 'https://短链接',
  expandUrl: '展开链接',
  toolResultPlaceholder: '工具结果',
  copiedToolResult: '工具结果已复制',
  emptyToolInput: '请输入内容。',
  expandDone: '链接已展开',
  outputLocalTime: '本地时间',
  outputIso: 'ISO',
  outputSeconds: '秒',
  outputMilliseconds: '毫秒',
  outputAsSeconds: '按秒',
  outputAsMilliseconds: '按毫秒',
  outputDays: '天',
  outputHours: '小时',
  outputMinutes: '分钟',
  outputOriginalUrl: '原链接',
  outputFinalUrl: '最终链接',
  outputStatusCode: '状态码',
  genericToolFailed: '工具执行失败。',
  errorUrlDecodeFailed: 'URL 解码失败，请检查百分号编码是否完整。',
  errorBase64DecodeFailed: 'Base64 解码失败，请检查输入内容。',
  errorInvalidTimestamp: '请输入有效时间戳。',
  errorInvalidDateTime: '请选择有效日期时间。',
  errorInvalidDateRange: '请选择有效开始和结束时间。',
  errorInvalidPlanInput: '请输入有效开始时间和数量。',
  errorInvalidPlanUnit: '请选择有效时间单位。',
  errorDiffTooLong: '文本过长，请减少内容后再对比。',
  errorToolInputTooLong: '输入最多 12000 个字符。',
  errorShortUrlExpandFailed: '短链接展开失败，请检查链接是否可访问。',
  errorShortUrlTimeout: '短链接展开超时，请稍后重试。',
  errorShortUrlLocationMissing: '无法读取短链接跳转地址。',
  errorShortUrlTooManyRedirects: '短链接跳转次数过多。',
  errorInvalidHttpUrl: '请输入有效的 http 或 https 链接。',
  errorShortenerOnly: '仅支持常见短链接域名。',
  errorPrivateUrlUnsupported: '不支持展开本地或内网链接。'
});

const elements = {
  mainTabList: document.querySelector('.main-tabs'),
  mainTabs: Array.from(document.querySelectorAll('.main-tab')),
  panels: Array.from(document.querySelectorAll('.panel')),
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
  notesText: document.querySelector('#notes-text'),
  clearNotes: document.querySelector('#clear-notes'),
  toolSelect: document.querySelector('#tool-select'),
  toolSections: Array.from(document.querySelectorAll('.tool-section')),
  toolOutput: document.querySelector('#tool-output'),
  currentTime: document.querySelector('#current-time'),
  timestampInput: document.querySelector('#timestamp-input'),
  timestampConvert: document.querySelector('#timestamp-convert'),
  datetimeInput: document.querySelector('#datetime-input'),
  datetimeConvert: document.querySelector('#datetime-convert'),
  dateStart: document.querySelector('#date-start'),
  dateEnd: document.querySelector('#date-end'),
  dateDiff: document.querySelector('#date-diff'),
  planStart: document.querySelector('#plan-start'),
  planAmount: document.querySelector('#plan-amount'),
  planUnit: document.querySelector('#plan-unit'),
  planAdd: document.querySelector('#plan-add'),
  diffMode: document.querySelector('#diff-mode'),
  diffOld: document.querySelector('#diff-old'),
  diffNew: document.querySelector('#diff-new'),
  diffRun: document.querySelector('#diff-run'),
  urlText: document.querySelector('#url-text'),
  urlEncode: document.querySelector('#url-encode'),
  urlDecode: document.querySelector('#url-decode'),
  base64Text: document.querySelector('#base64-text'),
  base64Encode: document.querySelector('#base64-encode'),
  base64Decode: document.querySelector('#base64-decode'),
  shortUrl: document.querySelector('#short-url'),
  expandUrl: document.querySelector('#expand-url'),
  statusText: document.querySelector('#status-text')
};

let settings = { ...DEFAULT_SETTINGS };
let currentEngine = DEFAULT_SETTINGS.engine;
let translateTimer = 0;
let notesTimer = 0;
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
  elements.mainTabList.setAttribute('aria-label', t('toolsLabel'));
  elements.notesText.setAttribute('aria-label', t('notesLabel'));
  elements.mainTabs.forEach((tab) => {
    const tabMessageKeys = {
      translate: 'translateTab',
      notes: 'notesTab',
      tools: 'toolsTab'
    };
    tab.textContent = t(tabMessageKeys[tab.dataset.panel]);
  });
  elements.inputText.placeholder = t('inputPlaceholder');
  elements.notesText.placeholder = t('notesPlaceholder');
  elements.translateButton.textContent = t('translateButton');
  elements.resultText.textContent = t('resultPlaceholder');
  elements.swapLanguages.title = t('swapLanguages');
  elements.swapLanguages.setAttribute('aria-label', t('swapLanguages'));
  elements.copyResult.title = t('copy');
  elements.copyResult.setAttribute('aria-label', t('copy'));
  elements.speakResult.title = t('speak');
  elements.speakResult.setAttribute('aria-label', t('speak'));
  elements.openOptions.title = t('settings');
  elements.clearNotes.textContent = t('clearNotes');
  applyToolsI18n();

  elements.engineTabs.forEach((tab) => {
    const engine = ENGINE_DEFINITIONS.find(({ id }) => id === tab.dataset.engine);
    tab.textContent = t(engine?.labelKey || '');
  });
};

const applyToolsI18n = () => {
  elements.toolSelect.setAttribute('aria-label', t('toolSelectLabel'));
  setSelectOptionText(elements.toolSelect, {
    time: 'tool_time',
    diff: 'tool_diff',
    url: 'tool_url',
    base64: 'tool_base64',
    expand: 'tool_expand'
  });
  setSelectOptionText(elements.planUnit, {
    minutes: 'unit_minutes',
    hours: 'unit_hours',
    days: 'unit_days',
    weeks: 'unit_weeks'
  });
  setSelectOptionText(elements.diffMode, {
    word: 'diffWord',
    char: 'diffChar'
  });
  elements.currentTime.textContent = t('currentTime');
  elements.timestampInput.placeholder = t('timestampPlaceholder');
  elements.timestampConvert.textContent = t('timestampConvert');
  elements.datetimeConvert.textContent = t('datetimeConvert');
  elements.dateDiff.textContent = t('dateDiff');
  elements.planAmount.placeholder = t('planAmountPlaceholder');
  elements.planAdd.textContent = t('planAdd');
  elements.diffMode.setAttribute('aria-label', t('diffModeLabel'));
  elements.diffOld.placeholder = t('diffOldPlaceholder');
  elements.diffNew.placeholder = t('diffNewPlaceholder');
  elements.diffRun.textContent = t('diffRun');
  elements.urlText.placeholder = t('urlPlaceholder');
  elements.urlEncode.textContent = t('encode');
  elements.urlDecode.textContent = t('decode');
  elements.base64Text.placeholder = t('base64Placeholder');
  elements.base64Encode.textContent = t('encode');
  elements.base64Decode.textContent = t('decode');
  elements.shortUrl.placeholder = t('shortUrlPlaceholder');
  elements.expandUrl.textContent = t('expandUrl');
  setToolOutput(t(TOOL_OUTPUT_PLACEHOLDER), { placeholder: true });
};

const setSelectOptionText = (select, options) => {
  Object.entries(options).forEach(([value, key]) => {
    const option = select.querySelector(`option[value="${value}"]`);

    if (option) {
      option.textContent = t(key);
    }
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
  const notesState = await localStorageGet(NOTES_STORAGE_DEFAULTS);
  elements.sourceLang.value = settings.sourceLang || DEFAULT_SETTINGS.sourceLang;
  elements.targetLang.value = settings.targetLang || DEFAULT_SETTINGS.targetLang;
  elements.notesText.value = notesState.notes || '';
  updateEngineTabs();
};

const bindEvents = () => {
  elements.mainTabs.forEach((tab) => {
    tab.addEventListener('click', () => selectPanel(tab.dataset.panel));
    tab.addEventListener('keydown', handleMainTabKeydown);
  });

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
  elements.notesText.addEventListener('input', scheduleNotesSave);
  elements.notesText.addEventListener('blur', flushNotesSave);
  elements.clearNotes.addEventListener('click', () => {
    clearNotes().catch(() => setStatus(t('notesSaveFailed'), 'error', false));
  });
  bindToolEvents();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushNotesSave();
    }
  });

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

const bindToolEvents = () => {
  elements.toolSelect.addEventListener('change', () => selectTool(elements.toolSelect.value));
  elements.currentTime.addEventListener('click', showCurrentTime);
  elements.timestampConvert.addEventListener('click', convertTimestamp);
  elements.datetimeConvert.addEventListener('click', convertDatetime);
  elements.dateDiff.addEventListener('click', calculateDateDiff);
  elements.planAdd.addEventListener('click', calculatePlanEnd);
  elements.diffRun.addEventListener('click', renderDiff);
  elements.urlEncode.addEventListener('click', () => transformToolText(elements.urlText, encodeUrlText));
  elements.urlDecode.addEventListener('click', () => transformToolText(elements.urlText, decodeUrlText));
  elements.base64Encode.addEventListener('click', () => transformToolText(elements.base64Text, encodeBase64Text));
  elements.base64Decode.addEventListener('click', () => transformToolText(elements.base64Text, decodeBase64Text));
  elements.expandUrl.addEventListener('click', () => expandShortUrl());
};

const selectTool = (tool) => {
  elements.toolSections.forEach((section) => {
    const isActive = section.dataset.toolPanel === tool;
    section.classList.toggle('active', isActive);
    section.hidden = !isActive;
  });
  setToolOutput(t(TOOL_OUTPUT_PLACEHOLDER), { placeholder: true });
};

const selectPanel = (panelName, shouldFocus = false) => {
  elements.mainTabs.forEach((tab) => {
    const isActive = tab.dataset.panel === panelName;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.tabIndex = isActive ? 0 : -1;

    if (isActive && shouldFocus) {
      tab.focus();
    }
  });

  elements.panels.forEach((panel) => {
    const isActive = panel.id === `${panelName}-panel`;
    panel.classList.toggle('active', isActive);
    panel.hidden = !isActive;
  });
};

const handleMainTabKeydown = (event) => {
  const currentIndex = elements.mainTabs.indexOf(event.currentTarget);
  const lastIndex = elements.mainTabs.length - 1;
  let nextIndex = currentIndex;

  if (event.key === 'ArrowRight') {
    nextIndex = currentIndex === lastIndex ? 0 : currentIndex + 1;
  } else if (event.key === 'ArrowLeft') {
    nextIndex = currentIndex === 0 ? lastIndex : currentIndex - 1;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = lastIndex;
  } else {
    return;
  }

  event.preventDefault();
  selectPanel(elements.mainTabs[nextIndex].dataset.panel, true);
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

const scheduleNotesSave = () => {
  if (elements.notesText.value.length > MAX_NOTES_LENGTH) {
    elements.notesText.value = elements.notesText.value.slice(0, MAX_NOTES_LENGTH);
    setStatus(t('notesTooLong'), 'error', false);
  }

  window.clearTimeout(notesTimer);
  notesTimer = window.setTimeout(() => {
    saveNotes().catch(() => setStatus(t('notesSaveFailed'), 'error', false));
  }, 400);
};

const flushNotesSave = () => {
  window.clearTimeout(notesTimer);
  saveNotes().catch(() => setStatus(t('notesSaveFailed'), 'error', false));
};

const saveNotes = async () => {
  await localStorageSet({ notes: elements.notesText.value });
  setStatus(t('notesSaved'), 'success');
};

const clearNotes = async () => {
  window.clearTimeout(notesTimer);
  elements.notesText.value = '';
  await localStorageSet({ notes: '' });
  setStatus(t('notesCleared'), 'success');
};

const requestTranslate = async ({ silentEmpty = false } = {}) => {
  const text = elements.inputText.value.trim();

  if (!text) {
    if (!silentEmpty) {
      setStatus(t('emptyInput'), 'error');
    }
    return;
  }

  if (text.length > MAX_TRANSLATION_LENGTH) {
    setStatus(t('translationTooLong', String(MAX_TRANSLATION_LENGTH)), 'error', false);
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

const showCurrentTime = () => {
  const info = getCurrentTimeInfo();
  setToolOutput(`${t('outputLocalTime')}：${info.local}\n${t('outputIso')}：${info.iso}\n${t('outputSeconds')}：${info.timestampSeconds}\n${t('outputMilliseconds')}：${info.timestampMilliseconds}`);
};

const convertTimestamp = () => {
  runToolAction(() => {
    const result = timestampToLocalTime(elements.timestampInput.value.trim());
    setToolOutput(`${t('outputAsSeconds')}：${result.seconds}\n${t('outputAsMilliseconds')}：${result.milliseconds}`);
  });
};

const convertDatetime = () => {
  runToolAction(() => {
    const timestamp = localTimeToTimestamp(elements.datetimeInput.value);
    setToolOutput(`${t('outputSeconds')}：${timestamp.seconds}\n${t('outputMilliseconds')}：${timestamp.milliseconds}`);
  });
};

const calculateDateDiff = () => {
  runToolAction(() => {
    const result = diffDateTimes(elements.dateStart.value, elements.dateEnd.value);
    setToolOutput(`${result.sign}${result.days} ${t('outputDays')} ${result.hours} ${t('outputHours')} ${result.minutes} ${t('outputMinutes')}`);
  });
};

const calculatePlanEnd = () => {
  runToolAction(() => {
    setToolOutput(addTimeAmount(elements.planStart.value, elements.planAmount.value, elements.planUnit.value));
  });
};

const transformToolText = (sourceElement, transform) => {
  runToolAction(() => {
    const input = sourceElement.value;

    if (!input) {
      throw new Error(t('emptyToolInput'));
    }

    setToolOutput(transform(input));
  });
};

const renderDiff = () => {
  runToolAction(() => {
    const parts = createTextDiff(elements.diffOld.value, elements.diffNew.value, elements.diffMode.value);
    elements.toolOutput.textContent = '';
    elements.toolOutput.classList.remove('placeholder');

    parts.forEach((part) => {
      const span = document.createElement('span');
      span.textContent = part.value;

      if (part.type === 'add') {
        span.className = 'diff-added';
      } else if (part.type === 'remove') {
        span.className = 'diff-removed';
      }

      elements.toolOutput.append(span);
    });
  });
};

const expandShortUrl = async () => {
  const url = elements.shortUrl.value.trim();

  if (!url) {
    setStatus(t('emptyToolInput'), 'error');
    return;
  }

  elements.expandUrl.disabled = true;

  try {
    const response = await runtimeSendMessage({
      type: 'EXPAND_SHORT_URL',
      payload: { url }
    });

    if (!response?.ok) {
      throw new Error(response?.error || 'errorShortUrlExpandFailed');
    }

    setToolOutput(`${t('outputOriginalUrl')}：${response.data.originalUrl}\n${t('outputFinalUrl')}：${response.data.finalUrl}\n${t('outputStatusCode')}：${response.data.status}`);
    setStatus(t('expandDone'), 'success');
  } catch (error) {
    setStatus(localizeToolError(error), 'error', false);
  } finally {
    elements.expandUrl.disabled = false;
  }
};

const runToolAction = (action) => {
  try {
    action();
  } catch (error) {
    setStatus(localizeToolError(error), 'error', false);
  }
};

const localizeToolError = (error) => {
  const message = error?.message || 'genericToolFailed';
  const localizedMessage = t(message);
  return localizedMessage === message && !message.startsWith('error') ? message : localizedMessage;
};

const setToolOutput = (text, { placeholder = false } = {}) => {
  elements.toolOutput.textContent = text;
  elements.toolOutput.classList.toggle('placeholder', placeholder);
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

const localStorageGet = (defaults) =>
  new Promise((resolve, reject) => {
    chrome.storage.local.get(defaults, (items) => {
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

const localStorageSet = (values) =>
  new Promise((resolve, reject) => {
    chrome.storage.local.set(values, () => {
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
