import { Link, useLocation } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  FileSearch,
  Globe2,
  Layers3,
  Network,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Eyebrow, PageHeading } from "../components/shared";
import { SourceBiasNotice } from "../components/ResearchWidgets";

export function ApproachPage() {
  const publicPage = !useLocation().pathname.startsWith("/app");
  return (
    <div className={publicPage ? "public-content site-container" : "approach-page"}>
      {publicPage ? (
        <div className="public-page-heading">
          <Eyebrow>The method behind the model</Eyebrow>
          <h1>
            Understand the signals.
            <br />
            <span>Keep asking questions.</span>
          </h1>
          <p>
            How Veriscope brings together article-level machine learning, linguistic analysis, and
            transparent limitations—without turning a model output into a factual verdict.
          </p>
        </div>
      ) : (
        <PageHeading
          eyebrow="THE METHOD BEHIND THE MODEL"
          title="Understand the signals."
          description="A transparent article-level research pipeline. A deliberately limited claim."
        />
      )}
      <section className="approach-intro">
        <div>
          <span className="overline">READ CRITICALLY. SHARE RESPONSIBLY.</span>
          <h2>
            A research assistant.
            <br />
            Not an arbiter of truth.
          </h2>
          <p>
            Veriscope assesses the headline and body of an English-language news article using three
            research models. The output is a learned Fake/Real dataset classification, alongside
            available attention, stylistic, sentiment, and processing information.
          </p>
        </div>
        <div className="approach-class-mapping">
          <span>THE LABEL MAPPING</span>
          <div>
            <strong>0</strong>
            <span>Fake</span>
          </div>
          <div>
            <strong>1</strong>
            <span>Real</span>
          </div>
          <small>Model classes—not verified factual verdicts.</small>
        </div>
      </section>
      <section className="approach-section">
        <div className="method-section-heading">
          <span className="section-number">01</span>
          <div>
            <h2>From article to investigation.</h2>
            <p>Preview the source before you run the model.</p>
          </div>
        </div>
        <div className="article-pipeline">
          {[
            {
              icon: Globe2,
              title: "Bring an article",
              description: "A URL, supplied text, or a documented dataset record.",
            },
            {
              icon: FileSearch,
              title: "Preview the content",
              description: "Review the headline, body, publisher, and available date.",
            },
            {
              icon: Braces,
              title: "Prepare the text",
              description: "Backend preprocessing and model-specific input limits.",
            },
            {
              icon: Network,
              title: "Compare three models",
              description: "TF-IDF baseline, eHCAN Text Only, and eHCAN Full.",
            },
            {
              icon: SlidersHorizontal,
              title: "Explore the signals",
              description: "Supplied attention, stylistic features, VADER, and truncation.",
            },
            {
              icon: ShieldCheck,
              title: "Verify independently",
              description: "Inspect primary evidence and related reporting.",
            },
          ].map(({ icon: Icon, title, description }, index) => (
            <div key={title}>
              <span className="pipeline-step-index">0{index + 1}</span>
              <Icon size={24} strokeWidth={1.35} />
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="approach-section">
        <div className="method-section-heading">
          <span className="section-number">02</span>
          <div>
            <h2>What’s inside the architecture?</h2>
            <p>Adapted eHCAN for individual articles, not a standalone fact-verification engine.</p>
          </div>
        </div>
        <div className="article-architecture-grid">
          {[
            [
              "BiGRU",
              "Context in both directions",
              "A bidirectional gated recurrent unit helps represent how words depend on their surrounding text. Reading a sequence in both directions adds language context—not access to external facts.",
            ],
            [
              "CNN",
              "Local language patterns",
              "Convolutional layers capture local phrase-level patterns that complement contextual text representations. These patterns can include writing style and dataset-specific cues.",
            ],
            [
              "Hierarchical attention",
              "Words to sentences to articles",
              "Attention combines information across levels of the article. When weights are returned, they can be inspected, but they are not causal explanations or evidence that a sentence is true.",
            ],
            [
              "Stylistic features + VADER",
              "Writing style and sentiment",
              "The full configuration augments text with stylistic features and VADER sentiment. Tone, capitalization, and sentence structure can describe writing, but do not independently establish factual accuracy.",
            ],
          ].map(([title, label, description], index) => (
            <article key={title}>
              <span className="architecture-letter">{String.fromCharCode(65 + index)}</span>
              <span className="overline">{label}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <SourceBiasNotice />
      <section className="approach-section">
        <div className="method-section-heading">
          <span className="section-number">03</span>
          <div>
            <h2>Clear about what isn’t available.</h2>
            <p>Missing evidence stays missing. It doesn’t become a visualization.</p>
          </div>
        </div>
        <div className="approach-boundaries">
          <div>
            <h3>What the production service must provide</h3>
            <ul>
              <li>Actual extraction results and available article metadata.</li>
              <li>Predicted labels and raw score representation for each model.</li>
              <li>Sentence- and word-level attention, if supported.</li>
              <li>VADER values and model processing / truncation counts.</li>
            </ul>
          </div>
          <div>
            <h3>What this frontend never fabricates</h3>
            <ul>
              <li>Live news search results or retrieved article content.</li>
              <li>Predictions for pasted, edited, or newly extracted articles.</li>
              <li>Attention explanations or sentiment values when absent.</li>
              <li>Confidence intervals or probabilities of factual truth.</li>
            </ul>
          </div>
        </div>
      </section>
      <div className="approach-evaluation">
        <div>
          <span className="overline">THE BENCHMARK IN CONTEXT</span>
          <h2>39,105 articles. Not the entire news ecosystem.</h2>
          <p>
            The deduplicated ISOT corpus contains 27,373 training, 5,866 validation, and 5,866 test
            articles. High performance on these labels does not establish performance on new
            publishers, current events, other languages, or adversarial writing.
          </p>
        </div>
        <Link className="text-link" to={publicPage ? "/research" : "/app/insights"}>
          Review every benchmark result
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <section className="architecture-reference">
        <BookOpen size={24} strokeWidth={1.3} />
        <div>
          <strong>Academic architecture inspiration</strong>
          <p>
            J. Alghamdi, Y. Lin, S. Luo. “Enhancing hierarchical attention networks with CNN and
            stylistic features for fake news detection.” <em>Expert Systems with Applications</em>,
            2024. This publication is an architecture reference; the ISOT evaluation shown in
            Veriscope belongs to the adapted research project.
          </p>
        </div>
        <a href="https://doi.org/10.1016/j.eswa.2024.125024" target="_blank" rel="noreferrer">
          View publication
          <ArrowUpRight size={14} />
        </a>
      </section>
    </div>
  );
}
