import { useState } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileJson2,
  FileText,
  Globe2,
  Info,
  Layers3,
  LoaderCircle,
  Printer,
  ScanText,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useAnalysis } from "../app/providers";
import { getArticleFeatures, labelName, modelNames, relatedCoverage } from "../lib/articles";
import { downloadFile, formatDate } from "../lib/utils";
import {
  DemoNotice,
  ErrorState,
  LoadingState,
  PredictionBadge,
  SyntheticLabel,
} from "../components/shared";
import {
  ModelComparison,
  AttentionExplorer,
  SentimentPanel,
  SourceBiasNotice,
  StylisticPanel,
  TruncationPanel,
} from "../components/ResearchWidgets";
import { Button } from "../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { DropdownMenu, DropdownItem } from "../components/ui/dropdown-menu";

const responsibleNote =
  "Model classes (0 = Fake, 1 = Real) describe learned ISOT dataset patterns. Raw scores are not calibrated probabilities of factual truth. Source bias, distribution shift, and errors can affect all models. Verify claims with primary evidence and independent reporting.";

export function ArticleReportPage() {
  const { id = "" } = useParams();
  const query = useAnalysis(id);
  const [tab, setTab] = useState("investigation");
  const [search, setSearch] = useState("");
  if (query.isPending) return <LoadingState label="Opening the article investigation…" />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const analysis = query.data;
  const article = analysis.article;
  const primary = analysis.predictions.find(
    (prediction) => prediction.modelId === analysis.primaryModel,
  );
  const features = getArticleFeatures(article.body);
  const paragraphs = article.body.split(/\n\s*\n/);
  const matchingParagraphs = paragraphs.filter((paragraph) =>
    paragraph.toLowerCase().includes(search.toLowerCase()),
  );
  function exportReport(format: "json" | "text") {
    const sourceNotice = analysis.isDemo
      ? "SYNTHETIC DEMONSTRATION — NOT GENUINE NEWS OR ACTUAL INFERENCE.\n\n"
      : article.provenance === "synthetic"
        ? "SYNTHETIC ARTICLE — NOT GENUINE NEWS. Model output returned by the connected service.\n\n"
        : article.derivedFromDatasetId
          ? `MODIFIED RESEARCH TEXT — derived from ${article.derivedFromDatasetId}, not the original dataset record.\n\n`
          : "";
    const safety = `${sourceNotice}${responsibleNote}`;
    if (format === "json")
      downloadFile(
        `veriscope-${analysis.id}.json`,
        JSON.stringify({ ...analysis, responsibleUse: safety }, null, 2),
        "application/json",
      );
    else
      downloadFile(
        `veriscope-${analysis.id}.txt`,
        `VERISCOPE — ARTICLE INVESTIGATION\n${safety}\n\n${article.headline}\nPublisher: ${article.publisher || "Not supplied"}\nPublished: ${article.publishedAt || "Not supplied"}\nSource: ${article.url || "Not supplied"}\nProvenance: ${article.provenance}\n\nMODEL OUTPUTS\n${analysis.predictions.map((prediction) => `${modelNames[prediction.modelId]}: ${labelName(prediction.label)} (${prediction.label ?? "not returned"}), raw score ${prediction.rawScore ?? "not returned"} [${prediction.scoreType}]`).join("\n")}\n\nARTICLE CONTENT\n${article.body}\n\nPROCESSING COVERAGE\n${analysis.truncation ? JSON.stringify(analysis.truncation, null, 2) : "Not returned"}\n`,
      );
  }
  return (
    <div className="article-report">
      <div className="report-back-row">
        <Link to="/app/history" className="text-link">
          <ArrowLeft size={14} />
          Analysis history
        </Link>
        <span className="mono">INVESTIGATION / {analysis.id.toUpperCase()}</span>
      </div>
      <div className="article-report-kicker">
        {analysis.isDemo ? (
          <SyntheticLabel>Synthetic walkthrough · not genuine news</SyntheticLabel>
        ) : article.provenance === "synthetic" ? (
          <SyntheticLabel>Synthetic article · output from connected model service</SyntheticLabel>
        ) : (
          <span className="subtle-tag">
            {article.provenance === "benchmark"
              ? `ISOT test record · ${article.datasetId || "ID not supplied"}`
              : article.derivedFromDatasetId
                ? `Modified research version · based on ${article.derivedFromDatasetId}`
                : "ARTICLE INVESTIGATION"}
          </span>
        )}
        <DropdownMenu
          trigger={
            <Button variant="secondary" size="sm">
              <Download size={15} />
              Download report
              <ChevronDown size={13} />
            </Button>
          }
        >
          <DropdownItem onSelect={() => window.print()}>
            <Printer size={15} />
            Print / save as PDF
          </DropdownItem>
          <DropdownItem onSelect={() => exportReport("json")}>
            <FileJson2 size={15} />
            Download JSON
          </DropdownItem>
          <DropdownItem onSelect={() => exportReport("text")}>
            <FileText size={15} />
            Download text report
          </DropdownItem>
        </DropdownMenu>
      </div>
      <h1 className="article-report-headline">{article.headline}</h1>
      <div className="article-report-meta">
        <span>
          <Globe2 size={14} />
          {article.publisher || "Publisher not supplied"}
        </span>
        <i />
        <span>
          {article.publishedAt ? formatDate(article.publishedAt) : "Publication date not supplied"}
        </span>
        <i />
        <span>{features.wordCount} words</span>
        <i />
        <span>Report created {formatDate(analysis.createdAt)}</span>
      </div>
      {article.url && (
        <a
          className="text-link report-original-link"
          href={article.url}
          target="_blank"
          rel="noreferrer"
        >
          Read the original article
          <ArrowUpRight size={13} />
        </a>
      )}
      {analysis.isDemo && <DemoNotice />}
      {["queued", "processing"].includes(analysis.status) ? (
        <div className="research-panel report-waiting" role="status">
          <LoaderCircle size={31} className="spin" />
          <h2>
            {analysis.status === "queued"
              ? "Your investigation is queued."
              : "The service is analyzing the article."}
          </h2>
          <p>
            Actual server status: <strong>{analysis.status}</strong>. This report refreshes
            automatically when the service returns an update. No prediction or processing percentage
            has been invented.
          </p>
        </div>
      ) : analysis.status === "failed" ? (
        <ErrorState
          error={
            new Error(
              analysis.error ||
                "The model service reported a failed analysis. No assessment is available.",
            )
          }
        />
      ) : (
        <>
          <Tabs value={tab} onValueChange={setTab} className="article-report-tabs">
            <TabsList>
              <TabsTrigger value="investigation">
                <Search size={15} />
                Investigation
              </TabsTrigger>
              <TabsTrigger value="content">
                <FileText size={15} />
                Article content
              </TabsTrigger>
              <TabsTrigger value="models">
                <Layers3 size={15} />
                Model comparison
              </TabsTrigger>
              <TabsTrigger value="language">
                <ScanText size={15} />
                Attention & language
              </TabsTrigger>
            </TabsList>
            <TabsContent value="investigation">
              <div className="article-investigation-grid">
                <section className="report-editorial-content">
                  <span className="overline">START WITH WHAT’S ON THE PAGE</span>
                  <h2>The article, in context.</h2>
                  <p className="editorial-lede">{paragraphs[0]}</p>
                  {paragraphs.slice(1, 3).map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                  <button className="text-link" onClick={() => setTab("content")}>
                    Review the complete article
                    <ArrowRight size={15} />
                  </button>
                </section>
                <aside className="article-verdict-panel">
                  <span className="overline">MODEL ASSESSMENT, NOT FACTUAL VERIFICATION</span>
                  <span className="primary-model-name">{modelNames[analysis.primaryModel]}</span>
                  <div
                    className={`article-model-label ${primary?.label === 0 ? "label-fake" : ""}`}
                  >
                    {labelName(primary?.label)}
                  </div>
                  <p>
                    Predicted class:{" "}
                    <span className="mono">{primary?.label ?? "Not returned"}</span>
                  </p>
                  <div className="raw-score-block">
                    <span>Raw model score</span>
                    <strong className="mono">
                      {primary?.rawScore != null ? primary.rawScore.toFixed(4) : "Not returned"}
                    </strong>
                    <small>{primary?.scoreType || "Representation not returned"}</small>
                  </div>
                  <div className="verdict-responsibility">
                    <ShieldCheck size={17} />
                    <p>
                      This is a learned dataset classification—not a verified probability that the
                      article is true or false.
                    </p>
                  </div>
                  {analysis.isDemo && (
                    <p className="verdict-demo-note">
                      Fixed illustrative output. No model was run.
                    </p>
                  )}
                </aside>
              </div>
              <ModelComparison predictions={analysis.predictions} isDemo={analysis.isDemo} />
              <TruncationPanel info={analysis.truncation} isDemo={analysis.isDemo} />
              <div className="report-next-step">
                <ShieldCheck size={25} strokeWidth={1.4} />
                <div>
                  <h2>Three models can agree. All three can still be wrong.</h2>
                  <p>
                    Read primary sources. Look for corroboration. Consider the publication context
                    and the research limitations before deciding what to trust or share.
                  </p>
                  <button className="text-link" onClick={() => setTab("language")}>
                    Look at attention and language signals
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </TabsContent>
            <TabsContent value="content">
              <section className="research-panel complete-article">
                <div className="research-panel-heading">
                  <div>
                    <span className="overline">THE FULL SUPPLIED TEXT</span>
                    <h2>Read before you conclude.</h2>
                    <p>
                      {article.provenance === "synthetic"
                        ? "Entirely fictional article, created for this product walkthrough."
                        : article.provenance === "extracted"
                          ? "Content returned by the connected extraction service."
                          : "Content supplied for this investigation."}
                    </p>
                  </div>
                </div>
                <div className="article-content-search">
                  <div className="search-field">
                    <Search size={16} />
                    <input
                      aria-label="Search article paragraphs"
                      placeholder="Find a word or phrase in this article…"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </div>
                  <span>
                    {search
                      ? `${matchingParagraphs.length} matching paragraphs`
                      : `${paragraphs.length} paragraphs`}
                  </span>
                </div>
                <div className="article-reading-text report-full-text">
                  {matchingParagraphs.length ? (
                    matchingParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
                  ) : (
                    <p>No paragraphs match this search.</p>
                  )}
                </div>
              </section>
              <TruncationPanel info={analysis.truncation} isDemo={analysis.isDemo} />
            </TabsContent>
            <TabsContent value="models">
              <ModelComparison predictions={analysis.predictions} isDemo={analysis.isDemo} />
              <SourceBiasNotice />
            </TabsContent>
            <TabsContent value="language">
              <AttentionExplorer attention={analysis.attention} isDemo={analysis.isDemo} />
              <div className="article-language-grid">
                <StylisticPanel text={article.body} />
                <SentimentPanel sentiment={analysis.sentiment} isDemo={analysis.isDemo} />
              </div>
              <TruncationPanel info={analysis.truncation} isDemo={analysis.isDemo} />
            </TabsContent>
          </Tabs>
          <section className="independent-coverage">
            <div>
              <span className="overline">KEEP INVESTIGATING</span>
              <h2>Follow the evidence beyond this report.</h2>
              <p>These links open external searches—not retrieved or generated coverage.</p>
            </div>
            <div>
              {relatedCoverage(article.headline).map((link) => (
                <a href={link.url} key={link.label} target="_blank" rel="noreferrer">
                  {link.label}
                  <ArrowUpRight size={15} />
                </a>
              ))}
            </div>
          </section>
          <div className="report-responsible-footer">
            <ShieldCheck size={18} />
            <p>{responsibleNote}</p>
            <Link className="text-link" to="/app/insights">
              Research & limitations
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
