import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  ExternalLink,
  Globe2,
  Info,
  Link2,
  LoaderCircle,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { useDemoArticles, useWorkspace } from "../app/providers";
import { api, apiConfigured } from "../services/api";
import { getArticleFeatures, normalizeArticleUrl, validateArticle } from "../lib/articles";
import { formatDate } from "../lib/utils";
import { findDemoArticle } from "../data/articles";
import type { Article } from "../types";
import { ArticleLibrary } from "./ArticleLibrary";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { SyntheticLabel } from "./shared";

type InputMethod = "url" | "text" | "examples" | "search";

export function ArticleInvestigator({ compact = false }: { compact?: boolean }) {
  const [params] = useSearchParams();
  const exampleId = params.get("example");
  const initialMethod = params.get("method");
  const [method, setMethod] = useState<InputMethod>(
    initialMethod === "examples" ? "examples" : "url",
  );
  const [url, setUrl] = useState("");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [publisher, setPublisher] = useState("");
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<Article | null>(null);
  const [error, setError] = useState("");
  const [englishConfirmed, setEnglishConfirmed] = useState(false);
  const { mode } = useWorkspace();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const localExample = findDemoArticle(exampleId);
  const library = useDemoArticles(Boolean(exampleId) && !localExample);
  const canUseApi = mode === "live" && apiConfigured;
  const extraction = useMutation({
    mutationFn: api.extractArticle,
    onSuccess: (article) => {
      setPreview(article);
      setEnglishConfirmed(false);
    },
  });
  const news = useMutation({ mutationFn: api.searchNews });
  const analysis = useMutation({
    mutationFn: () =>
      api.analyzeArticle({
        article: preview!,
        models: ["tfidf-lr", "ehcan-text", "ehcan-full"],
        includeAttention: true,
        englishConfirmed,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["live", "article-analyses"] });
      navigate(`/app/report/${result.id}`);
    },
  });

  useEffect(() => {
    if (!exampleId) return;
    const article = localExample || library.data?.find((item) => item.id === exampleId);
    if (article) {
      setPreview(article);
      setMethod("examples");
    } else if (library.isError) {
      setError(library.error.message);
    } else if (library.isSuccess) {
      setError(
        "This article example could not be found. Choose an available walkthrough from the library.",
      );
    }
  }, [exampleId, localExample, library.data, library.isError, library.isSuccess, library.error]);

  useEffect(() => {
    if (
      !exampleId &&
      initialMethod &&
      ["url", "text", "examples", "search"].includes(initialMethod)
    ) {
      setMethod(initialMethod as InputMethod);
      setPreview(null);
      setError("");
    }
  }, [initialMethod, exampleId]);

  function changeMethod(value: string) {
    setMethod(value as InputMethod);
    setError("");
    extraction.reset();
    news.reset();
    analysis.reset();
  }
  function chooseArticle(article: Article) {
    setPreview(article);
    setEnglishConfirmed(false);
    setError("");
  }
  function submitUrl(event?: FormEvent, selectedUrl?: string) {
    event?.preventDefault();
    setError("");
    extraction.reset();
    try {
      const normalized = normalizeArticleUrl(selectedUrl || url);
      setUrl(normalized);
      if (!canUseApi) {
        setError(
          "Live article extraction isn’t connected in demonstration mode. Paste the headline and body instead, or explore a synthetic walkthrough. No article has been retrieved.",
        );
        return;
      }
      extraction.mutate(normalized);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the article URL.");
    }
  }
  function previewManual(event: FormEvent) {
    event.preventDefault();
    const issue = validateArticle(headline, body);
    if (issue) {
      setError(issue);
      return;
    }
    setError("");
    setPreview({
      headline: headline.trim(),
      body: body.trim(),
      publisher: publisher.trim() || null,
      publishedAt: null,
      url: null,
      provenance: "manual",
    });
    setEnglishConfirmed(false);
  }
  function run() {
    if (!preview) return;
    if (preview.demoReportId) {
      navigate(`/app/report/${preview.demoReportId}`);
      return;
    }
    if (canUseApi && englishConfirmed) analysis.mutate();
  }

  if (preview)
    return (
      <div className={`article-input-card article-preview ${compact ? "input-compact" : ""}`}>
        <div className="preview-step-row">
          <button
            onClick={() => {
              setPreview(null);
              analysis.reset();
            }}
            className="text-link"
          >
            <ArrowLeft size={14} />
            Back to input
          </button>
          <span>
            ARTICLE
            <ChevronRight size={11} />
            <strong>PREVIEW</strong>
            <ChevronRight size={11} />
            INVESTIGATION
          </span>
        </div>
        <div className="article-preview-content">
          {preview.provenance === "synthetic" ? (
            <SyntheticLabel>Fictional article · synthetic walkthrough</SyntheticLabel>
          ) : (
            <span className="subtle-tag">
              {preview.provenance === "extracted"
                ? "Retrieved by your connected service"
                : preview.provenance === "benchmark"
                  ? `ISOT test record · ${preview.datasetId}`
                  : "Manually supplied content"}
            </span>
          )}
          <h2>{preview.headline}</h2>
          <div className="article-source-line">
            <Globe2 size={14} />
            <span>{preview.publisher || "Publisher not supplied"}</span>
            <i />
            <span>
              {preview.publishedAt
                ? formatDate(preview.publishedAt)
                : "Publication date not supplied"}
            </span>
            <i />
            <span>{getArticleFeatures(preview.body).wordCount} words</span>
          </div>
          <div className="article-body-preview">
            {preview.body.slice(0, 600)}
            {preview.body.length > 600 && "…"}
          </div>
          <details className="full-preview-details">
            <summary>
              Review the complete article
              <ChevronRight size={14} />
            </summary>
            <div className="article-reading-text">
              {preview.body.split(/\n\s*\n/).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </details>
          {preview.url && (
            <a href={preview.url} target="_blank" rel="noreferrer" className="text-link">
              Open the source article
              <ExternalLink size={13} />
            </a>
          )}
          {preview.provenance === "synthetic" ? (
            <div className="inline-alert">
              <Info size={17} />
              <p>
                This is original fictional text, not genuine news or an ISOT record. Opening its
                report displays fixed, illustrative outputs. No extraction or inference is run.
              </p>
            </div>
          ) : !canUseApi ? (
            <div className="inline-alert warning">
              <Info size={17} />
              <div>
                <p>
                  Your article preview is ready. A connected FastAPI service is required for real
                  predictions; no result will be invented from this text.
                </p>
                <Link to="/app/report/demo-greenway" className="text-link">
                  Explore a separate synthetic report
                  <ArrowUpRight size={14} />
                </Link>
                <p className="example-data-disclaimer">
                  That example does not use or analyze your supplied article.
                </p>
              </div>
            </div>
          ) : (
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={englishConfirmed}
                onChange={(event) => setEnglishConfirmed(event.target.checked)}
              />
              <span>
                I confirm this is an English-language article, have the right to submit it, and
                understand that model labels are not factual verdicts.
              </span>
            </label>
          )}
          {analysis.isError && (
            <div className="inline-alert warning" role="alert">
              <Info size={17} />
              <p>{analysis.error.message}</p>
            </div>
          )}
        </div>
        <div className="article-preview-footer">
          <span>
            <ShieldCheck size={15} />
            You bring the judgment. We add context.
          </span>
          <Button
            onClick={run}
            disabled={
              analysis.isPending || (!preview.demoReportId && (!canUseApi || !englishConfirmed))
            }
          >
            {analysis.isPending ? (
              <>
                <LoaderCircle size={16} className="spin" />
                Waiting for the model service…
              </>
            ) : preview.demoReportId ? (
              <>
                Open illustrative report
                <ArrowRight size={16} />
              </>
            ) : (
              <>
                Analyze this article
                <ArrowRight size={16} />
              </>
            )}
          </Button>
        </div>
      </div>
    );

  const extractionError = error || extraction.error?.message;
  return (
    <div className={`article-input-card ${compact ? "input-compact" : ""}`}>
      <Tabs value={method} onValueChange={changeMethod} className="article-input-tabs">
        <TabsList>
          <TabsTrigger value="url">
            <Link2 size={16} />
            Article URL
          </TabsTrigger>
          <TabsTrigger value="text">
            <AlignLeft size={16} />
            Paste text
          </TabsTrigger>
          <TabsTrigger value="examples">
            <BookOpen size={16} />
            ISOT examples
          </TabsTrigger>
          <TabsTrigger value="search">
            <Search size={16} />
            News search<span className="optional-label">optional</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="url">
          <form onSubmit={submitUrl} className="article-url-form">
            <span className="url-globe">
              <Globe2 size={21} strokeWidth={1.4} />
            </span>
            <input
              type="url"
              aria-label="News article URL"
              placeholder="Paste a news article link to take a closer look…"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              required
              maxLength={2048}
            />
            <Button type="submit" disabled={extraction.isPending}>
              {extraction.isPending ? (
                <LoaderCircle size={16} className="spin" />
              ) : (
                <>
                  Preview article
                  <ArrowRight size={16} />
                </>
              )}
            </Button>
          </form>
          <p className="url-input-hint">Start with a link. Review the article. Then investigate.</p>
        </TabsContent>
        <TabsContent value="text">
          <form className="manual-article-form" onSubmit={previewManual}>
            <div className="field-group">
              <label htmlFor="article-headline">
                Article headline<span>Required</span>
              </label>
              <input
                id="article-headline"
                className="input"
                placeholder="What does the headline say?"
                value={headline}
                onChange={(event) => setHeadline(event.target.value)}
                maxLength={500}
                required
              />
            </div>
            <div className="field-group">
              <label htmlFor="article-body">
                Article body<span>{getArticleFeatures(body).wordCount} words</span>
              </label>
              <textarea
                id="article-body"
                className="textarea"
                rows={7}
                placeholder="Paste the full article here. Include the original wording, not a summary."
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={100000}
                required
              />
            </div>
            <div className="manual-form-bottom">
              <input
                className="input"
                aria-label="Publisher name, optional"
                placeholder="Publisher name (optional)"
                value={publisher}
                onChange={(event) => setPublisher(event.target.value)}
                maxLength={150}
              />
              <Button type="submit">
                Preview article
                <ArrowRight size={16} />
              </Button>
            </div>
            <p className="field-hint">
              Previewing manual text stays in your browser. No automatic language detection is
              claimed.
            </p>
          </form>
        </TabsContent>
        <TabsContent value="examples">
          <div className="input-library-wrap">
            <ArticleLibrary onSelect={chooseArticle} />
          </div>
        </TabsContent>
        <TabsContent value="search">
          <div className="news-search-panel">
            <p className="news-search-description">
              Discover current coverage through an optional, backend-proxied news service. Results
              are only shown when a real service returns them.
            </p>
            <form
              className="article-url-form"
              onSubmit={(event) => {
                event.preventDefault();
                setError("");
                if (!canUseApi) {
                  setError(
                    "Live news search isn’t connected. No headlines or search results have been generated. You can search external coverage below.",
                  );
                  return;
                }
                news.mutate(search.trim());
              }}
            >
              <Search size={20} />
              <input
                aria-label="Search news coverage"
                placeholder="Search a topic, event, or headline…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                required
                maxLength={300}
              />
              <Button type="submit" disabled={news.isPending}>
                {news.isPending ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <>
                    Search news
                    <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </form>
            {news.isError && (
              <p className="field-error" role="alert">
                {news.error.message}
              </p>
            )}
            {news.isSuccess && (
              <div className="news-results">
                {news.data.length ? (
                  news.data.map((result) => (
                    <button key={result.url} onClick={() => submitUrl(undefined, result.url)}>
                      <span>{result.publisher || "Publisher not supplied"}</span>
                      <strong>{result.headline}</strong>
                      <span>
                        Preview article
                        <ArrowRight size={13} />
                      </span>
                    </button>
                  ))
                ) : (
                  <p>No articles were returned by your news service. Try a different search.</p>
                )}
              </div>
            )}
            <a
              className="text-link external-news-search"
              href={`https://news.google.com/search?q=${encodeURIComponent(search || "latest news")}`}
              target="_blank"
              rel="noreferrer"
            >
              Search Google News externally
              <ArrowUpRight size={14} />
            </a>
            <span className="external-search-note">
              Opens another website. Not results generated by Veriscope.
            </span>
          </div>
        </TabsContent>
      </Tabs>
      {extractionError && (
        <div className="input-error-panel" role="alert">
          <Info size={17} />
          <div>
            <p>{extractionError}</p>
            <div>
              <button className="text-link" onClick={() => changeMethod("text")}>
                Paste the article instead
                <ArrowRight size={14} />
              </button>
              <button className="text-link" onClick={() => changeMethod("examples")}>
                Try a synthetic example
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="article-input-footnote">
        <span>
          <ShieldCheck size={14} />
          An investigation. Not an instant verdict.
        </span>
        <span>
          Preview before you analyze
          <Check size={13} />
        </span>
      </div>
    </div>
  );
}
