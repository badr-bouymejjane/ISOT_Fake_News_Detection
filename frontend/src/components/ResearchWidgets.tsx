import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  ChevronRight,
  Info,
  ScanText,
  ShieldCheck,
  TextCursorInput,
} from "lucide-react";
import { getArticleFeatures, labelName, modelNames } from "../lib/articles";
import type { AttentionData, ModelPrediction, TruncationInfo, VaderSentiment } from "../types";
import { PredictionBadge, SyntheticLabel } from "./shared";

export function ModelComparison({
  predictions,
  isDemo = false,
}: {
  predictions: ModelPrediction[];
  isDemo?: boolean;
}) {
  return (
    <section className="research-panel model-comparison">
      <div className="research-panel-heading">
        <div>
          <span className="overline">ONE ARTICLE. THREE PERSPECTIVES.</span>
          <h2>Compare the model outputs.</h2>
        </div>
        {isDemo && <SyntheticLabel>Illustrative outputs</SyntheticLabel>}
      </div>
      {isDemo && (
        <p className="local-demo-disclosure">
          These labels and scores are fixed UI examples, not predictions produced by the models.
        </p>
      )}
      <div className="table-scroll">
        <table className="article-model-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Prediction</th>
              <th>Raw score</th>
              <th>Score representation</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(modelNames).map(([id, name], index) => {
              const prediction = predictions.find((item) => item.modelId === id);
              return (
                <tr key={id}>
                  <td>
                    <span className={`model-key model-key-${index}`} />
                    <span>
                      <strong>{name}</strong>
                      <small>
                        {index === 0
                          ? "Conventional baseline"
                          : index === 1
                            ? "Text representation only"
                            : "Text + stylistic features + VADER"}
                      </small>
                    </span>
                  </td>
                  <td>
                    <PredictionBadge label={prediction?.label} />
                  </td>
                  <td className="mono">
                    {prediction?.rawScore != null ? prediction.rawScore.toFixed(4) : "Not returned"}
                  </td>
                  <td>{prediction?.scoreType || "Not returned"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="research-panel-note">
        <Info size={14} />
        <p>
          0 = Fake · 1 = Real. These are model classes, not factual findings. Different models can
          use different score scales; raw values are not directly comparable or verified
          probabilities.
        </p>
      </div>
    </section>
  );
}

export function AttentionExplorer({
  attention,
  isDemo = false,
}: {
  attention: AttentionData | null;
  isDemo?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [word, setWord] = useState<{ text: string; weight: number } | null>(null);
  const sentences = attention?.sentences || [];
  const current = sentences[Math.min(selected, Math.max(0, sentences.length - 1))];
  const sentenceMax = Math.max(...sentences.map((sentence) => sentence.weight), 0.00001);
  const wordMax = Math.max(...(current?.words || []).map((token) => token.weight), 0.00001);
  return (
    <section className="research-panel attention-panel">
      <div className="research-panel-heading">
        <div>
          <span className="overline">A LOOK AT THE MODEL’S FOCUS</span>
          <h2>Words, sentences, and attention.</h2>
          <p>Select a sentence to inspect its word-level weights.</p>
        </div>
        <ScanText size={22} strokeWidth={1.4} />
      </div>
      {isDemo && (
        <div className="local-demo-disclosure attention-disclosure">
          <Info size={15} />
          <p>
            <strong>Synthetic visualization only.</strong> All displayed attention weights are
            hand-authored interface examples—not model-generated explanations.
          </p>
        </div>
      )}
      {!sentences.length ? (
        <div className="output-unavailable">
          <ScanText size={27} strokeWidth={1.3} />
          <h3>Attention weights weren’t returned.</h3>
          <p>
            Sentence and word visualizations will appear only when the backend supplies them. No
            attention has been inferred from the text.
          </p>
        </div>
      ) : (
        <div className="attention-grid">
          <div className="sentence-attention">
            <div className="attention-column-heading">
              <span>SENTENCE-LEVEL</span>
              <span>RELATIVE WEIGHT</span>
            </div>
            {sentences.map((sentence, index) => (
              <button
                key={index}
                className={`sentence-row ${selected === index ? "selected" : ""}`}
                onClick={() => {
                  setSelected(index);
                  setWord(null);
                }}
                aria-pressed={selected === index}
              >
                <span className="sentence-number mono">{String(index + 1).padStart(2, "0")}</span>
                <span className="sentence-copy">
                  {sentence.text}
                  <span className="attention-bar">
                    <i style={{ width: `${(sentence.weight / sentenceMax) * 100}%` }} />
                  </span>
                </span>
                <span className="mono sentence-weight">
                  {sentence.weight.toFixed(3)}
                  <ChevronRight size={13} />
                </span>
              </button>
            ))}
          </div>
          <div className="word-attention">
            <div className="attention-column-heading">
              <span>WORD-LEVEL</span>
              <span>
                SENTENCE {String(Math.min(selected + 1, sentences.length)).padStart(2, "0")}
              </span>
            </div>
            <div className="word-heatmap">
              {current?.words.length ? (
                current.words.map((token, index) => (
                  <button
                    key={index}
                    style={{
                      backgroundColor: `rgba(145, 179, 104, ${0.1 + (token.weight / wordMax) * 0.47})`,
                    }}
                    onClick={() => setWord(token)}
                    aria-label={`${token.text}, relative attention weight ${token.weight.toFixed(4)}`}
                  >
                    {token.text}
                  </button>
                ))
              ) : (
                <p>Word-level weights were not returned for this sentence.</p>
              )}
            </div>
            <div className="attention-legend">
              <span>Less relative attention</span>
              <i />
              <span>More</span>
            </div>
            <p className="selected-token" aria-live="polite">
              {word ? (
                <>
                  Selected token: <strong>{word.text}</strong> · Weight{" "}
                  <span className="mono">{word.weight.toFixed(4)}</span>
                </>
              ) : (
                "Select a word to inspect its supplied attention weight."
              )}
            </p>
            <p className="attention-caution">
              Attention describes model focus. It is not evidence of truth, a causal explanation, or
              an assessment of an individual sentence.
            </p>
          </div>
        </div>
      )}
      {attention?.note && (
        <div className="research-panel-note">
          <Info size={14} />
          <p>{attention.note}</p>
        </div>
      )}
    </section>
  );
}

export function StylisticPanel({ text }: { text: string }) {
  const values = getArticleFeatures(text);
  return (
    <section className="research-panel stylistic-panel">
      <div className="research-panel-heading">
        <div>
          <span className="overline">HOW THE ARTICLE IS WRITTEN</span>
          <h2>Language, at a glance.</h2>
          <p>Descriptive counts calculated directly from the displayed body text.</p>
        </div>
      </div>
      <div className="article-feature-grid">
        {[
          ["Words", values.wordCount.toLocaleString(), "Word-like text units"],
          ["Sentences", values.sentenceCount.toLocaleString(), "Punctuation-based estimate"],
          ["Mean sentence length", values.averageSentenceLength.toFixed(1), "Words per sentence"],
          [
            "Uppercase words",
            `${(values.uppercaseWordRatio * 100).toFixed(1)}%`,
            "Words with 2+ letters",
          ],
          ["Exclamation marks", String(values.exclamationCount), "Character count"],
          ["Question marks", String(values.questionCount), "Character count"],
        ].map(([label, value, detail]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <div className="research-panel-note">
        <Info size={14} />
        <p>
          These local text statistics are not feature importance, not the exact training feature
          vector, and not an explanation of the classification.
        </p>
      </div>
    </section>
  );
}

export function SentimentPanel({
  sentiment,
  isDemo = false,
}: {
  sentiment: VaderSentiment | null;
  isDemo?: boolean;
}) {
  return (
    <section className="research-panel sentiment-panel">
      <div className="research-panel-heading">
        <div>
          <span className="overline">TONE ISN’T TRUTH</span>
          <h2>VADER sentiment.</h2>
          <p>Lexicon-based sentiment, not factual reliability.</p>
        </div>
      </div>
      {isDemo && (
        <p className="local-demo-disclosure">
          Illustrative sentiment values. VADER was not executed on this demo.
        </p>
      )}
      {sentiment ? (
        <div className="sentiment-content">
          <div className="sentiment-compound">
            <span>Compound score</span>
            <strong className="mono">
              {sentiment.compound > 0 ? "+" : ""}
              {sentiment.compound.toFixed(4)}
            </strong>
            <span className="subtle-tag">
              {sentiment.compound >= 0.05
                ? "Positive tone"
                : sentiment.compound <= -0.05
                  ? "Negative tone"
                  : "Neutral tone"}
            </span>
          </div>
          <div className="sentiment-scale">
            <i
              style={{
                left: `${Math.max(0, Math.min(100, ((sentiment.compound + 1) / 2) * 100))}%`,
              }}
            />
          </div>
          <div className="sentiment-scale-labels">
            <span>−1 Negative</span>
            <span>0</span>
            <span>+1 Positive</span>
          </div>
          <div
            className="sentiment-stacked-bar"
            aria-label={`Positive ${sentiment.positive * 100} percent, neutral ${sentiment.neutral * 100} percent, negative ${sentiment.negative * 100} percent`}
          >
            <span style={{ width: `${sentiment.positive * 100}%` }} />
            <span style={{ width: `${sentiment.neutral * 100}%` }} />
            <span style={{ width: `${sentiment.negative * 100}%` }} />
          </div>
          <div className="sentiment-values">
            {[
              ["Positive", sentiment.positive],
              ["Neutral", sentiment.neutral],
              ["Negative", sentiment.negative],
            ].map(([name, value]) => (
              <div key={name}>
                <span>{name}</span>
                <strong>{(Number(value) * 100).toFixed(1)}%</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="output-unavailable">
          <h3>No VADER values returned.</h3>
          <p>This frontend does not estimate sentiment or substitute invented values.</p>
        </div>
      )}
      <div className="research-panel-note">
        <Info size={14} />
        <p>
          Emotionally positive writing can be misleading; negative writing can be accurate.
          Sentiment alone cannot establish either.
        </p>
      </div>
    </section>
  );
}

export function TruncationPanel({
  info,
  isDemo = false,
}: {
  info: TruncationInfo | null;
  isDemo?: boolean;
}) {
  return (
    <section className="processing-coverage">
      <div className="processing-coverage-icon">
        <TextCursorInput size={22} strokeWidth={1.4} />
      </div>
      <div>
        <h3>
          {info
            ? info.applied
              ? "The model processed a truncated article."
              : isDemo
                ? "Illustrative coverage: no truncation."
                : "No truncation reported by the service."
            : "Processing coverage wasn’t returned."}
        </h3>
        <p>
          {info
            ? `${info.processedWords.toLocaleString()} of ${info.originalWords.toLocaleString()} words · ${info.processedSentences} of ${info.originalSentences} sentences in the supplied processing record.`
            : "Do not assume the model considered the full article. Token limits and processing counts must be supplied by the backend."}
        </p>
        {info?.note && <small>{info.note}</small>}
      </div>
      {info && (
        <span className="subtle-tag">
          {info.applied ? "Partial input" : "Full input in record"}
        </span>
      )}
    </section>
  );
}

export function SourceBiasNotice() {
  return (
    <div className="source-bias-notice" id="source-bias">
      <div className="bias-marker">!</div>
      <div>
        <span className="overline">THE BENCHMARK HAS A BLIND SPOT</span>
        <h3>The Reuters shortcut.</h3>
        <p>
          ISOT’s Real class is heavily associated with Reuters reporting. Publisher names,
          datelines, formatting, and writing style can become shortcuts for the label. A model may
          learn where an article looks like it came from—not whether its claims are factually
          correct.
        </p>
        <p>
          Deduplication does not remove this source confound. Removing “Reuters” alone does not
          eliminate every source cue. High ISOT accuracy is not evidence of equivalent performance
          on independent, current news.
        </p>
        <Link className="text-link" to="/app/lab">
          Investigate source cues in the Research Lab
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
