import assert from "node:assert/strict";
import test from "node:test";
import {
  createModifiedArticle,
  getArticleFeatures,
  getSentences,
  labelName,
  normalizeArticleUrl,
  relatedCoverage,
  stripReutersDateline,
  validateArticle,
} from "../src/lib/articles.ts";
import {
  demoAnalyses,
  demoArticles,
  researchMetrics,
  syntheticLabArticle,
} from "../src/data/articles.ts";

test("model mapping preserves zero as Fake and one as Real", () => {
  assert.equal(labelName(0), "Fake");
  assert.equal(labelName(1), "Real");
  assert.equal(labelName(null), "Not returned");
});
test("article preview requires a headline and body, not an arbitrary collection size", () => {
  assert.match(validateArticle("", "Body text.")!, /headline/);
  assert.match(validateArticle("A headline", "")!, /body/);
  assert.equal(validateArticle("A headline", "This is a complete supplied passage."), null);
  assert.match(validateArticle("A".repeat(501), "Body")!, /500/);
  assert.match(validateArticle("Headline", "A".repeat(100001))!, /100,000/);
});
test("normalizes public article links without retrieving them", () => {
  assert.equal(
    normalizeArticleUrl(" https://example.com/news?q=article#section "),
    "https://example.com/news?q=article",
  );
});
test("rejects unsafe protocols, embedded credentials, and private addresses", () => {
  for (const url of [
    "javascript:alert(1)",
    "file:///etc/passwd",
    "https://user:secret@example.com/news",
    "http://localhost/a",
    "http://127.0.0.1/a",
    "http://2130706433/a",
    "http://10.0.0.1/a",
    "http://192.168.1.1/a",
    "http://172.16.0.1/a",
    "http://169.254.1.1/a",
    "http://[::1]/a",
  ])
    assert.throws(() => normalizeArticleUrl(url), Error, url);
});
test("descriptive statistics are computed from the actual supplied body", () => {
  const stats = getArticleFeatures("THIS is a test! Is it useful?");
  assert.equal(stats.wordCount, 7);
  assert.equal(stats.sentenceCount, 2);
  assert.equal(stats.averageSentenceLength, 3.5);
  assert.equal(stats.exclamationCount, 1);
  assert.equal(stats.questionCount, 1);
  assert.equal(stats.uppercaseWordRatio, 1 / 7);
  assert.equal(getArticleFeatures("").wordCount, 0);
  assert.equal(getArticleFeatures("").averageSentenceLength, 0);
});
test("sentence estimation is explicit and handles multiple paragraphs", () => {
  assert.deepEqual(getSentences("One sentence. Another one?\n\nLast one!"), [
    "One sentence.",
    "Another one?",
    "Last one!",
  ]);
  assert.deepEqual(getSentences(""), []);
});
test("Reuters transformation removes a leading dateline, not interior mentions", () => {
  assert.equal(
    stripReutersDateline("WASHINGTON (Reuters) - A supplied sentence."),
    "A supplied sentence.",
  );
  assert.equal(stripReutersDateline("(Reuters) — Another sentence."), "Another sentence.");
  assert.equal(
    stripReutersDateline("The article discusses Reuters reporting."),
    "The article discusses Reuters reporting.",
  );
  assert.match(stripReutersDateline(syntheticLabArticle.body), /^This is a synthetic/);
});
test("all bundled article records are explicitly synthetic, never genuine ISOT records", () => {
  assert.equal(demoArticles.length, 3);
  assert.equal(demoArticles.filter((article) => article.provenance === "benchmark").length, 0);
  for (const article of demoArticles) {
    assert.equal(article.provenance, "synthetic");
    assert.equal(article.url, null);
    assert.equal(article.datasetId, undefined);
    assert.match(article.body, /synthetic/i);
    assert.equal(validateArticle(article.headline, article.body), null);
  }
});
test("every illustrative report carries synthetic provenance and three fixed model outputs", () => {
  for (const report of demoAnalyses) {
    assert.equal(report.isDemo, true);
    assert.equal(report.article.provenance, "synthetic");
    assert.equal(report.predictions.length, 3);
    assert.equal(new Set(report.predictions.map((prediction) => prediction.modelId)).size, 3);
    assert.equal(
      report.truncation?.originalWords,
      getArticleFeatures(report.article.body).wordCount,
    );
    assert.match(report.attention!.note!, /not model-generated/);
    assert.equal(
      Number(
        report.attention!.sentences.reduce((sum, sentence) => sum + sentence.weight, 0).toFixed(5),
      ),
      1,
    );
    for (const sentence of report.attention!.sentences)
      assert.equal(
        Number(sentence.words.reduce((sum, word) => sum + word.weight, 0).toFixed(5)),
        1,
      );
  }
});
test("retains all supplied ISOT split counts, accuracy, and rounded AUC", () => {
  assert.equal(
    researchMetrics.trainingArticles +
      researchMetrics.validationArticles +
      researchMetrics.testArticles,
    39105,
  );
  assert.equal(researchMetrics.trainingArticles, 27373);
  assert.equal(researchMetrics.validationArticles, 5866);
  assert.equal(researchMetrics.testArticles, 5866);
  assert.deepEqual(
    researchMetrics.models.map((model) => model.accuracy),
    [99.06, 99.86, 99.93],
  );
  assert.deepEqual(
    researchMetrics.models.map((model) => model.rocAuc),
    [0.9996, 0.9998, 1],
  );
  assert.equal(researchMetrics.models[2].aucRounded, true);
});
test("external coverage links encode the headline and do not invent results", () => {
  const links = relatedCoverage("A headline & a question?");
  assert.equal(links.length, 3);
  for (const link of links) {
    const url = new URL(link.url);
    assert.equal(url.protocol, "https:");
    assert.match(url.search, /A%20headline%20%26%20a%20question%3F/);
  }
});
test("modified benchmark text cannot retain genuine-record provenance or a reference label", () => {
  const original = {
    ...demoArticles[0],
    provenance: "benchmark" as const,
    datasetId: "test-reference-001",
    datasetLabel: 1 as const,
  };
  const modified = createModifiedArticle(original, {
    headline: original.headline,
    body: "An edited passage.",
    publisher: null,
  });
  assert.equal(modified.provenance, "manual");
  assert.equal(modified.datasetId, undefined);
  assert.equal(modified.datasetLabel, undefined);
  assert.equal(modified.demoReportId, undefined);
  assert.equal(modified.derivedFromDatasetId, original.datasetId);
  assert.equal(original.datasetId, "test-reference-001");
  const synthetic = createModifiedArticle(demoArticles[0], {
    headline: "Edited synthetic example",
    body: "A fictional passage.",
    publisher: null,
  });
  assert.equal(synthetic.provenance, "synthetic");
});
