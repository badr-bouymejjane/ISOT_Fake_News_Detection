import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, BookOpen, Database, Info, ShieldCheck } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useModelMetrics } from "../app/providers";
import { researchMetrics } from "../data/articles";
import type { ModelMetrics } from "../types";
import { ErrorState, Eyebrow, LoadingState, PageHeading } from "../components/shared";
import { SourceBiasNotice } from "../components/ResearchWidgets";

export function PerformancePage() {
  const query = useModelMetrics();
  return (
    <>
      <PageHeading
        eyebrow="RESEARCH, WITH THE FOOTNOTES"
        title="Strong results. Important context."
        description="The full ISOT benchmark picture—and why it is not a real-world guarantee."
      />
      {query.isPending ? (
        <LoadingState label="Loading ISOT model metrics…" />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => query.refetch()} />
      ) : (
        query.data && <PerformanceContent metrics={query.data} />
      )}
    </>
  );
}
export function PublicPerformancePage() {
  return (
    <div className="public-content site-container">
      <div className="public-page-heading">
        <Eyebrow>Transparency is part of the product</Eyebrow>
        <h1>
          Strong results.
          <br />
          <span>Important context.</span>
        </h1>
        <p>
          All three models perform strongly on ISOT. That is an encouraging benchmark result—not
          proof that a model can reliably verify the news you read today.
        </p>
      </div>
      <PerformanceContent metrics={researchMetrics} />
    </div>
  );
}
function PerformanceContent({ metrics }: { metrics: ModelMetrics }) {
  if (!Array.isArray(metrics.models) || metrics.models.length !== 3)
    return (
      <ErrorState
        error={new Error("The metrics response must include all three research models.")}
      />
    );
  const chart = metrics.models.map((model) => ({
    name:
      model.id === "tfidf-lr"
        ? "TF-IDF + LR"
        : model.id === "ehcan-text"
          ? "eHCAN Text"
          : "eHCAN Full",
    accuracy: model.accuracy,
  }));
  return (
    <div className="performance-content">
      <div className="benchmark-scope-banner">
        <Database size={21} strokeWidth={1.5} />
        <div>
          <strong>ISOT Fake News Dataset · held-out test evaluation</strong>
          <p>
            Accuracy and ROC-AUC below are actual supplied benchmark results on{" "}
            {metrics.testArticles.toLocaleString()} test articles. They do not establish equivalent
            performance on real-world news.
          </p>
        </div>
        <span className="subtle-tag">0 = Fake · 1 = Real</span>
      </div>
      <div className="dataset-number-grid">
        {[
          ["DEDUPLICATED ARTICLES", metrics.totalArticles],
          ["TRAINING ARTICLES", metrics.trainingArticles],
          ["VALIDATION ARTICLES", metrics.validationArticles],
          ["TEST ARTICLES", metrics.testArticles],
        ].map(([label, count]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{Number(count).toLocaleString()}</strong>
          </div>
        ))}
      </div>
      <div
        className="dataset-split-graphic"
        aria-label="Training 27,373 articles, validation 5,866, test 5,866"
      >
        <span style={{ flex: metrics.trainingArticles }} />
        <span style={{ flex: metrics.validationArticles }} />
        <span style={{ flex: metrics.testArticles }} />
      </div>
      <div className="dataset-split-labels">
        <span>
          <i />
          Training
        </span>
        <span>
          <i />
          Validation
        </span>
        <span>
          <i />
          Held-out test
        </span>
      </div>
      <div className="performance-main-grid">
        <section className="research-panel performance-table-panel">
          <div className="research-panel-heading">
            <div>
              <span className="overline">NO SELECTIVE REPORTING</span>
              <h2>The complete benchmark.</h2>
              <p>Same held-out ISOT test set. Three model configurations.</p>
            </div>
          </div>
          <div className="table-scroll">
            <table className="performance-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Accuracy</th>
                  <th>ROC-AUC</th>
                </tr>
              </thead>
              <tbody>
                {metrics.models.map((model, index) => (
                  <tr key={model.id}>
                    <td>
                      <span className={`model-key model-key-${index}`} />
                      <strong>{model.name}</strong>
                    </td>
                    <td className="mono">{model.accuracy.toFixed(2)}%</td>
                    <td className="mono">
                      {model.rocAuc.toFixed(4)}
                      {model.aucRounded && <small>rounded</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="research-panel-note">
            <Info size={14} />
            <p>
              The full model’s ROC-AUC is rounded to four decimal places. “1.0000” does not imply
              error-free classification, universal generalization, or calibrated truth
              probabilities.
            </p>
          </div>
        </section>
        <section className="research-panel performance-chart-panel">
          <div className="research-panel-heading">
            <div>
              <h2>Test accuracy, on a full scale.</h2>
              <p>0–100% axis · exact values in the table</p>
            </div>
          </div>
          <div
            className="isot-accuracy-chart"
            role="img"
            aria-label="ISOT test accuracy: TF-IDF Logistic Regression 99.06%, eHCAN Text Only 99.86%, eHCAN Full 99.93%."
          >
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chart} margin={{ top: 15, right: 18, left: -18, bottom: 10 }}>
                <CartesianGrid vertical={false} stroke="#E5EADF" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#626f67" }}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                  tick={{ fontSize: 10, fill: "#626f67" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#f0f5e9" }}
                  formatter={(value) => `${value}%`}
                  contentStyle={{ border: "1px solid #E1E5DF", borderRadius: 6, fontSize: 12 }}
                />
                <Bar
                  dataKey="accuracy"
                  name="Test accuracy"
                  fill="#365c45"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <SourceBiasNotice />
      <div className="performance-limitations-grid">
        <section className="research-panel">
          <div className="research-panel-heading">
            <div>
              <h2>What these metrics mean.</h2>
            </div>
          </div>
          <div className="metric-definition">
            <strong>Accuracy</strong>
            <p>
              The proportion of test articles whose predicted class matches the ISOT dataset label.
              A correct dataset label prediction is not independent verification of every claim.
            </p>
          </div>
          <div className="metric-definition">
            <strong>ROC-AUC</strong>
            <p>
              How well the model ranks the two dataset classes across decision thresholds. It is a
              ranking metric, not a probability that an article is factually true.
            </p>
          </div>
          <div className="metric-definition">
            <strong>Held-out test set</strong>
            <p>
              5,866 articles reserved for evaluation. It is separate from the training and
              validation splits, but still comes from the same underlying ISOT corpus.
            </p>
          </div>
        </section>
        <section className="performance-limitations">
          <ShieldCheck size={25} strokeWidth={1.4} />
          <h2>Where the benchmark stops.</h2>
          <ul>
            <li>Publisher and Reuters dateline cues can correlate with dataset labels.</li>
            <li>Deduplication does not, on its own, establish publisher-independent evaluation.</li>
            <li>Language, topics, events, and editorial styles change over time.</li>
            <li>Binary Fake/Real labels simplify complex claims and contexts.</li>
            <li>Attention and VADER sentiment are not evidence of factual truth.</li>
            <li>Processing limits can exclude parts of a long article.</li>
          </ul>
          <Link className="text-link" to="/app/lab">
            Explore the Research Lab
            <ArrowRight size={14} />
          </Link>
        </section>
      </div>
      <div className="architecture-reference">
        <BookOpen size={21} strokeWidth={1.4} />
        <div>
          <strong>Architecture inspiration—not the source of these ISOT results.</strong>
          <p>
            J. Alghamdi, Y. Lin, S. Luo. “Enhancing hierarchical attention networks with CNN and
            stylistic features for fake news detection.” <em>Expert Systems with Applications</em>,
            2024. Veriscope uses an adapted article-level architecture.
          </p>
        </div>
        <a href="https://doi.org/10.1016/j.eswa.2024.125024" target="_blank" rel="noreferrer">
          View publication
          <ArrowUpRight size={14} />
        </a>
      </div>
      <p className="metrics-provenance">
        Results supplied with this research project. The frontend does not retrain, re-evaluate, or
        independently audit the models.
      </p>
    </div>
  );
}
