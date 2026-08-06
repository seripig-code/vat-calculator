import { HISTORY_KEY, THEME_KEY, HISTORY_MAX } from "./constants.js";

function isStorageAvailable() {
  try {
    const testKey = "__vat_calc_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch (e) {
    return false;
  }
}

export const storageAvailable = isStorageAvailable();

export function getHistory() {
  if (!storageAvailable) return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function addHistoryEntry(entry) {
  if (!storageAvailable) return [];
  try {
    const list = getHistory();
    list.unshift(entry);
    const trimmed = list.slice(0, HISTORY_MAX);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    return trimmed;
  } catch (e) {
    return getHistory();
  }
}

export function clearHistory() {
  if (!storageAvailable) return;
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    /* noop */
  }
}

export function getTheme() {
  if (!storageAvailable) return null;
  try {
    return window.localStorage.getItem(THEME_KEY);
  } catch (e) {
    return null;
  }
}

export function setTheme(theme) {
  if (!storageAvailable) return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    /* noop */
  }
}
