const MAX_DIFF_TOKENS = 800;
const MAX_TOOL_INPUT_LENGTH = 12000;

export const encodeUrlText = (text) => {
  assertToolInputLength(text);
  return encodeURIComponent(text);
};

export const decodeUrlText = (text) => {
  assertToolInputLength(text);
  try {
    return decodeURIComponent(text);
  } catch (error) {
    throw new Error('errorUrlDecodeFailed');
  }
};

export const encodeBase64Text = (text) => {
  assertToolInputLength(text);
  const bytes = new TextEncoder().encode(text);
  return binaryToBase64(bytesToBinary(bytes));
};

export const decodeBase64Text = (text) => {
  assertToolInputLength(text);

  try {
    const binary = base64ToBinary(text.trim());
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    throw new Error('errorBase64DecodeFailed');
  }
};

export const getCurrentTimeInfo = (now = new Date()) => ({
  local: formatDateTime(now),
  iso: now.toISOString(),
  timestampSeconds: Math.floor(now.getTime() / 1000),
  timestampMilliseconds: now.getTime()
});

export const timestampToLocalTime = (value) => {
  const timestamp = Number(value);

  if (!Number.isFinite(timestamp)) {
    throw new Error('errorInvalidTimestamp');
  }

  const secondsDate = new Date(timestamp * 1000);
  const millisecondsDate = new Date(timestamp);

  if (Number.isNaN(secondsDate.getTime()) && Number.isNaN(millisecondsDate.getTime())) {
    throw new Error('errorInvalidTimestamp');
  }

  return {
    seconds: formatDateTime(secondsDate),
    milliseconds: formatDateTime(millisecondsDate)
  };
};

export const localTimeToTimestamp = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error('errorInvalidDateTime');
  }

  return {
    seconds: Math.floor(date.getTime() / 1000),
    milliseconds: date.getTime()
  };
};

export const diffDateTimes = (startValue, endValue) => {
  const start = new Date(startValue);
  const end = new Date(endValue);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('errorInvalidDateRange');
  }

  const diffMilliseconds = end.getTime() - start.getTime();
  const absMilliseconds = Math.abs(diffMilliseconds);
  const totalMinutes = Math.floor(absMilliseconds / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  return {
    sign: diffMilliseconds < 0 ? '-' : '',
    days,
    hours,
    minutes
  };
};

export const addTimeAmount = (startValue, amountValue, unit) => {
  const start = new Date(startValue);
  const amount = Number(amountValue);

  if (Number.isNaN(start.getTime()) || !Number.isFinite(amount)) {
    throw new Error('errorInvalidPlanInput');
  }

  const unitMilliseconds = {
    minutes: 60000,
    hours: 3600000,
    days: 86400000,
    weeks: 604800000
  }[unit];

  if (!unitMilliseconds) {
    throw new Error('errorInvalidPlanUnit');
  }

  return formatDateTime(new Date(start.getTime() + amount * unitMilliseconds));
};

export const createTextDiff = (oldText, newText, mode) => {
  assertToolInputLength(oldText);
  assertToolInputLength(newText);
  const oldTokens = tokenize(oldText, mode);
  const newTokens = tokenize(newText, mode);

  if (oldTokens.length + newTokens.length > MAX_DIFF_TOKENS) {
    throw new Error('errorDiffTooLong');
  }

  return buildDiff(oldTokens, newTokens);
};

const assertToolInputLength = (text) => {
  if (text.length > MAX_TOOL_INPUT_LENGTH) {
    throw new Error('errorToolInputTooLong');
  }
};

const tokenize = (text, mode) => {
  if (mode === 'word') {
    return text.match(/\s+|[^\s]+/gu) || [];
  }

  return Array.from(text);
};

const buildDiff = (oldTokens, newTokens) => {
  const rows = Array.from({ length: oldTokens.length + 1 }, () =>
    Array(newTokens.length + 1).fill(0)
  );

  for (let oldIndex = oldTokens.length - 1; oldIndex >= 0; oldIndex -= 1) {
    for (let newIndex = newTokens.length - 1; newIndex >= 0; newIndex -= 1) {
      rows[oldIndex][newIndex] = oldTokens[oldIndex] === newTokens[newIndex]
        ? rows[oldIndex + 1][newIndex + 1] + 1
        : Math.max(rows[oldIndex + 1][newIndex], rows[oldIndex][newIndex + 1]);
    }
  }

  const parts = [];
  let oldIndex = 0;
  let newIndex = 0;

  while (oldIndex < oldTokens.length && newIndex < newTokens.length) {
    if (oldTokens[oldIndex] === newTokens[newIndex]) {
      parts.push({ type: 'same', value: oldTokens[oldIndex] });
      oldIndex += 1;
      newIndex += 1;
    } else if (rows[oldIndex + 1][newIndex] >= rows[oldIndex][newIndex + 1]) {
      parts.push({ type: 'remove', value: oldTokens[oldIndex] });
      oldIndex += 1;
    } else {
      parts.push({ type: 'add', value: newTokens[newIndex] });
      newIndex += 1;
    }
  }

  while (oldIndex < oldTokens.length) {
    parts.push({ type: 'remove', value: oldTokens[oldIndex] });
    oldIndex += 1;
  }

  while (newIndex < newTokens.length) {
    parts.push({ type: 'add', value: newTokens[newIndex] });
    newIndex += 1;
  }

  return parts;
};

const formatDateTime = (date) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const bytesToBinary = (bytes) => {
  const chunkSize = 0x8000;
  const chunks = [];

  for (let index = 0; index < bytes.length; index += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(index, index + chunkSize)));
  }

  return chunks.join('');
};

const binaryToBase64 = (binary) => btoa(binary);

const base64ToBinary = (base64) => atob(base64);
