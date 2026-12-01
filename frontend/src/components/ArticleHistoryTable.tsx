import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, FileText, Trash2 } from "lucide-react";
import { useWorkspace } from "../app/providers";
import { formatDate } from "../lib/utils";
import type { Analysis } from "../types";
import { PredictionBadge } from "./shared";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

export function ArticleHistoryTable({ analyses }: { analyses: Analysis[] }) {
  const { mode, hideDemo, notify } = useWorkspace();
  const [selected, setSelected] = useState<Analysis | null>(null);
  return (
    <>
      <div className="table-scroll">
        <table className="article-history-table">
          <thead>
            <tr>
              <th>Article / investigation</th>
              <th>Created</th>
              <th>Primary model label</th>
              <th>Raw score</th>
              <th>
                <span className="sr-only">Report actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {analyses.map((analysis) => {
              const primary = analysis.predictions.find(
                (prediction) => prediction.modelId === analysis.primaryModel,
              );
              return (
                <tr key={analysis.id}>
                  <td>
                    <Link to={`/app/report/${analysis.id}`} className="history-article">
                      <span className="history-article-icon">
                        <FileText size={19} strokeWidth={1.4} />
                      </span>
                      <span>
                        <strong>{analysis.article.headline}</strong>
                        <small>
                          {analysis.isDemo
                            ? "Synthetic walkthrough"
                            : analysis.article.provenance === "benchmark"
                              ? `ISOT record · ${analysis.article.datasetId}`
                              : analysis.article.publisher || "Publisher not supplied"}
                        </small>
                      </span>
                    </Link>
                  </td>
                  <td>{formatDate(analysis.createdAt)}</td>
                  <td>
                    {analysis.status === "completed" ? (
                      <PredictionBadge label={primary?.label} />
                    ) : (
                      <span className="status-badge status-neutral">{analysis.status}</span>
                    )}
                  </td>
                  <td className="mono">
                    {primary?.rawScore != null ? primary.rawScore.toFixed(4) : "—"}
                  </td>
                  <td>
                    <div className="table-actions">
                      <Button asChild variant="ghost" size="icon">
                        <Link
                          to={`/app/report/${analysis.id}`}
                          aria-label={`Open investigation: ${analysis.article.headline}`}
                        >
                          <ArrowUpRight size={17} />
                        </Link>
                      </Button>
                      {mode === "demo" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove example from session history: ${analysis.article.headline}`}
                          onClick={() => setSelected(analysis)}
                        >
                          <Trash2 size={15} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <div className="dialog-icon">
            <Trash2 size={22} />
          </div>
          <DialogTitle className="dialog-title">Remove from demo history?</DialogTitle>
          <DialogDescription className="dialog-description">
            This only hides the walkthrough from history in your current session. It remains
            available in the article library. Restore the history in Settings.
          </DialogDescription>
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selected) hideDemo(selected.id);
                setSelected(null);
                notify("Example hidden from session history. The article remains in the library.");
              }}
            >
              Remove example
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
