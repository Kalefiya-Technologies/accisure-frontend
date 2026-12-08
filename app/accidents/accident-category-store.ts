"use client";

import { useSyncExternalStore } from "react";
import {
  EMPTY_ACCIDENT_CATEGORIES,
  addAccidentCategory,
  setAccidentCategoryActive,
  type AccidentCategoryState,
} from "./accident-categories";

const KEY = "accisure_accident_categories_v1";
const listeners = new Set<() => void>();
let cached = "";
let state = EMPTY_ACCIDENT_CATEGORIES;

function normalize(raw: unknown): AccidentCategoryState {
  const value = raw as Partial<AccidentCategoryState> | null;
  const incoming = Array.isArray(value?.categories) ? value.categories : [];
  const categories = incoming.flatMap((entry) => {
    if (!entry || typeof entry.name !== "string" || !entry.name.trim()) return [];
    return [{ name: entry.name.trim(), active: entry.active !== false }];
  });
  if (categories.length === 0) return EMPTY_ACCIDENT_CATEGORIES;
  if (!categories.some((category) => category.active)) {
    return {
      categories: categories.map((category, index) =>
        index === 0 ? { ...category, active: true } : category
      ),
    };
  }
  return { categories };
}

function read(): AccidentCategoryState {
  if (typeof window === "undefined") return EMPTY_ACCIDENT_CATEGORIES;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return EMPTY_ACCIDENT_CATEGORIES;
  if (raw === cached) return state;
  try {
    state = normalize(JSON.parse(raw));
    cached = raw;
    return state;
  } catch {
    return EMPTY_ACCIDENT_CATEGORIES;
  }
}

function write(next: AccidentCategoryState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  listeners.forEach((listener) => listener());
}

export function subscribeAccidentCategories(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readAccidentCategories() {
  return read();
}

export function useAccidentCategories() {
  return useSyncExternalStore(
    subscribeAccidentCategories,
    readAccidentCategories,
    () => EMPTY_ACCIDENT_CATEGORIES
  );
}

export function saveAccidentCategory(name: string) {
  const result = addAccidentCategory(read(), name);
  if (!result.error) write(result.state);
  return result.error;
}

export function saveAccidentCategoryActive(name: string, active: boolean) {
  const result = setAccidentCategoryActive(read(), name, active);
  if (!result.error) write(result.state);
  return result.error;
}
