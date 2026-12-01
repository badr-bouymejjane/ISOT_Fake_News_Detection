import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Leaf,
  MoveUpRight,
  Radio,
} from "lucide-react";
import { useDemoArticles } from "../app/providers";
import { demoArticles } from "../data/articles";
import { getArticleFeatures } from "../lib/articles";
import type { Article } from "../types";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { EmptyState, ErrorState, LoadingState, SyntheticLabel } from "./shared";

export function ArticleCover({ index = 0 }: { index?: number }) {
  const Icon = [Leaf, BookOpen, Radio][index % 3];
  return (
    <div className={`article-cover cover-${index % 3}`} aria-hidden="true">
      <span className="cover-index">VS / 0{index + 1}</span>
      <div className="cover-orbit orbit-a" />
      <div className="cover-orbit orbit-b" />
      <div className="cover-graphic">
        <Icon size={45} strokeWidth={0.85} />
      </div>
      <div className="cover-lines">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <span className="cover-caption">A DIFFERENT WAY TO READ BETWEEN THE LINES.</span>
    </div>
  );
}

export function ExampleCards() {
  return (
    <div className="news-examples-grid">
      {demoArticles.map((article, index) => (
        <article className="news-example-card" key={article.id}>
          <ArticleCover index={index} />
          <div className="news-card-content">
            <div className="news-card-category">
              {article.category}
              <span>0{index + 1}</span>
            </div>
            <h3>
              <Link to={`/app/new?example=${article.id}`}>{article.headline}</Link>
            </h3>
            <div className="news-card-bottom">
              <SyntheticLabel />
              <Link
                className="article-card-arrow"
                to={`/app/new?example=${article.id}`}
                aria-label={`Preview synthetic example: ${article.headline}`}
              >
                <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function ArticleLibrary({
  onSelect,
  initialTab = "synthetic",
}: {
  onSelect: (article: Article) => void;
  initialTab?: "synthetic" | "benchmark";
}) {
  const query = useDemoArticles();
  const synthetic = query.data?.filter((article) => article.provenance === "synthetic") || [];
  const benchmark =
    query.data?.filter((article) => article.provenance === "benchmark" && article.datasetId) || [];
  return (
    <Tabs defaultValue={initialTab} className="article-library">
      <TabsList>
        <TabsTrigger value="synthetic">
          Synthetic walkthroughs<span className="tab-count">{synthetic.length}</span>
        </TabsTrigger>
        <TabsTrigger value="benchmark">
          ISOT test articles<span className="tab-count">{benchmark.length}</span>
        </TabsTrigger>
      </TabsList>
      {query.isPending ? (
        <LoadingState label="Loading the article library…" />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => query.refetch()} />
      ) : (
        <>
          <TabsContent value="synthetic">
            <p className="library-provenance">
              Original fictional text for exploring the product. These examples are not genuine news
              or ISOT dataset records.
            </p>
            <div className="library-list">
              {synthetic.map((article, index) => (
                <LibraryRow key={article.id || index} article={article} onSelect={onSelect} />
              ))}
            </div>
            {!synthetic.length && (
              <EmptyState
                title="No synthetic walkthroughs returned."
                description="Switch to demonstration mode to explore the bundled examples."
                action={false}
              />
            )}
          </TabsContent>
          <TabsContent value="benchmark">
            {benchmark.length ? (
              <>
                <p className="library-provenance">
                  Benchmark records supplied by the connected service. Dataset labels describe the
                  ISOT classes, not independently established factual truth.
                </p>
                <div className="library-list">
                  {benchmark.map((article, index) => (
                    <LibraryRow
                      key={article.datasetId || index}
                      article={article}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="benchmark-empty">
                <div className="empty-icon">
                  <BookOpen size={27} strokeWidth={1.4} />
                </div>
                <h3>Real benchmark records belong here.</h3>
                <p>
                  The genuine ISOT test corpus is not bundled with this frontend. Connect your
                  FastAPI demo endpoint to review known test articles with their dataset IDs and
                  reference labels.
                </p>
                <p className="library-fineprint">We never relabel synthetic text as ISOT data.</p>
                <a
                  className="text-link"
                  href="https://www.kaggle.com/datasets/clmentbisaillon/fake-and-real-news-dataset"
                  target="_blank"
                  rel="noreferrer"
                >
                  Explore the dataset
                  <ArrowUpRight size={14} />
                </a>
              </div>
            )}
          </TabsContent>
        </>
      )}
    </Tabs>
  );
}

function LibraryRow({
  article,
  onSelect,
}: {
  article: Article;
  onSelect: (article: Article) => void;
}) {
  return (
    <div className="library-row">
      <div className="library-file-icon">
        <FileText size={21} strokeWidth={1.4} />
      </div>
      <div>
        <span className="overline">
          {article.provenance === "benchmark"
            ? `ISOT · ${article.datasetId}`
            : "SYNTHETIC EXAMPLE · NOT GENUINE NEWS"}
        </span>
        <h3>{article.headline}</h3>
        <p>
          {getArticleFeatures(article.body).wordCount} words ·{" "}
          {article.publisher || "Publisher not supplied"}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onSelect(article)}
        aria-label={`Preview ${article.headline}`}
      >
        <ArrowRight size={18} />
      </Button>
    </div>
  );
}
