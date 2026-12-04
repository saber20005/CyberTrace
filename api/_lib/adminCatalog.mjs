import { CASES } from "../../src/data/cases.js";
import { CATEGORIES, DIFFICULTIES, getCaseDetails } from "../../src/data/caseCatalog.js";

// These are source-controlled *training-content* counts, not user activity.
// Never turn client-supplied case scores or browser telemetry into admin KPIs.
export function buildCatalogOverview() {
  const ids = CASES.map(item => item.id);
  const details = CASES.map(item => getCaseDetails(item));
  const duplicates = ids.length - new Set(ids).size;
  const categories = CATEGORIES.map(category => ({
    id: category.id, label: category.label,
    count: details.filter(item => item.category === category.id).length,
  }));
  const difficulties = DIFFICULTIES.map(difficulty => ({
    id: difficulty.id, label: difficulty.label,
    count: details.filter(item => item.difficulty === difficulty.id).length,
  }));
  const uncategorized = details.filter(item => !CATEGORIES.some(category => category.id === item.category)).length;
  const unmatchedDifficulty = details.filter(item => !DIFFICULTIES.some(difficulty => difficulty.id === item.difficulty)).length;
  return {
    source: "published-case-catalog",
    cases: CASES.length,
    categories,
    difficulties,
    integrity: {
      uniqueIds: duplicates === 0,
      mappedCategories: uncategorized === 0,
      mappedDifficulties: unmatchedDifficulty === 0,
    },
  };
}

