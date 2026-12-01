import { Link, useLocation } from "react-router";
import { ArrowRight, ArrowUpRight, FlaskConical, History, ShieldCheck } from "lucide-react";
import { ArticleInvestigator } from "../components/ArticleInvestigator";
import { ExampleCards } from "../components/ArticleLibrary";
import { Eyebrow } from "../components/shared";
import { useWorkspace } from "../app/providers";

export function InvestigationPage() {
  const { pathname } = useLocation();
  const { mode } = useWorkspace();
  return (
    <div className="investigation-home">
      <div className="investigation-page-top">
        <span className="overline">YOUR NEWS INTELLIGENCE WORKSPACE</span>
        <span className={`mode-indicator ${mode}`}>
          <span />
          {mode === "demo" ? "Synthetic demonstrations" : "Connected API mode"}
        </span>
      </div>
      <div className="investigation-heading">
        <Eyebrow>A little context goes a long way</Eyebrow>
        <h1>
          {pathname === "/app/new" ? (
            <>
              Every investigation
              <br />
              starts with a question.
            </>
          ) : (
            <>
              Question the headline.
              <br />
              <span>Explore the evidence.</span>
            </>
          )}
        </h1>
        <p>Bring an article. Explore the signals. Make up your own mind.</p>
      </div>
      <ArticleInvestigator compact />
      <div className="investigation-shortcuts">
        <Link to="/app/history">
          <History size={14} />
          Analysis history
          <ArrowUpRight size={12} />
        </Link>
        <Link to="/app/lab">
          <FlaskConical size={14} />
          Explore the Research Lab
          <ArrowUpRight size={12} />
        </Link>
      </div>
      <section className="investigation-examples">
        <div className="news-section-header">
          <div>
            <span className="overline">A HANDS-ON INTRODUCTION</span>
            <h2>A few stories to look into.</h2>
          </div>
          <Link className="text-link" to="/app/new?method=examples">
            Article library
            <ArrowRight size={14} />
          </Link>
        </div>
        <ExampleCards />
      </section>
      <p className="investigation-footnote">
        <ShieldCheck size={14} />
        Model labels reflect learned dataset patterns, not independently verified factual truth.
      </p>
    </div>
  );
}
