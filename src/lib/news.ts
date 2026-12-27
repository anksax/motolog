import { NewsArticle, Vehicle } from "./types";

/**
 * Returns every garage vehicle matched by a news article (by modelId, exact model, or brand keyword).
 */
export function matchArticleVehicles(
  article: NewsArticle,
  vehicles: Vehicle[]
): Vehicle[] {
  const hay = `${article.title} ${article.summary} ${article.keywords.join(" ")}`.toLowerCase();
  return vehicles.filter((v) => {
    if (article.modelIds?.includes(v.modelId)) return true;
    const model = v.model.toLowerCase();
    const brand = v.brand.toLowerCase();
    if (model.length >= 3 && hay.includes(model)) return true;
    if (brand.length >= 4 && hay.includes(brand) && !article.modelIds?.length) return true;
    return false;
  });
}

export function countGarageNewsAlerts(
  articles: NewsArticle[],
  vehicles: Vehicle[]
): number {
  return articles.filter((a) => matchArticleVehicles(a, vehicles).length > 0).length;
}
