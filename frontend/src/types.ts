export type WorkspaceMode = "demo" | "live";
export type ModelLabel = 0 | 1;
export type ModelId = "tfidf-lr" | "ehcan-text" | "ehcan-full";
export type AnalysisStatus = "queued" | "processing" | "completed" | "failed";
export type ArticleProvenance = "synthetic" | "benchmark" | "manual" | "extracted";

export interface Article {
  id?: string;
  headline: string;
  body: string;
  url: string | null;
  publisher: string | null;
  publishedAt: string | null;
  provenance: ArticleProvenance;
  category?: string;
  datasetId?: string;
  datasetLabel?: ModelLabel;
  derivedFromDatasetId?: string;
  demoReportId?: string;
}

export interface ModelPrediction {
  modelId: ModelId;
  label: ModelLabel | null;
  rawScore: number | null;
  scoreType: string;
}

export interface AttentionData {
  modelId: ModelId;
  sentences: {
    text: string;
    weight: number;
    words: { text: string; weight: number }[];
  }[];
  note?: string;
}

export interface VaderSentiment {
  positive: number;
  neutral: number;
  negative: number;
  compound: number;
}

export interface StylisticFeatures {
  wordCount: number;
  sentenceCount: number;
  averageSentenceLength: number;
  uppercaseWordRatio: number;
  exclamationCount: number;
  questionCount: number;
  characterCount: number;
}

export interface TruncationInfo {
  applied: boolean;
  originalWords: number;
  processedWords: number;
  originalSentences: number;
  processedSentences: number;
  note?: string;
}

export interface Analysis {
  id: string;
  article: Article;
  createdAt: string;
  status: AnalysisStatus;
  primaryModel: ModelId;
  predictions: ModelPrediction[];
  attention: AttentionData | null;
  sentiment: VaderSentiment | null;
  truncation: TruncationInfo | null;
  isDemo: boolean;
  error?: string;
}

export interface AnalysisInput {
  article: Article;
  models: ModelId[];
  includeAttention: boolean;
  englishConfirmed: boolean;
}

export interface ModelMetrics {
  dataset: string;
  totalArticles: number;
  trainingArticles: number;
  validationArticles: number;
  testArticles: number;
  models: { id: ModelId; name: string; accuracy: number; rocAuc: number; aucRounded?: boolean }[];
}

export interface NewsSearchResult {
  headline: string;
  url: string;
  publisher: string | null;
  publishedAt: string | null;
}


export type ResearchTransformation =
  | "remove_source"
  | "lowercase"
  | "remove_punctuation"
  | "normalize_whitespace"
  | "shuffle_sentences";

export interface ResearchTransformationInfo {
  id: ResearchTransformation;
  name: string;
  description: string;
}

export interface ResearchTransformInput {
  text: string;
  transformation: ResearchTransformation;
  seed?: number;
}

export interface ResearchTextStatistics {
  characters: number;
  words: number;
  sentences: number;
}

export interface ResearchTransformResult {
  transformation: ResearchTransformation;
  name: string;
  description: string;
  originalText: string;
  transformedText: string;
  changed: boolean;
  seed: number | null;
  originalStatistics: ResearchTextStatistics;
  transformedStatistics: ResearchTextStatistics;
  wordDifference: number;
  characterDifference: number;
}
