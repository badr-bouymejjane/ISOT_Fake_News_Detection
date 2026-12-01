import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowDownWideNarrow, Plus, Search, X } from "lucide-react";
import { useAnalyses, useWorkspace } from "../app/providers";
import { ArticleHistoryTable } from "../components/ArticleHistoryTable";
import {
  DemoNotice,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeading,
} from "../components/shared";
import { Button } from "../components/ui/button";
import { Select } from "../components/ui/select";

export function InvestigationsPage() {
  const { mode } = useWorkspace();
  const query = useAnalyses();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const data = useMemo(
    () =>
      (query.data || [])
        .filter((analysis) =>
          `${analysis.article.headline} ${analysis.article.publisher || ""}`
            .toLowerCase()
            .includes(search.toLowerCase()),
        )
        .filter(
          (analysis) =>
            filter === "all" ||
            String(
              analysis.predictions.find((item) => item.modelId === analysis.primaryModel)?.label,
            ) === filter ||
            analysis.status === filter,
        )
        .sort((a, b) =>
          sort === "title"
            ? a.article.headline.localeCompare(b.article.headline)
            : sort === "oldest"
              ? a.createdAt.localeCompare(b.createdAt)
              : b.createdAt.localeCompare(a.createdAt),
        ),
    [query.data, search, filter, sort],
  );
  return (
    <>
      <PageHeading
        eyebrow="A RECORD OF YOUR QUESTIONS"
        title="Analysis history"
        description="Revisit the articles, the signals, and the context."
        action={
          <Button asChild>
            <Link to="/app/new">
              <Plus size={16} />
              New investigation
            </Link>
          </Button>
        }
      />
      {mode === "demo" && <DemoNotice compact />}
      <section className="data-panel">
        <div className="table-toolbar">
          <div className="search-field">
            <Search size={16} />
            <input
              aria-label="Search article investigations"
              placeholder="Search articles or publishers…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button aria-label="Clear search" onClick={() => setSearch("")}>
                <X size={14} />
              </button>
            )}
          </div>
          <div className="table-toolbar-filters">
            <Select
              label="Filter by primary prediction"
              value={filter}
              onValueChange={setFilter}
              options={[
                { value: "all", label: "All model labels" },
                { value: "0", label: "Fake · class 0" },
                { value: "1", label: "Real · class 1" },
                { value: "processing", label: "Processing" },
                { value: "failed", label: "Failed" },
              ]}
            />
            <Select
              label="Sort investigations"
              value={sort}
              onValueChange={setSort}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "title", label: "Article A–Z" },
              ]}
            />
          </div>
        </div>
        {query.isPending ? (
          <LoadingState label="Loading article investigations…" />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={() => query.refetch()} />
        ) : !query.data?.length ? (
          <EmptyState />
        ) : !data.length ? (
          <div className="filter-empty">
            <Search size={25} />
            <h3>No matching investigations.</h3>
            <p>Try another headline or reset the prediction filter.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            <ArticleHistoryTable analyses={data} />
            <div className="panel-table-footer">
              <span>
                {data.length} investigation{data.length === 1 ? "" : "s"}
                {mode === "demo" && " · Synthetic demonstrations"}
              </span>
              <span>Model labels are not factual verdicts.</span>
            </div>
          </>
        )}
      </section>
    </>
  );
}
