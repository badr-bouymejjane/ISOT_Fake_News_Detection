import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FlaskConical,
  Layers3,
  ScanText,
  ShieldCheck,
} from "lucide-react";
import { ArticleInvestigator } from "../components/ArticleInvestigator";
import { ExampleCards } from "../components/ArticleLibrary";
import { Eyebrow } from "../components/shared";
import { Button } from "../components/ui/button";
import { researchMetrics } from "../data/articles";

export function ArticleHomePage() {
  return (
    <div className="news-home">
      <section className="news-hero site-container">
        <Eyebrow>Research-powered news intelligence</Eyebrow>
        <h1>
          Question the headline.
          <br />
          <span>Explore the evidence.</span>
        </h1>
        <p className="news-hero-description">
          A little context before your next conclusion. Investigate news with
          <br className="desktop-break" /> machine learning, linguistic insights, and your own
          critical thinking.
        </p>
        <ArticleInvestigator />
        <div className="hero-afterword">
          <span className="live-dot" />
          <span>Built for curious minds. Designed for responsible reading.</span>
          <Link to="/methodology">
            How it works
            <ArrowUpRight size={12} />
          </Link>
        </div>
      </section>
      <section className="news-example-section site-container">
        <div className="news-section-header">
          <div>
            <div className="overline">A GOOD PLACE TO START</div>
            <h2>Follow your curiosity.</h2>
          </div>
          <Link to="/app/new?method=examples" className="text-link">
            Explore the article library
            <ArrowRight size={15} />
          </Link>
        </div>
        <ExampleCards />
        <p className="example-section-note">
          <BookOpen size={13} />
          Fictional articles, made for exploring. Never presented as genuine news or ISOT test
          records.
        </p>
      </section>
      <section className="news-principles site-container" id="how-it-works">
        <div className="news-principle-intro">
          <Eyebrow>A second pair of eyes</Eyebrow>
          <h2>
            More perspective.
            <br />
            Not another verdict.
          </h2>
        </div>
        <div>
          <Layers3 size={23} strokeWidth={1.4} />
          <h3>Three models. A wider view.</h3>
          <p>Compare a conventional baseline with text-only and feature-enhanced eHCAN models.</p>
        </div>
        <div>
          <ScanText size={23} strokeWidth={1.4} />
          <h3>Read between the lines.</h3>
          <p>
            Explore attention, writing style, and sentiment—without confusing patterns with proof.
          </p>
        </div>
        <div>
          <ShieldCheck size={23} strokeWidth={1.4} />
          <h3>Keep your judgment.</h3>
          <p>
            Check original evidence and independent coverage. The final interpretation stays with
            you.
          </p>
        </div>
      </section>
      <section className="news-research-band">
        <div className="site-container">
          <div>
            <Eyebrow light>Research, with the footnotes</Eyebrow>
            <h2>
              High benchmark scores.
              <br />
              <span>Higher standards for transparency.</span>
            </h2>
            <p>
              Evaluated on 5,866 ISOT test articles. These results describe a particular dataset—not
              guaranteed performance on the news you read today.
            </p>
            <Link to="/research" className="text-link">
              See the complete research picture
              <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="research-score-list">
            {researchMetrics.models.map((model, index) => (
              <div key={model.id}>
                <span className="research-score-index">0{index + 1}</span>
                <div>
                  <strong>
                    {model.id === "tfidf-lr"
                      ? "TF-IDF + Logistic Regression"
                      : model.id === "ehcan-text"
                        ? "eHCAN Text Only"
                        : "eHCAN Full"}
                  </strong>
                  <span>
                    {index === 2
                      ? "Stylistic features + VADER"
                      : index === 1
                        ? "Hierarchical text architecture"
                        : "Conventional baseline"}
                  </span>
                </div>
                <strong>
                  {model.accuracy.toFixed(2)}
                  <small>%</small>
                </strong>
              </div>
            ))}
            <p>
              ISOT held-out test accuracy · Source bias matters.{" "}
              <Link to="/research#source-bias">
                Here’s why
                <ArrowRight size={12} />
              </Link>
            </p>
          </div>
        </div>
      </section>
      <section className="news-lab-teaser site-container">
        <div className="lab-teaser-icon">
          <FlaskConical size={31} strokeWidth={1.3} />
        </div>
        <div>
          <span className="overline">FOR THE QUESTION BEHIND THE QUESTION</span>
          <h2>What is the model really learning?</h2>
          <p>
            Explore publisher cues, edit article text, and investigate the limits of the benchmark
            in the Research Lab.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/app/lab">
            Enter the Research Lab
            <ArrowUpRight size={16} />
          </Link>
        </Button>
      </section>
    </div>
  );
}
