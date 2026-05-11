import { DEFAULT_SETTINGS } from './translate-engines.js';

const FALLBACK_MESSAGES = Object.freeze({
  optionsTitle: '轻译设置',
  microsoftTranslator: '微软翻译',
  apiKey: 'API Key',
  microsoftRegion: '区域（例如 eastasia）',
  customAi: '自定义 AI',
  customBaseUrl: 'Base URL（例如 https://api.openai.com）',
  autoTranslateOption: '输入后自动翻译（500ms 防抖）',
  save: '保存',
  saved: '已保存'
});

const elements = {
  form: document.querySelector('#settings-form'),
  pageTitle: document.querySelector('#page-title'),
  microsoftTitle: document.querySelector('#microsoft-title'),
  microsoftKeyLabel: document.querySelector('#microsoft-key-label'),
  microsoftRegionLabel: document.querySelector('#microsoft-region-label'),
  customTitle: document.querySelector('#custom-title'),
  customBaseUrlLabel: document.querySelector('#custom-base-url-label'),
  customKeyLabel: document.querySelector('#custom-key-label'),
  autoTranslateLabel: document.querySelector('#auto-translate-label'),
  microsoftApiKey: document.querySelector('#microsoft-api-key'),
  microsoftRegion: document.querySelector('#microsoft-region'),
  customBaseUrl: document.querySelector('#custom-base-url'),
  customApiKey: document.querySelector('#custom-api-key'),
  autoTranslate: document.querySelector('#auto-translate'),
  saveButton: document.querySelector('#save-button'),
  saveStatus: document.querySelector('#save-status')
};

let statusTimer = 0;

document.addEventListener('DOMContentLoaded', async () => {
  applyI18n();
  await loadSettings();
  elements.form.addEventListener('submit', saveSettings);
});

const t = (key) => chrome.i18n.getMessage(key) || FALLBACK_MESSAGES[key] || key;

const applyI18n = () => {
  document.title = t('optionsTitle');
  elements.pageTitle.textContent = t('optionsTitle');
  elements.microsoftTitle.textContent = t('microsoftTranslator');
  elements.microsoftKeyLabel.textContent = t('apiKey');
  elements.microsoftRegionLabel.textContent = t('microsoftRegion');
  elements.customTitle.textContent = t('customAi');
  elements.customBaseUrlLabel.textContent = t('customBaseUrl');
  elements.customKeyLabel.textContent = t('apiKey');
  elements.autoTranslateLabel.textContent = t('autoTranslateOption');
  elements.saveButton.textContent = t('save');
};

const loadSettings = async () => {
  const settings = await storageGet(DEFAULT_SETTINGS);
  elements.microsoftApiKey.value = settings.microsoftApiKey || '';
  elements.microsoftRegion.value = settings.microsoftRegion || '';
  elements.customBaseUrl.value = settings.customBaseUrl || '';
  elements.customApiKey.value = settings.customApiKey || '';
  elements.autoTranslate.checked = Boolean(settings.autoTranslate);
};

const saveSettings = async (event) => {
  event.preventDefault();

  await storageSet({
    microsoftApiKey: elements.microsoftApiKey.value.trim(),
    microsoftRegion: elements.microsoftRegion.value.trim(),
    customBaseUrl: elements.customBaseUrl.value.trim().replace(/\/+$/, ''),
    customApiKey: elements.customApiKey.value.trim(),
    autoTranslate: elements.autoTranslate.checked
  });

  showSavedStatus();
};

const showSavedStatus = () => {
  window.clearTimeout(statusTimer);
  elements.saveStatus.textContent = t('saved');
  statusTimer = window.setTimeout(() => {
    elements.saveStatus.textContent = '';
  }, 2200);
};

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
