import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, createApiClient } from "../src/services/api.ts";
import { demoAnalyses, demoArticles, researchMetrics } from "../src/data/articles.ts";
import type { Analysis, AnalysisInput } from "../src/types.ts";

const input: AnalysisInput = {
  article: demoArticles[0],
  models: ["tfidf-lr", "ehcan-text", "ehcan-full"],
  includeAttention: true,
  englishConfirmed: true,
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const liveRecord = (changes: Partial<Analysis> = {}): Analysis => ({
  ...structuredClone(demoAnalyses[0]),
  id: "analysis-live-001",
  ...changes,
});

test("an unconfigured client never makes a request or returns a demonstration prediction", async () => {
  let calls = 0;
  const client = createApiClient("", async () => {
    calls++;
    return json(demoAnalyses[0]);
  });
  await assert.rejects(
    client.analyzeArticle(input),
    (error: unknown) => error instanceof ApiError && /not connected/.test(error.message),
  );
  assert.equal(calls, 0);
});

test("localhost:8000 is a valid API base and extraction only contacts the API", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const client = createApiClient(" http://localhost:8000/// ", async (url, init) => {
    calls.push({ url: String(url), init });
    return json(demoArticles[0]);
  });
  const result = await client.extractArticle("https://example.com/article");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://localhost:8000/api/v1/articles/extract");
  assert.equal(calls[0].init?.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { url: "https://example.com/article" });
  assert.equal(new Headers(calls[0].init?.headers).get("Content-Type"), "application/json");
  assert.ok(calls[0].init?.signal instanceof AbortSignal);
  assert.equal(result.provenance, "extracted");
  assert.equal(
    result.demoReportId,
    undefined,
    "A new extraction cannot bypass inference by opening a fixture report.",
  );
});

test("actual analysis results preserve label 0 and uncalibrated raw scores", async () => {
  const response = liveRecord({
    predictions: [{ modelId: "ehcan-full", label: 0, rawScore: -2.184, scoreType: "logit" }],
  });
  let requestBody: unknown;
  const client = createApiClient("http://localhost:8000", async (url, options) => {
    assert.equal(String(url), "http://localhost:8000/api/v1/articles/analyze");
    requestBody = JSON.parse(String(options?.body));
    return json(response);
  });
  const result = await client.analyzeArticle(input);
  assert.deepEqual(requestBody, input);
  assert.equal(result.predictions[0].label, 0);
  assert.equal(result.predictions[0].rawScore, -2.184);
  assert.equal(result.isDemo, false);
  assert.equal(
    result.article.provenance,
    "synthetic",
    "Real inference does not turn synthetic text into genuine news.",
  );
});

test("history and report requests use the same centralized base and encoded IDs", async () => {
  const calls: string[] = [];
  const client = createApiClient("http://localhost:8000", async (url) => {
    calls.push(String(url));
    return json(calls.length === 1 ? [liveRecord()] : liveRecord());
  });
  assert.equal((await client.listAnalyses()).length, 1);
  await client.getAnalysis("an id/with?symbols");
  assert.deepEqual(calls, [
    "http://localhost:8000/api/v1/analyses",
    "http://localhost:8000/api/v1/analyses/an%20id%2Fwith%3Fsymbols",
  ]);
});

test("a network outage rejects instead of fabricating an analysis", async () => {
  const client = createApiClient("http://localhost:8000", async () => {
    throw new TypeError("ECONNREFUSED");
  });
  await assert.rejects(
    client.analyzeArticle(input),
    (error: unknown) => error instanceof ApiError && /could not be reached/.test(error.message),
  );
});

test("timeouts and HTTP failures surface actionable API errors", async () => {
  const timeout = createApiClient("http://localhost:8000", async () => {
    throw new DOMException("Aborted", "AbortError");
  });
  await assert.rejects(timeout.extractArticle("https://example.com/news"), /timed out/);
  const unavailable = createApiClient("http://localhost:8000", async () =>
    json({ detail: "Model weights are unavailable." }, 503),
  );
  await assert.rejects(
    unavailable.analyzeArticle(input),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 503 &&
      error.message === "Model weights are unavailable.",
  );
});

test("invalid JSON and incomplete extractions do not become successful results", async () => {
  const invalidJson = createApiClient(
    "http://localhost:8000",
    async () => new Response("not JSON"),
  );
  await assert.rejects(invalidJson.getMetrics(), /invalid JSON/);
  const missingBody = createApiClient("http://localhost:8000", async () =>
    json({ headline: "Only a headline", body: "" }),
  );
  await assert.rejects(
    missingBody.extractArticle("https://example.com/news"),
    /headline and article body/,
  );
});

test("a live response cannot collide with a reserved local demonstration ID", async () => {
  const client = createApiClient("http://localhost:8000", async () => json(demoAnalyses[0]));
  await assert.rejects(
    client.analyzeArticle(input),
    (error: unknown) => error instanceof ApiError && /reserved/.test(error.message),
  );
});

test("malformed labels and attention are rejected without manufacturing substitutes", async () => {
  const invalidLabel = liveRecord();
  (invalidLabel.predictions[0] as unknown as { label: number }).label = 2;
  const labelClient = createApiClient("http://localhost:8000", async () => json(invalidLabel));
  await assert.rejects(labelClient.analyzeArticle(input), /0 \(Fake\), 1 \(Real\), or null/);
  const nullPrediction = liveRecord({ predictions: [null] as unknown as Analysis["predictions"] });
  const nullClient = createApiClient("http://localhost:8000", async () => json(nullPrediction));
  await assert.rejects(nullClient.analyzeArticle(input), ApiError);
  const attentionClient = createApiClient("http://localhost:8000", async () =>
    json(
      liveRecord({
        attention: {
          modelId: "ehcan-full",
          sentences: [{ text: "A sentence.", weight: -0.5, words: [] }],
        },
      }),
    ),
  );
  await assert.rejects(attentionClient.analyzeArticle(input), /attention/);
});

test("missing optional interpretation data stays missing", async () => {
  const client = createApiClient("http://localhost:8000", async () =>
    json(
      liveRecord({
        predictions: [
          { modelId: "ehcan-full", label: null, rawScore: null, scoreType: "not returned" },
        ],
        attention: null,
        sentiment: null,
        truncation: null,
      }),
    ),
  );
  const result = await client.analyzeArticle(input);
  assert.equal(result.predictions[0].label, null);
  assert.equal(result.predictions[0].rawScore, null);
  assert.equal(result.attention, null);
  assert.equal(result.sentiment, null);
  assert.equal(result.truncation, null);
});

test("metrics must come from a valid live response, not a silent research-fixture fallback", async () => {
  const valid = createApiClient("http://localhost:8000", async () => json(researchMetrics));
  assert.deepEqual(await valid.getMetrics(), researchMetrics);
  const invalid = createApiClient("http://localhost:8000", async () => json({ models: [] }));
  await assert.rejects(invalid.getMetrics(), /ISOT benchmark contract/);
});

test("news discovery is a genuine optional request with URL validation", async () => {
  const client = createApiClient("http://localhost:8000", async (url) => {
    assert.equal(String(url), "http://localhost:8000/api/v1/news/search?q=energy%20%26%20policy");
    return json([
      {
        headline: "A mocked test response",
        url: "https://example.com/news",
        publisher: null,
        publishedAt: null,
      },
    ]);
  });
  assert.equal((await client.searchNews("energy & policy")).length, 1);
  const unsafe = createApiClient("http://localhost:8000", async () =>
    json([{ headline: "Unsafe result", url: "javascript:alert(1)" }]),
  );
  await assert.rejects(unsafe.searchNews("query"), /unsafe or invalid URL/);
});
