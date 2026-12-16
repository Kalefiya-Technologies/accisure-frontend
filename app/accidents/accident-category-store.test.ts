// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
import { BACKEND_SESSION_EVENT } from "@/app/lib/backend-session";
import { EMPTY_ACCIDENT_CATEGORIES } from "./accident-categories";

const api = vi.hoisted(() => ({
  listAccidentCategories: vi.fn(),
  createAccidentCategory: vi.fn(),
  setAccidentCategoryActive: vi.fn(),
}));
const session = vi.hoisted(() => ({ company: false }));

vi.mock("@/app/lib/accidents-api", () => api);
vi.mock("@/app/lib/nest-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/nest-fetch")>()),
  isCompanyApiSession: () => session.company,
}));

const rearEnd = { id: "cat-1", name: "Rear-End Collision", active: true };
const animal = { id: "cat-2", name: "Animal Collision", active: true };

function loadStore() {
  return import("./accident-category-store");
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  session.company = false;
  api.listAccidentCategories.mockReset();
  api.createAccidentCategory.mockReset();
  api.setAccidentCategoryActive.mockReset();
});

test("keeps browser categories outside a company session", async () => {
  const store = await loadStore();

  expect(store.readAccidentCategories()).toEqual(EMPTY_ACCIDENT_CATEGORIES);
  await expect(store.saveAccidentCategory("Animal Collision")).resolves.toBeUndefined();
  expect(store.readAccidentCategories().categories.at(-1)).toEqual({
    name: "Animal Collision",
    active: true,
  });
  expect(api.createAccidentCategory).not.toHaveBeenCalled();
});

test("shows no categories in a company session until the server list arrives", async () => {
  session.company = true;
  api.listAccidentCategories.mockResolvedValue([rearEnd]);
  const store = await loadStore();

  expect(store.readAccidentCategories().categories).toEqual([]);
  await expect(store.syncAccidentCategoriesFromServer()).resolves.toBeUndefined();
  expect(store.readAccidentCategories().categories).toEqual([rearEnd]);
});

test("adds a company category on the server and reloads the list", async () => {
  session.company = true;
  api.listAccidentCategories
    .mockResolvedValueOnce([rearEnd])
    .mockResolvedValueOnce([rearEnd, animal]);
  const store = await loadStore();
  await store.syncAccidentCategoriesFromServer();

  await expect(store.saveAccidentCategory("rear-end collision")).resolves.toBe(
    "That category already exists."
  );
  await expect(store.saveAccidentCategory("  Animal   Collision ")).resolves.toBeUndefined();
  expect(api.createAccidentCategory).toHaveBeenCalledTimes(1);
  expect(api.createAccidentCategory).toHaveBeenCalledWith("Animal Collision");
  expect(store.readAccidentCategories().categories).toEqual([rearEnd, animal]);
});

test("hides a company category by id and keeps one active", async () => {
  session.company = true;
  api.listAccidentCategories
    .mockResolvedValueOnce([rearEnd, animal])
    .mockResolvedValueOnce([rearEnd, { ...animal, active: false }]);
  const store = await loadStore();
  await store.syncAccidentCategoriesFromServer();

  await expect(
    store.saveAccidentCategoryActive("Animal Collision", false)
  ).resolves.toBeUndefined();
  expect(api.setAccidentCategoryActive).toHaveBeenCalledWith("cat-2", false);
  await expect(
    store.saveAccidentCategoryActive("Rear-End Collision", false)
  ).resolves.toBe("Keep at least one active accident category.");
  expect(api.setAccidentCategoryActive).toHaveBeenCalledTimes(1);
});

test("reports server refusals and forgets the list when the session changes", async () => {
  session.company = true;
  api.listAccidentCategories.mockResolvedValue([rearEnd]);
  const store = await loadStore();
  const { NestApiError } = await import("@/app/lib/nest-fetch");
  api.createAccidentCategory.mockRejectedValue(
    new NestApiError({
      code: "AUTH_FORBIDDEN_PERMISSION",
      message: "Missing permission: accident-category:manage",
      status: 403,
    })
  );
  await store.syncAccidentCategoriesFromServer();

  await expect(store.saveAccidentCategory("Animal Collision")).resolves.toBe(
    "Missing permission: accident-category:manage"
  );
  window.dispatchEvent(new Event(BACKEND_SESSION_EVENT));
  expect(store.readAccidentCategories().categories).toEqual([]);
});
