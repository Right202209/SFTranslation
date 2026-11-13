export const DEFAULT_SETTINGS = Object.freeze({
  engine: 'google',
  sourceLang: 'auto',
  targetLang: 'zh',
  autoTranslate: false,
  microsoftApiKey: '',
  microsoftRegion: '',
  customBaseUrl: '',
  customApiKey: ''
});

export const ENGINE_DEFINITIONS = Object.freeze([
  { id: 'google', labelKey: 'engine_google' },
  { id: 'microsoft', labelKey: 'engine_microsoft' },
  { id: 'custom', labelKey: 'engine_custom' }
]);

export const LANGUAGES = Object.freeze([
  { code: 'auto', labelKey: 'lang_auto', nameZh: '自动检测', nameEn: 'Auto detect' },
  { code: 'zh', labelKey: 'lang_zh', nameZh: '中文', nameEn: 'Chinese' },
  { code: 'en', labelKey: 'lang_en', nameZh: '英语', nameEn: 'English' },
  { code: 'ja', labelKey: 'lang_ja', nameZh: '日语', nameEn: 'Japanese' },
  { code: 'ko', labelKey: 'lang_ko', nameZh: '韩语', nameEn: 'Korean' },
  { code: 'fr', labelKey: 'lang_fr', nameZh: '法语', nameEn: 'French' },
  { code: 'de', labelKey: 'lang_de', nameZh: '德语', nameEn: 'German' },
  { code: 'es', labelKey: 'lang_es', nameZh: '西班牙语', nameEn: 'Spanish' },
  { code: 'it', labelKey: 'lang_it', nameZh: '意大利语', nameEn: 'Italian' },
  { code: 'pt', labelKey: 'lang_pt', nameZh: '葡萄牙语', nameEn: 'Portuguese' },
  { code: 'ru', labelKey: 'lang_ru', nameZh: '俄语', nameEn: 'Russian' },
  { code: 'ar', labelKey: 'lang_ar', nameZh: '阿拉伯语', nameEn: 'Arabic' },
  { code: 'hi', labelKey: 'lang_hi', nameZh: '印地语', nameEn: 'Hindi' },
  { code: 'th', labelKey: 'lang_th', nameZh: '泰语', nameEn: 'Thai' },
  { code: 'vi', labelKey: 'lang_vi', nameZh: '越南语', nameEn: 'Vietnamese' },
  { code: 'id', labelKey: 'lang_id', nameZh: '印尼语', nameEn: 'Indonesian' },
  { code: 'tr', labelKey: 'lang_tr', nameZh: '土耳其语', nameEn: 'Turkish' }
]);

export const MAX_TRANSLATION_LENGTH = 4000;
const REQUEST_TIMEOUT_MS = 10000;
const CUSTOM_AI_MODEL = 'gpt-4o-mini';

export const getLanguageMeta = (code) =>
  LANGUAGES.find((language) => language.code === code) || null;

export const isEngineConfigured = (engine, settings = DEFAULT_SETTINGS) => {
  if (engine === 'google') {
    return true;
  }

  if (engine === 'microsoft') {
    return Boolean(settings.microsoftApiKey?.trim());
  }

  if (engine === 'custom') {
    return Boolean(settings.customBaseUrl?.trim() && settings.customApiKey?.trim());
  }

  return false;
};

export const translateText = async (payload, settings = DEFAULT_SETTINGS) => {
  const engine = payload?.engine || settings.engine || DEFAULT_SETTINGS.engine;
  const text = payload?.text?.trim() || '';
  const sourceLang = payload?.sourceLang || settings.sourceLang || DEFAULT_SETTINGS.sourceLang;
  const targetLang = payload?.targetLang || settings.targetLang || DEFAULT_SETTINGS.targetLang;

  if (!text) {
    throw new Error('请输入要翻译的文本。');
  }

  if (text.length > MAX_TRANSLATION_LENGTH) {
    throw new Error(`翻译文本最多 ${MAX_TRANSLATION_LENGTH} 个字符。`);
  }

  if (!targetLang || targetLang === 'auto') {
    throw new Error('请选择有效的目标语言。');
  }

  if (!isEngineConfigured(engine, settings)) {
    throw new Error('当前翻译引擎未配置密钥。');
  }

  if (engine === 'google') {
    return translateWithGoogle({ text, sourceLang, targetLang });
  }

  if (engine === 'microsoft') {
    return translateWithMicrosoft({ text, sourceLang, targetLang }, settings);
  }

  if (engine === 'custom') {
    return translateWithCustomAi({ text, sourceLang, targetLang }, settings);
  }

  throw new Error('不支持的翻译引擎。');
};

export const translateWithGoogle = async ({ text, sourceLang, targetLang }) => {
  const params = new URLSearchParams({
    client: 'gtx',
    sl: sourceLang || 'auto',
    tl: targetLang,
    dt: 't',
    q: text
  });

  const response = await fetchWithTimeout(
    `https://translate.googleapis.com/translate_a/single?${params.toString()}`
  );
  const data = await parseJsonResponse(response);
  const translatedText = Array.isArray(data?.[0])
    ? data[0]
        .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
        .join('')
    : '';

  if (!translatedText) {
    throw new Error('谷歌翻译未返回有效结果。');
  }

  return {
    translatedText,
    detectedSourceLang: data?.[2] || sourceLang || 'auto'
  };
};

export const translateWithMicrosoft = async ({ text, sourceLang, targetLang }, settings) => {
  if (!settings.microsoftApiKey?.trim()) {
    throw new Error('请先配置微软翻译 API Key。');
  }

  const url = new URL('https://api.cognitive.microsofttranslator.com/translate');
  url.searchParams.set('api-version', '3.0');
  url.searchParams.set('to', targetLang);

  if (sourceLang && sourceLang !== 'auto') {
    url.searchParams.set('from', sourceLang);
  }

  const headers = {
    'Content-Type': 'application/json',
    'Ocp-Apim-Subscription-Key': settings.microsoftApiKey.trim()
  };

  if (settings.microsoftRegion?.trim()) {
    headers['Ocp-Apim-Subscription-Region'] = settings.microsoftRegion.trim();
  }

  const response = await fetchWithTimeout(url.toString(), {
    method: 'POST',
    headers,
    body: JSON.stringify([{ Text: text }])
  });
  const data = await parseJsonResponse(response);
  const translatedText = data?.[0]?.translations?.[0]?.text || '';

  if (!translatedText) {
    throw new Error('微软翻译未返回有效结果。');
  }

  return {
    translatedText,
    detectedSourceLang: data?.[0]?.detectedLanguage?.language || sourceLang || 'auto'
  };
};

export const translateWithCustomAi = async ({ text, sourceLang, targetLang }, settings) => {
  const baseUrl = settings.customBaseUrl?.trim();
  const apiKey = settings.customApiKey?.trim();

  if (!baseUrl || !apiKey) {
    throw new Error('请先配置自定义 AI 的 Base URL 和 API Key。');
  }

  const sourceName = getLanguageMeta(sourceLang)?.nameZh || sourceLang || '自动检测';
  const targetName = getLanguageMeta(targetLang)?.nameZh || targetLang;
  const sourceInstruction =
    sourceLang && sourceLang !== 'auto' ? `源语言是${sourceName}，` : '自动检测源语言，';

  const response = await fetchWithTimeout(buildChatCompletionsUrl(baseUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: CUSTOM_AI_MODEL,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: `你是一个翻译助手，${sourceInstruction}将用户输入翻译为${targetName}，只返回翻译结果，不要解释。`
        },
        {
          role: 'user',
          content: text
        }
      ]
    })
  });
  const data = await parseJsonResponse(response);
  const translatedText = data?.choices?.[0]?.message?.content?.trim() || '';

  if (!translatedText) {
    throw new Error('自定义 AI 未返回有效结果。');
  }

  return {
    translatedText,
    detectedSourceLang: sourceLang || 'auto'
  };
};

const buildChatCompletionsUrl = (baseUrl) => {
  const normalizedUrl = baseUrl.replace(/\/+$/, '');

  if (normalizedUrl.endsWith('/chat/completions')) {
    return normalizedUrl;
  }

  if (normalizedUrl.endsWith('/v1')) {
    return `${normalizedUrl}/chat/completions`;
  }

  return `${normalizedUrl}/v1/chat/completions`;
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试。');
    }

    throw new Error(error.message || '网络请求失败，请检查网络连接。');
  } finally {
    clearTimeout(timer);
  }
};

const parseJsonResponse = async (response) => {
  const rawText = await response.text();
  let data = null;

  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch (error) {
    throw new Error('服务返回了无法解析的数据。');
  }

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.error?.innererror?.message ||
      data?.message ||
      rawText ||
      `请求失败：HTTP ${response.status}`;
    throw new Error(message);
  }

  return data;
};
