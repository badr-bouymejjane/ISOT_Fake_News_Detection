
import type {
  Analysis,
  AnalysisInput,
  Article,
  ModelMetrics,
  NewsSearchResult,
  ResearchTransformationInfo,
  ResearchTransformInput,
  ResearchTransformResult,
} from "../types";
import { normalizeArticleUrl } from "../lib/articles.ts";


export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function createRequest(baseUrl: string, fetcher: typeof fetch) {
  const base = baseUrl.trim().replace(/\/+$/, "");
  return async function request<T>(path: string, options?: RequestInit): Promise<T> {
    if (!base)
      throw new ApiError(
        "The FastAPI service is not connected. The full synthetic demonstration remains available without configuration.",
      );
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetcher(`${base}${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          ...(options?.body ? { "Content-Type": "application/json" } : {}),
          ...options?.headers,
        },
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new ApiError(
          typeof error?.detail === "string"
            ? error.detail
            : `The service returned ${response.status}. Try again or use manual article entry.`,
          response.status,
        );
      }
      try {
        return await response.json();
      } catch {
        throw new ApiError(
          "The API returned invalid JSON. Check the documented response contract.",
        );
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof DOMException && error.name === "AbortError")
        throw new ApiError("The request timed out. Try again or paste the article manually.");
      throw new ApiError(
        "The service could not be reached. Check the base URL and the backend’s CORS configuration.",
      );
    } finally {
      clearTimeout(timeout);
    }
  };
}

function checkedArticle(value: Article): Article {
  if (
    !value ||
    typeof value.headline !== "string" ||
    !value.headline.trim() ||
    typeof value.body !== "string" ||
    !value.body.trim()
  ) {
    throw new ApiError(
      "The service did not return a headline and article body. Paste the article manually instead.",
    );
  }
  if (value.provenance === "benchmark" && !value.datasetId?.trim())
    throw new ApiError("A genuine benchmark article needs its ISOT dataset identifier.");
  if (value.provenance === "benchmark" && value.demoReportId?.startsWith("demo-"))
    throw new ApiError("A genuine ISOT record cannot link to a bundled synthetic report.");
  let url: string | null = null;
  if (value.url) {
    try {
      url = normalizeArticleUrl(value.url);
    } catch {
      throw new ApiError("The service returned an unsafe or invalid article source URL.");
    }
  }
  return {
    ...value,
    url,
    publisher: typeof value.publisher === "string" ? value.publisher : null,
    publishedAt: typeof value.publishedAt === "string" ? value.publishedAt : null,
  };
}

function checkedAnalysis(value: Analysis): Analysis {
  if (
    !value ||
    typeof value.id !== "string" ||
    !value.id.trim() ||
    typeof value.createdAt !== "string" ||
    !Array.isArray(value.predictions) ||
    !["queued", "processing", "completed", "failed"].includes(value.status)
  )
    throw new ApiError("The analysis response does not match the documented API contract.");
  if (value.id.startsWith("demo-"))
    throw new ApiError(
      "The demo- report ID prefix is reserved for bundled synthetic examples. The live service must return a different ID.",
    );
  if (
    !["tfidf-lr", "ehcan-text", "ehcan-full"].includes(value.primaryModel) ||
    value.predictions.some(
      (prediction) =>
        !prediction ||
        !["tfidf-lr", "ehcan-text", "ehcan-full"].includes(prediction.modelId) ||
        ![0, 1, null].includes(prediction.label) ||
        (prediction.rawScore !== null && !Number.isFinite(prediction.rawScore)) ||
        typeof prediction.scoreType !== "string",
    )
  )
    throw new ApiError(
      "The service returned an unsupported model, label, or raw score. Labels must be 0 (Fake), 1 (Real), or null.",
    );
  if (
    value.attention &&
    (!Array.isArray(value.attention.sentences) ||
      value.attention.sentences.some(
        (sentence) =>
          !sentence ||
          typeof sentence.text !== "string" ||
          !Number.isFinite(sentence.weight) ||
          sentence.weight < 0 ||
          !Array.isArray(sentence.words) ||
          sentence.words.some(
            (word) =>
              !word ||
              typeof word.text !== "string" ||
              !Number.isFinite(word.weight) ||
              word.weight < 0,
          ),
      ))
  )
    throw new ApiError("The attention response contains invalid sentence or word weights.");
  if (
    value.sentiment &&
    (["positive", "neutral", "negative"].some((key) => {
      const score = value.sentiment![key as "positive" | "neutral" | "negative"];
      return !Number.isFinite(score) || score < 0 || score > 1;
    }) ||
      !Number.isFinite(value.sentiment.compound) ||
      Math.abs(value.sentiment.compound) > 1)
  )
    throw new ApiError("The service returned invalid VADER sentiment values.");
  if (
    value.truncation &&
    (typeof value.truncation.applied !== "boolean" ||
      [
        value.truncation.originalWords,
        value.truncation.processedWords,
        value.truncation.originalSentences,
        value.truncation.processedSentences,
      ].some((count) => !Number.isInteger(count) || count < 0) ||
      value.truncation.processedWords > value.truncation.originalWords ||
      value.truncation.processedSentences > value.truncation.originalSentences)
  )
    throw new ApiError("The service returned an invalid article-processing coverage record.");
  return { ...value, article: checkedArticle(value.article), isDemo: false };
}

function checkedMetrics(value: ModelMetrics): ModelMetrics {
  const ids = ["tfidf-lr", "ehcan-text", "ehcan-full"];
  if (
    !value ||
    typeof value.dataset !== "string" ||
    [
      value.totalArticles,
      value.trainingArticles,
      value.validationArticles,
      value.testArticles,
    ].some((count) => !Number.isInteger(count) || count <= 0) ||
    value.trainingArticles + value.validationArticles + value.testArticles !==
      value.totalArticles ||
    !Array.isArray(value.models) ||
    value.models.length !== 3 ||
    new Set(value.models.map((model) => model?.id)).size !== 3 ||
    value.models.some(
      (model) =>
        !model ||
        !ids.includes(model.id) ||
        typeof model.name !== "string" ||
        !Number.isFinite(model.accuracy) ||
        model.accuracy < 0 ||
        model.accuracy > 100 ||
        !Number.isFinite(model.rocAuc) ||
        model.rocAuc < 0 ||
        model.rocAuc > 1,
    )
  ) {
    throw new ApiError("The metrics response does not match the ISOT benchmark contract.");
  }
  return value;
}

// A single injectable transport keeps live requests independently testable without a server.
export function createApiClient(
  baseUrl: string,
  fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
) {
  const request = createRequest(baseUrl, fetcher);
  return {
    extractArticle: async (url: string) => ({
      ...checkedArticle(
        await request<Article>("/api/v1/articles/extract", {
          method: "POST",
          body: JSON.stringify({ url }),
        }),
      ),
      provenance: "extracted" as const,
      demoReportId: undefined,
    }),
    analyzeArticle: async (input: AnalysisInput) =>
      checkedAnalysis(
        await request<Analysis>("/api/v1/articles/analyze", {
          method: "POST",
          body: JSON.stringify(input),
        }),
      ),
    listAnalyses: async () => {
      const data = await request<Analysis[]>("/api/v1/analyses");
      if (!Array.isArray(data))
        throw new ApiError("The history endpoint must return an array of analyses.");
      return data.map(checkedAnalysis);
    },
    getAnalysis: async (id: string) =>
      checkedAnalysis(await request<Analysis>(`/api/v1/analyses/${encodeURIComponent(id)}`)),
    getDemoArticles: async () => {
      const data = await request<Article[]>("/api/v1/demo/articles");
      if (!Array.isArray(data))
        throw new ApiError("The demo endpoint must return an array of articles.");
      return data.map(checkedArticle);
    },
    getMetrics: async () => checkedMetrics(await request<ModelMetrics>("/api/v1/model/metrics")),
    
    getResearchTransformations: async () => {
      const data = await request<ResearchTransformationInfo[]>(
        "/api/v1/research/transformations",
      );

      if (!Array.isArray(data)) {
        throw new ApiError(
          "The Research Lab must return an array of transformations.",
        );
      }

      return data;
    },

    transformArticle: async (input: ResearchTransformInput) => {
      const result = await request<ResearchTransformResult>(
        "/api/v1/research/transform",
        {
          method: "POST",
          body: JSON.stringify(input),
        },
      );

      if (
        !result ||
        typeof result.originalText !== "string" ||
        typeof result.transformedText !== "string" ||
        !result.transformedText.trim() ||
        typeof result.changed !== "boolean" ||
        !result.originalStatistics ||
        !result.transformedStatistics ||
        !Number.isFinite(result.wordDifference) ||
        !Number.isFinite(result.characterDifference) ||
        result.originalText !== input.text ||
        result.transformation !== input.transformation
      ) {
        throw new ApiError(
          "The Research Lab returned an invalid transformation response.",
        );
      }

      return result;
    },

    // Optional future backend proxy extension; never put a news-provider secret in the browser.
    searchNews: async (query: string) => {
      const data = await request<NewsSearchResult[]>(
        `/api/v1/news/search?q=${encodeURIComponent(query)}`,
      );
      if (!Array.isArray(data))
        throw new ApiError("The optional news-search endpoint must return an array of results.");
      return data.map((result) => {
        if (!result || typeof result.headline !== "string" || !result.headline.trim())
          throw new ApiError("A news search result is missing its headline.");
        try {
          return { ...result, url: normalizeArticleUrl(result.url) };
        } catch {
          throw new ApiError("A news search result contains an unsafe or invalid URL.");
        }
      });
    },
  };
}

export const apiBaseUrl = (import.meta.env?.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
export const apiConfigured = Boolean(apiBaseUrl);
export const api = createApiClient(apiBaseUrl);
