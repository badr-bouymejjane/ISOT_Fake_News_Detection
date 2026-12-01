import type { Article, ModelLabel, StylisticFeatures } from "../types";

export const modelNames = {
  "tfidf-lr": "TF-IDF + Logistic Regression",
  "ehcan-text": "eHCAN Text Only",
  "ehcan-full": "eHCAN Full",
} as const;

export function labelName(label: ModelLabel | null | undefined) {
  return label === 0 ? "Fake" : label === 1 ? "Real" : "Not returned";
}

export function getSentences(text: string): string[] {
  return (
    text
      .trim()
      .match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)
      ?.map((sentence) => sentence.trim())
      .filter(Boolean) || []
  );
}

export function getArticleFeatures(text: string): StylisticFeatures {
  const words = text.match(/\b[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*\b/gu) || [];
  const sentenceCount = getSentences(text).length;
  const uppercase = words.filter(
    (word) => word.length > 1 && /[A-Z]/.test(word) && word === word.toUpperCase(),
  ).length;
  return {
    wordCount: words.length,
    sentenceCount,
    averageSentenceLength: sentenceCount ? Number((words.length / sentenceCount).toFixed(1)) : 0,
    uppercaseWordRatio: words.length ? uppercase / words.length : 0,
    exclamationCount: (text.match(/!/g) || []).length,
    questionCount: (text.match(/\?/g) || []).length,
    characterCount: text.length,
  };
}

export function validateArticle(headline: string, body: string) {
  if (!headline.trim()) return "Add the article headline before previewing it.";
  if (headline.length > 500) return "Please keep the headline under 500 characters.";
  if (!body.trim()) return "Add the article body. A headline alone is not a complete article.";
  if (body.length > 100000) return "Please keep the article body under 100,000 characters.";
  return null;
}

export function normalizeArticleUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Enter a complete article URL, starting with https:// or http://.");
  }
  if (!["https:", "http:"].includes(url.protocol))
    throw new Error("Only HTTP and HTTPS article links are supported.");
  if (url.username || url.password)
    throw new Error("Please use a public link without embedded credentials.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    !host.includes(".") ||
    /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
    host.includes(":")
  ) {
    throw new Error("Use a public news article URL, not a local or private-network address.");
  }
  url.hash = "";
  return url.toString();
}

export function stripReutersDateline(text: string) {
  return text.replace(/^\s*(?:[A-Z][A-Z\s,.'’()-]{0,100}\s+)?\(Reuters\)\s*[-–—]\s*/u, "");
}

export function relatedCoverage(headline: string) {
  const query = encodeURIComponent(headline);
  return [
    { label: "Search Google News", url: `https://news.google.com/search?q=${query}` },
    {
      label: "Search independent fact checks",
      url: `https://www.google.com/search?q=${query}+fact+check`,
    },
    { label: "Search Bing News", url: `https://www.bing.com/news/search?q=${query}` },
  ];
}

export function articleText(article: Article) {
  return `${article.headline}\n\n${article.body}`;
}

export function createModifiedArticle(
  original: Article,
  changes: Pick<Article, "headline" | "body" | "publisher">,
): Article {
  return {
    ...original,
    ...changes,
    id: undefined,
    demoReportId: undefined,
    datasetId: undefined,
    datasetLabel: undefined,
    derivedFromDatasetId: original.datasetId || original.derivedFromDatasetId,
    provenance: original.provenance === "synthetic" ? "synthetic" : "manual",
  };
}
