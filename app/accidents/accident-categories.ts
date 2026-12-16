export const DEFAULT_ACCIDENT_CATEGORIES = [
  "Rear-End Collision",
  "Side-Impact Collision",
  "Head-On Collision",
  "Single Vehicle",
  "Parking / Stationary Impact",
  "Weather / Hail Damage",
  "Other",
] as const;

export interface AccidentCategory {
  id?: string;
  name: string;
  active: boolean;
}

export interface AccidentCategoryState {
  categories: AccidentCategory[];
}

export const EMPTY_ACCIDENT_CATEGORIES: AccidentCategoryState = {
  categories: DEFAULT_ACCIDENT_CATEGORIES.map((name) => ({ name, active: true })),
};

export function accidentCategoryOptions(categories: AccidentCategory[]) {
  return categories
    .filter((category) => category.active)
    .map((category) => ({ value: category.name, label: category.name }));
}

export function resolveAccidentCategory(
  reported: string,
  categories: AccidentCategory[] = EMPTY_ACCIDENT_CATEGORIES.categories
): string {
  const active = categories.filter((category) => category.active).map((category) => category.name);
  const match = active.find((name) => name.toLowerCase() === reported.trim().toLowerCase());
  if (match) return match;
  if (active.includes("Other")) return "Other";
  return active[0] ?? "Other";
}

export function addAccidentCategory(
  state: AccidentCategoryState,
  name: string
): { state: AccidentCategoryState; error?: string } {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 3) {
    return { state, error: "Category name must be at least 3 characters." };
  }
  if (state.categories.some((category) => category.name.toLowerCase() === trimmed.toLowerCase())) {
    return { state, error: "That category already exists." };
  }
  return {
    state: {
      categories: [...state.categories, { name: trimmed, active: true }],
    },
  };
}

export function setAccidentCategoryActive(
  state: AccidentCategoryState,
  name: string,
  active: boolean
): { state: AccidentCategoryState; error?: string } {
  const current = state.categories.find((category) => category.name === name);
  if (!current) return { state, error: "Category not found." };
  const activeCount = state.categories.filter((category) => category.active).length;
  if (!active && current.active && activeCount <= 1) {
    return { state, error: "Keep at least one active accident category." };
  }
  return {
    state: {
      categories: state.categories.map((category) =>
        category.name === name ? { ...category, active } : category
      ),
    },
  };
}
