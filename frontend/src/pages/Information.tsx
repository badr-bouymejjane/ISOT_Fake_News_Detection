import { Link, useLocation } from "react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Eyebrow } from "../components/shared";
import { Button } from "../components/ui/button";

export function InformationPage() {
  const privacy = useLocation().pathname === "/privacy";
  const content = privacy
    ? [
        [
          "You choose what is submitted.",
          "Pasting text, previewing manually entered content, and exploring local text statistics happen in your browser. A live extraction request sends the submitted URL to the configured FastAPI service. Running an analysis sends the previewed headline, body, metadata, model selection, and English confirmation to that service.",
        ],
        [
          "Demonstrations are deliberately separate.",
          "The bundled articles are original, synthetic text. Labels, scores, attention weights, VADER values, and processing records in their reports are fixed illustrative fixtures. They are not actual predictions, genuine reporting, extracted web content, or ISOT test articles.",
        ],
        [
          "The connected backend controls retention.",
          "This frontend does not include a database, user authentication, or article storage. A future connected service determines its own access rules, logging, retention, and deletion policy. Review that policy before submitting sensitive or copyrighted material.",
        ],
        [
          "Minimal browser state.",
          "Workspace mode, hidden example-history rows, edited text, and query results remain in memory for the current session. We do not persist articles in local storage or include advertising trackers. Fonts and essential visual assets are served locally; deployment providers may maintain technical logs.",
        ],
        [
          "External searches are external.",
          "Links to Google News, Bing News, fact-check searches, academic publications, and dataset information open other websites. Their own privacy policies apply. Optional in-app news discovery requires a genuine backend-proxied provider; there are no fabricated search results.",
        ],
        [
          "Use the output responsibly.",
          "Only submit material you may lawfully use. Do not share a synthetic example as genuine news or a model label as a definitive factual verdict. Verify claims independently and consider the risk of false positives, false negatives, and publisher shortcuts.",
        ],
      ]
    : [
        [
          "Read critically. Share responsibly.",
          "Veriscope is a research-powered news intelligence and verification assistant for journalists, students, researchers, and ordinary news readers. It helps people investigate articles before trusting or sharing them, while keeping interpretation and judgment human.",
        ],
        [
          "One article. Several perspectives.",
          "The adapted eHCAN research architecture is evaluated on the ISOT Fake News Dataset. The product compares a TF-IDF + Logistic Regression baseline, eHCAN Text Only, and eHCAN Full with stylistic features and VADER sentiment.",
        ],
        [
          "Intelligence, not instant certainty.",
          "The labels 0 = Fake and 1 = Real are model classes learned from dataset labels. They do not independently establish whether an article’s claims are true. Raw scores are not calibrated truth probabilities; attention and sentiment do not provide factual proof.",
        ],
        [
          "Strong benchmarks deserve careful questions.",
          "The three models achieved high ISOT test-set performance. Reuters source bias, writing-style shortcuts, dataset shift, and processing limits still matter. The full evaluation and its limitations are visible in the product, not hidden in a footnote.",
        ],
        [
          "An academic prototype, honestly presented.",
          "The demonstration works without a backend and uses unmistakably synthetic articles. The production Python/FastAPI backend will be developed separately. No live extraction, search result, or new prediction is simulated in this frontend.",
        ],
      ];
  return (
    <div className="public-content site-container info-page">
      <div className="public-page-heading">
        <Eyebrow>
          {privacy ? "Clarity includes your data" : "The thinking behind Veriscope"}
        </Eyebrow>
        <h1>
          {privacy ? (
            <>
              A responsible tool.
              <br />
              <span>A transparent approach.</span>
            </>
          ) : (
            <>
              Better questions.
              <br />
              <span>Better-informed readers.</span>
            </>
          )}
        </h1>
        <p>
          {privacy
            ? "How the prototype handles content, and the responsibilities that come with article investigation."
            : "A little context before your next conclusion. Built to support careful reading—not replace it."}
        </p>
      </div>
      <div className="info-prose">
        {content.map(([title, description]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{description}</p>
          </section>
        ))}
        <Button asChild>
          <Link to={privacy ? "/methodology" : "/app"}>
            {privacy ? "Understand the methodology" : "Explore the workspace"}
            <ArrowRight size={15} />
          </Link>
        </Button>
      </div>
    </div>
  );
}
export function NotFoundPage() {
  return (
    <div className="not-found site-container">
      <Eyebrow>A small detour</Eyebrow>
      <span className="not-found-number">404</span>
      <h1>This page couldn’t be found.</h1>
      <p>Let’s get back to a clearer view of the news.</p>
      <div>
        <Button asChild>
          <Link to="/">
            Investigate an article
            <ArrowRight size={15} />
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/app/lab">
            Open the Research Lab
            <ArrowUpRight size={15} />
          </Link>
        </Button>
      </div>
    </div>
  );
}
