// Zero-dependency i18n runtime + content localization helpers

import { EN } from './en.js';
import { ES } from './es.js';
import { PT } from './pt.js';
import { FR } from './fr.js';
import { DE } from './de.js';
import { IT } from './it.js';
import { PL } from './pl.js';
import { TR } from './tr.js';
import { RU } from './ru.js';

export const LOCALES = {
  en: EN,
  es: ES,
  pt: PT,
  fr: FR,
  de: DE,
  it: IT,
  pl: PL,
  tr: TR,
  ru: RU,
};

export const SUPPORTED_LANGS = ['en', 'es', 'pt', 'fr', 'de', 'it', 'pl', 'tr', 'ru'];

export const LANG_LABELS = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  pl: 'Polski',
  tr: 'Türkçe',
  ru: 'Русский',
};

let currentLang = 'en';

export function normalizeLang(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (SUPPORTED_LANGS.includes(trimmed)) return trimmed;
  const low = trimmed.toLowerCase();
  const base = low.split(/[-_]/)[0];
  if (SUPPORTED_LANGS.includes(base)) return base;
  return null;
}

export function detectBrowserLang(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return 'en';
  const list = Array.isArray(nav.languages) && nav.languages.length > 0 ? nav.languages : [nav.language];
  for (const cand of list) {
    const norm = normalizeLang(cand);
    if (norm) return norm;
  }
  return 'en';
}

export function getLang() {
  return currentLang;
}

export function setLang(code) {
  const norm = normalizeLang(code) || 'en';
  currentLang = norm;
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = norm;
  }
  return currentLang;
}

function lookupPath(dict, key) {
  if (!dict || !key) return undefined;
  const parts = String(key).split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function t(key, params = null) {
  const dict = LOCALES[currentLang] || EN;
  let str = lookupPath(dict, key);
  if (str === undefined) str = lookupPath(EN, key);
  if (str === undefined) return String(key);
  if (params && typeof params === 'object') {
    str = str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
  }
  return str;
}

export function tOrb(id, field = 'name', fallback = '') {
  return t(`data.orbs.${id}.${field}`) === `data.orbs.${id}.${field}`
    ? fallback
    : t(`data.orbs.${id}.${field}`);
}

export function tFusion(id, field = 'name', fallback = '') {
  const k = `data.fusions.${id}.${field}`;
  const v = t(k);
  return v === k ? fallback : v;
}

export function tContraption(id, field = 'name', fallback = '') {
  const k = `data.contraptions.${id}.${field}`;
  const v = t(k);
  return v === k ? fallback : v;
}

export function tWorld(id, field = 'name', fallback = '') {
  const k = `data.worlds.${id}.${field}`;
  const v = t(k);
  return v === k ? fallback : v;
}

export function tUpgrade(id, field = 'name', fallback = '') {
  const k = `data.upgrades.${id}.${field}`;
  const v = t(k);
  return v === k ? fallback : v;
}

export function tMutator(id, field = 'name', fallback = '') {
  const k = `data.mutators.${id}.${field}`;
  const v = t(k);
  return v === k ? fallback : v;
}

export function tSkin(id, field = 'name', fallback = '') {
  const k = `data.skins.${id}.${field}`;
  const v = t(k);
  return v === k ? fallback : v;
}

export function tStreakReward(day, fallback = '') {
  const k = `data.streak.${day}`;
  const v = t(k);
  return v === k ? fallback : v;
}
