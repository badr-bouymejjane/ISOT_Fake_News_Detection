import type { Analysis, Article, ModelMetrics } from "../types";
import { getArticleFeatures, getSentences } from "../lib/articles.ts";

// Original, fictional walkthroughs. None are genuine news or ISOT records.
export const demoArticles: Article[] = [
  {
    id: "sample-greenway",
    headline: "A new chapter for an old railway: a community imagines a greener city",
    category: "Environment & community",
    publisher: "The Example Desk · fictional",
    publishedAt: null,
    url: null,
    provenance: "synthetic",
    demoReportId: "demo-greenway",
    body: `An unused railway corridor could become a shared green space under a proposal being discussed in the fictional city of Alderbrook. The idea brings together a walking route, native planting, and places for neighbors to meet. This article was written solely as a synthetic example for the Veriscope interface.

In this imagined scenario, a community working group has published an early concept rather than an approved construction plan. Residents are invited to comment on accessibility, maintenance, and the effect on nearby streets. No real consultation, policy decision, or infrastructure project is being reported here.

The proposed route would follow the former railway through several neighborhoods. Supporters in the scenario say it could make walking between local shops and public spaces more convenient. Questions remain about funding, land ownership, and how the space would be looked after over time.

An example planning note suggests that any future design should include step-free entrances and clear signs. It also recommends checking whether the corridor supports wildlife before construction begins. These are fictional details created to provide realistic article structure for a product walkthrough.

The scenario illustrates an important distinction between a proposal and a confirmed outcome. A careful reader would look for original planning documents, ask which organization is responsible, and verify dates before sharing a headline.

Veriscope's illustrative assessment does not establish whether this story is true. There is no real event to verify in this example. Its purpose is to demonstrate how article content, model outputs, language analysis, and research limitations can be presented together.`,
  },
  {
    id: "sample-library",
    headline: "What happens when a local library opens its doors a little wider?",
    category: "Culture & public life",
    publisher: "The Sample Review · fictional",
    publishedAt: null,
    url: null,
    provenance: "synthetic",
    demoReportId: "demo-library",
    body: `A fictional neighborhood library is considering longer evening opening hours to make its reading rooms available to more people. This synthetic article is a product demonstration, not genuine reporting.

In the imagined proposal, the library would open later on two weekdays. A community discussion would explore whether the change could help students, shift workers, and people who do not have a quiet place to study at home.

The scenario includes practical questions about staffing, accessibility, transport, and operating costs. None of these details describes an actual library or approved public program.

A draft example schedule suggests a short pilot before any permanent change. Attendance could be recorded without collecting unnecessary personal information, while visitors could leave written feedback about the opening hours.

Support for a public service does not remove the need to check the evidence behind a headline. Readers should distinguish a plan from an outcome, identify original documents, and ask how success would be measured.

This article exists only to demonstrate the Veriscope investigation workflow. Any displayed classification, sentiment value, or attention weight is an explicitly illustrative interface fixture, not the result of model inference.`,
  },
  {
    id: "sample-energy",
    headline: "A remarkable energy claim—and the questions an extraordinary headline should raise",
    category: "Science & critical reading",
    publisher: "The Fictional Bulletin · synthetic",
    publishedAt: null,
    url: null,
    provenance: "synthetic",
    demoReportId: "demo-energy",
    body: `A fictional company claims that a small device could transform household energy use. This entirely synthetic article was created to demonstrate critical reading tools. It does not describe a real device, company, experiment, or scientific discovery.

The imagined announcement offers an impressive headline but does not include the underlying test method. It leaves unanswered who performed the measurements, how long the experiment lasted, and whether anyone independently reproduced the result.

In this invented scenario, promotional language appears alongside technical terms. Those writing choices are not proof that a claim is false. Reliable evaluation would require the original measurements, an explanation of the method, and review by appropriately qualified specialists.

The example is designed to encourage questions rather than accusations. Is the comparison fair? Are the results from a controlled setting? Do the conclusions extend beyond the evidence described?

A machine learning model may notice language patterns associated with dataset labels. It cannot independently perform a physical experiment or verify an energy claim merely by reading an article.

No factual verdict should be drawn from the illustrative model output shown in this walkthrough. All product examples are synthetic and should never be shared as genuine news.`,
  },
];

export function findDemoArticle(id: string | null): Article | undefined {
  return id ? demoArticles.find((article) => article.id === id) : undefined;
}

const illustrativeOutputs = [
  [
    { modelId: "tfidf-lr", label: 1, rawScore: 2.184, scoreType: "decision function" },
    { modelId: "ehcan-text", label: 1, rawScore: 0.8421, scoreType: "raw sigmoid output" },
    { modelId: "ehcan-full", label: 1, rawScore: 0.9137, scoreType: "raw sigmoid output" },
  ],
  [
    { modelId: "tfidf-lr", label: 1, rawScore: 1.521, scoreType: "decision function" },
    { modelId: "ehcan-text", label: 0, rawScore: 0.4284, scoreType: "raw sigmoid output" },
    { modelId: "ehcan-full", label: 1, rawScore: 0.6812, scoreType: "raw sigmoid output" },
  ],
  [
    { modelId: "tfidf-lr", label: 0, rawScore: -1.736, scoreType: "decision function" },
    { modelId: "ehcan-text", label: 0, rawScore: 0.1932, scoreType: "raw sigmoid output" },
    { modelId: "ehcan-full", label: 0, rawScore: 0.1428, scoreType: "raw sigmoid output" },
  ],
] as const;

export const demoAnalyses: Analysis[] = demoArticles.map((article, index) => {
  const features = getArticleFeatures(article.body);
  const firstSentences = getSentences(article.body).slice(0, 3);
  return {
    id: article.demoReportId!,
    article,
    createdAt: `2026-05-${String(20 - index).padStart(2, "0")}T10:30:00Z`,
    status: "completed",
    primaryModel: "ehcan-full",
    isDemo: true,
    predictions: illustrativeOutputs[index].map((prediction) => ({ ...prediction })),
    attention: {
      modelId: "ehcan-full",
      note: "Hand-authored synthetic visualization. These are not model-generated attention weights. Three example sentences are shown.",
      sentences: firstSentences.map((text, sentenceIndex) => {
        const tokens = text.split(/\s+/);
        const exampleWeights = tokens.map(
          (_, wordIndex) => [1, 2, 1, 3, 2, 1, 4, 1][wordIndex % 8],
        );
        const total = exampleWeights.reduce((sum, value) => sum + value, 0);
        return {
          text,
          weight: [0.52, 0.31, 0.17][sentenceIndex],
          words: tokens.map((text, wordIndex) => ({
            text,
            weight: exampleWeights[wordIndex] / total,
          })),
        };
      }),
    },
    sentiment: { positive: 0.08, neutral: 0.87, negative: 0.05, compound: 0.2263 },
    truncation: {
      applied: false,
      originalWords: features.wordCount,
      processedWords: features.wordCount,
      originalSentences: features.sentenceCount,
      processedSentences: features.sentenceCount,
      note: "Illustrative processing record only. No model was executed. Production limits and counts must be returned by the backend.",
    },
  };
});

// Actual supplied research results; separate from the illustrative predictions above.
export const researchMetrics: ModelMetrics = {
  dataset: "ISOT Fake News Dataset",
  totalArticles: 39105,
  trainingArticles: 27373,
  validationArticles: 5866,
  testArticles: 5866,
  models: [
    { id: "tfidf-lr", name: "TF-IDF + Logistic Regression", accuracy: 99.06, rocAuc: 0.9996 },
    { id: "ehcan-text", name: "eHCAN Text Only", accuracy: 99.86, rocAuc: 0.9998 },
    {
      id: "ehcan-full",
      name: "eHCAN Full · Stylistic + VADER",
      accuracy: 99.93,
      rocAuc: 1,
      aucRounded: true,
    },
  ],
};

export const syntheticLabArticle: Article = {
  headline: "Synthetic study: a community reading room",
  body: "EXAMPLE CITY (Reuters) - This is a synthetic dateline template, not a Reuters report.\n\nA fictional community is discussing a shared reading room. This example was written only to demonstrate text transformations in a research interface. No event, source attribution, or model prediction is genuine.\n\nRemoving a publisher name or dateline can help investigate a potential shortcut, but it does not remove every source-related cue from an article. Actual prediction changes must be measured by running the connected models.",
  publisher: "Example publisher · fictional",
  publishedAt: null,
  url: null,
  provenance: "synthetic",
};
