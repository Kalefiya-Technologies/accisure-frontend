"use client";

import { useSyncExternalStore } from "react";
import {
  createAccidentCategory,
  listAccidentCategories,
  setAccidentCategoryActive as saveCategoryActiveOnServer,
} from "@/app/lib/accidents-api";
import { BACKEND_SESSION_EVENT } from "@/app/lib/backend-session";
import { isCompanyApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_ACCIDENT_CATEGORIES,
  addAccidentCategory,
  setAccidentCategoryActive,
  type AccidentCategoryState,
} from "./accident-categories";

const KEY = "accisure_accident_categories_v1";
const NO_CATEGORIES: AccidentCategoryState = { categories: [] };
const listeners = new Set<() => void>();
let cached = "";
let state = EMPTY_ACCIDENT_CATEGORIES;
let company: AccidentCategoryState | null = null;
let companyRound = 0;

function notify() {
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  window.addEventListener(BACKEND_SESSION_EVENT, () => {
    companyRound += 1;
    company = null;
    notify();
  });
}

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

function readBrowser(): AccidentCategoryState {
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

function read(): AccidentCategoryState {
  if (isCompanyApiSession()) return company ?? NO_CATEGORIES;
  return readBrowser();
}

function write(next: AccidentCategoryState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  notify();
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

/** In a company session the list lives on the server; screens that show it call this on mount. */
export async function syncAccidentCategoriesFromServer(): Promise<string | undefined> {
  const round = companyRound;
  try {
    const rows = await listAccidentCategories();
    if (round === companyRound) {
      company = {
        categories: rows.map(({ id, name, active }) => ({ id, name, active })),
      };
      notify();
    }
    return undefined;
  } catch (error) {
    return nestErrorMessage(error);
  }
}

export async function saveAccidentCategory(name: string): Promise<string | undefined> {
  const checked = addAccidentCategory(read(), name);
  if (checked.error) return checked.error;
  if (!isCompanyApiSession()) {
    write(checked.state);
    return undefined;
  }
  const added = checked.state.categories[checked.state.categories.length - 1];
  try {
    await createAccidentCategory(added.name);
  } catch (error) {
    return nestErrorMessage(error);
  }
  return syncAccidentCategoriesFromServer();
}

export async function saveAccidentCategoryActive(
  name: string,
  active: boolean
): Promise<string | undefined> {
  const current = read();
  const checked = setAccidentCategoryActive(current, name, active);
  if (checked.error) return checked.error;
  if (!isCompanyApiSession()) {
    write(checked.state);
    return undefined;
  }
  const categoryId = current.categories.find((category) => category.name === name)?.id;
  if (!categoryId) return "Category not found.";
  try {
    await saveCategoryActiveOnServer(categoryId, active);
  } catch (error) {
    return nestErrorMessage(error);
  }
  return syncAccidentCategoriesFromServer();
}
