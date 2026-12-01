import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  FlaskConical,
  Info,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkspace } from "../app/providers";
import { demoAnalyses, demoArticles, syntheticLabArticle } from "../data/articles";
import { api, apiConfigured } from "../services/api";
import {
  createModifiedArticle,
  getArticleFeatures,
  stripReutersDateline,
  validateArticle,
} from "../lib/articles";
import type { Article } from "../types";
import { ArticleLibrary } from "../components/ArticleLibrary";
import { ResearchTransformPanel } from "../components/ResearchTransformPanel";
import { ModelComparison, SourceBiasNotice, StylisticPanel } from "../components/ResearchWidgets";
import { PageHeading, SyntheticLabel } from "../components/shared";
import { Button } from "../components/ui/button";
import { Select } from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";

export function ResearchLabPage() {
  const { mode } = useWorkspace();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [tab, setTab] = useState("models");
  const [reportId, setReportId] = useState(demoAnalyses[0].id);
  const report = demoAnalyses.find((item) => item.id === reportId)!;
  const [original, setOriginal] = useState<Article>(syntheticLabArticle);
  const [draft, setDraft] = useState(original.body);
  const [headline, setHeadline] = useState(original.headline);
  const [publisher, setPublisher] = useState(original.publisher || "");
  const [removePublisher, setRemovePublisher] = useState(false);
  const [removeDateline, setRemoveDateline] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [explorer, setExplorer] = useState(demoArticles[0].body);
  const modified = createModifiedArticle(original, {
    headline,
    publisher: removePublisher ? null : publisher || null,
    body: removeDateline ? stripReutersDateline(draft) : draft,
  });
  const originalFeatures = getArticleFeatures(original.body);
  const modifiedFeatures = getArticleFeatures(modified.body);
  const valid =
    !validateArticle(original.headline, original.body) &&
    !validateArticle(modified.headline, modified.body);
  const canRun = mode === "live" && apiConfigured && confirmed && valid;
  const comparison = useMutation({
    mutationFn: () =>
      Promise.all(
        [original, modified].map((article) =>
          api.analyzeArticle({
            article: { ...article, demoReportId: undefined },
            models: ["tfidf-lr", "ehcan-text", "ehcan-full"],
            includeAttention: true,
            englishConfirmed: confirmed,
          }),
        ),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: ["live", "article-analyses"] }),
  });
  function chooseOriginal(article: Article) {
    if (comparison.isPending) return;
    setOriginal(article);
    setDraft(article.body);
    setHeadline(article.headline);
    setPublisher(article.publisher || "");
    setRemovePublisher(false);
    setRemoveDateline(false);
    setConfirmed(false);
    comparison.reset();
  }
  function edit() {
    comparison.reset();
    setConfirmed(false);
  }

  return (
    <div className="research-lab">
      <PageHeading
        eyebrow="A WORKSPACE FOR BETTER QUESTIONS"
        title="What is the model really learning?"
        description="Compare models, probe source cues, and explore the boundaries of the benchmark."
        action={
          <span className="lab-header-badge">
            <FlaskConical size={15} />
            Research Lab
          </span>
        }
      />
      <div className="lab-purpose-note">
        <Info size={17} />
        <p>
          Local text experiments are fully interactive. Prediction changes require actual model
          inference; this demo never simulates a successful experiment.
        </p>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="lab-tabs">
        <TabsList>
          <TabsTrigger value="models">Compare models</TabsTrigger>
          <TabsTrigger value="experiments">Article experiments</TabsTrigger>
          <TabsTrigger value="features">Stylistic explorer</TabsTrigger>
          <TabsTrigger value="benchmark">ISOT library</TabsTrigger>
        </TabsList>
        <TabsContent value="models">
          <div className="lab-selection-row">
            <div>
              <label className="field-label">Choose a synthetic walkthrough</label>
              <Select
                label="Choose model comparison example"
                value={reportId}
                onValueChange={setReportId}
                options={demoAnalyses.map((analysis, index) => ({
                  value: analysis.id,
                  label: `Example 0${index + 1} · ${analysis.article.category}`,
                }))}
              />
            </div>
            <Link className="text-link" to={`/app/report/${reportId}`}>
              Open the full report
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="lab-selected-article">
            <SyntheticLabel>Fictional article · not genuine news</SyntheticLabel>
            <h2>{report.article.headline}</h2>
            <p>
              Compare fixed illustrative outputs. Example 02 intentionally demonstrates
              disagreement; it is not a measured experimental result.
            </p>
          </div>
          <ModelComparison predictions={report.predictions} isDemo />
          <SourceBiasNotice />
        </TabsContent>
        <TabsContent value="experiments">
          <div className="lab-experiment-header">
            <div>
              <span className="overline">CHANGE THE TEXT. QUESTION THE SHORTCUT.</span>
              <h2>One article. A different framing.</h2>
              <p>
                Inspect local text changes now. Run both versions against the connected service when
                your models are ready.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => chooseOriginal(syntheticLabArticle)}
            >
              <RotateCcw size={14} />
              Reset template
            </Button>
          </div>

          <ResearchTransformPanel
            key={`${original.provenance}:${original.datasetId ?? original.id ?? original.headline}`}
            text={draft}
            mode={mode}
            disabled={comparison.isPending}
            onApply={(transformedText) => {
              setDraft(transformedText);
              setRemoveDateline(false);
              edit();
            }}
          />
          <div className="lab-synthetic-note">
            {original.provenance === "synthetic" ? (
              <SyntheticLabel>Synthetic research material</SyntheticLabel>
            ) : (
              <span className="subtle-tag">ISOT record · {original.datasetId}</span>
            )}
            <span>
              The “Reuters” dateline in the default template is illustrative, not an attribution to
              Reuters.
            </span>
          </div>
          <div className="lab-transform-controls">
            <label>
              <input
                type="checkbox"
                checked={removePublisher}
                disabled={comparison.isPending}
                onChange={(event) => {
                  setRemovePublisher(event.target.checked);
                  edit();
                }}
              />
              <span>Remove publisher metadata</span>
            </label>
            <label>
              <input
                type="checkbox"
                checked={removeDateline}
                disabled={comparison.isPending}
                onChange={(event) => {
                  setRemoveDateline(event.target.checked);
                  edit();
                }}
              />
              <span>Remove leading Reuters dateline</span>
            </label>
          </div>
          <div className="lab-editors">
            <section>
              <div className="lab-editor-heading">
                <span>01 / ORIGINAL</span>
                <span>Reference text</span>
              </div>
              <div className="lab-original-headline">{original.headline}</div>
              <div className="lab-original-publisher">
                {original.publisher || "Publisher not supplied"}
              </div>
              <textarea
                aria-label="Original article body, read only"
                className="textarea"
                rows={13}
                readOnly
                value={original.body}
              />
            </section>
            <section>
              <div className="lab-editor-heading">
                <span>02 / MODIFIED</span>
                <span>Editable version</span>
              </div>
              <input
                className="input"
                aria-label="Modified article headline"
                value={headline}
                disabled={comparison.isPending}
                onChange={(event) => {
                  setHeadline(event.target.value);
                  edit();
                }}
                maxLength={500}
              />
              <input
                className="input publisher-edit"
                aria-label="Modified publisher metadata"
                value={removePublisher ? "" : publisher}
                disabled={removePublisher || comparison.isPending}
                placeholder="Publisher removed"
                onChange={(event) => {
                  setPublisher(event.target.value);
                  edit();
                }}
                maxLength={150}
              />
              <textarea
                className="textarea"
                aria-label="Modified article body"
                rows={13}
                value={modified.body}
                disabled={comparison.isPending}
                onChange={(event) => {
                  setDraft(event.target.value);
                  edit();
                }}
                maxLength={100000}
              />
            </section>
          </div>
          <div className="lab-local-comparison">
            <span>
              <strong>{originalFeatures.wordCount}</strong> →{" "}
              <strong>{modifiedFeatures.wordCount}</strong> words
            </span>
            <span>
              <strong>{originalFeatures.sentenceCount}</strong> →{" "}
              <strong>{modifiedFeatures.sentenceCount}</strong> sentences
            </span>
            <span>Publisher: {modified.publisher ? "retained / edited" : "removed"}</span>
            <span>
              Leading dateline:{" "}
              {stripReutersDateline(modified.body) !== modified.body ? "present" : "absent"}
            </span>
          </div>
          <div className="lab-run-panel">
            <div>
              <h3>Measure the change. Don’t assume it.</h3>
              <p>
                Editing publisher cues does not establish causation or prove that the remaining
                prediction is reliable. Only actual backend results can show whether a prediction
                changes.
              </p>
            </div>
            {mode === "live" && apiConfigured ? (
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                <span>
                  I confirm both texts are English and may be submitted to the configured service.
                </span>
              </label>
            ) : (
              <p className="lab-api-note">
                Model comparison is available when a FastAPI service is connected in Live API mode.
                Local editing and descriptive statistics need no connection.
              </p>
            )}
            <Button onClick={() => comparison.mutate()} disabled={!canRun || comparison.isPending}>
              {comparison.isPending ? (
                <LoaderCircle size={15} className="spin" />
              ) : (
                <FlaskConical size={15} />
              )}
              Run both versions
            </Button>
            {comparison.isError && (
              <p className="field-error" role="alert">
                {comparison.error.message} An incomplete or failed comparison is not shown as a
                successful result; any completed requests can be reviewed in history.
              </p>
            )}
          </div>
          {comparison.data && (
            <div className="lab-comparison-results">
              {comparison.data.map((result, index) => (
                <section key={result.id}>
                  <h3>
                    {index === 0 ? "Original" : "Modified"} · {result.status}
                  </h3>
                  {result.status === "completed" && (
                    <ModelComparison predictions={result.predictions} />
                  )}
                  <Link className="text-link" to={`/app/report/${result.id}`}>
                    Open actual service report
                    <ArrowUpRight size={14} />
                  </Link>
                </section>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="features">
          <div className="lab-experiment-header">
            <div>
              <span className="overline">OBSERVE THE TEXT, NOT A TRUTH SCORE</span>
              <h2>Explore the writing style.</h2>
              <p>
                Type, paste, or edit the synthetic sample. The descriptive statistics update
                locally.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setExplorer(demoArticles[0].body)}>
              <RotateCcw size={14} />
              Reset sample
            </Button>
          </div>
          <label className="field-label" htmlFor="stylistic-explorer">
            Article body
          </label>
          <textarea
            id="stylistic-explorer"
            className="textarea lab-feature-input"
            rows={9}
            value={explorer}
            onChange={(event) => setExplorer(event.target.value)}
            maxLength={100000}
          />
          <p className="field-hint">
            The initial text is synthetic. Counts are computed in your browser; no model
            classification or VADER calculation is performed here.
          </p>
          <StylisticPanel text={explorer} />
        </TabsContent>
        <TabsContent value="benchmark">
          <section className="research-panel lab-library-panel">
            <div className="research-panel-heading">
              <div>
                <span className="overline">KEEP THE DATASET DISTINCT FROM THE DEMO</span>
                <h2>Explore article records.</h2>
                <p>
                  Genuine ISOT test records need dataset identifiers and must come from the
                  connected backend.
                </p>
              </div>
            </div>
            <ArticleLibrary
              initialTab="benchmark"
              onSelect={(article) => {
                chooseOriginal(article);
                setTab("experiments");
              }}
            />
          </section>
        </TabsContent>
      </Tabs>
      <div className="lab-limitations-footer">
        <ShieldCheck size={20} />
        <p>
          Source cues, label construction, and dataset shift can produce misleadingly strong
          benchmark results.
        </p>
        <Link to="/app/insights" className="text-link">
          Review the full limitations
          <ArrowUpRight size={14} />
        </Link>
      </div>
    </div>
  );
}
