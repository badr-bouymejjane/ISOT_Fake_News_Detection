import { useState } from "react";
import { Link } from "react-router";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe2,
  Info,
  LoaderCircle,
  PlugZap,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { api, apiConfigured } from "../services/api";
import { useWorkspace } from "../app/providers";
import { PageHeading } from "../components/shared";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";

export function PreferencesPage() {
  const { mode, setMode, hiddenDemoIds, resetDemo, notify } = useWorkspace();
  const [open, setOpen] = useState(false);
  const test = useMutation({ mutationFn: api.getMetrics });
  return (
    <>
      <PageHeading
        eyebrow="A WORKSPACE WITH CLEAR BOUNDARIES"
        title="Workspace settings"
        description="Choose your data mode and prepare the future model connection."
      />
      <Tabs defaultValue="workspace" className="settings-tabs">
        <TabsList>
          <TabsTrigger value="workspace">
            <SlidersHorizontal size={16} />
            Workspace
          </TabsTrigger>
          <TabsTrigger value="connection">
            <PlugZap size={16} />
            FastAPI connection
          </TabsTrigger>
          <TabsTrigger value="responsibility">
            <ShieldCheck size={16} />
            Responsible use
          </TabsTrigger>
        </TabsList>
        <TabsContent value="workspace">
          <section className="settings-section data-panel">
            <div className="settings-section-heading">
              <span className="overline">DEMONSTRATION AND LIVE DATA STAY SEPARATE</span>
              <h2>Choose how you explore.</h2>
              <p>The entire synthetic demonstration works without a backend or account.</p>
            </div>
            <fieldset className="workspace-modes">
              <legend className="field-label">Data mode</legend>
              <label className={mode === "demo" ? "selected" : ""}>
                <input
                  type="radio"
                  name="data-mode"
                  checked={mode === "demo"}
                  onChange={() => setMode("demo")}
                />
                <span>
                  <strong>
                    <Database size={17} />
                    Demonstration workspace
                  </strong>
                  <p>
                    Three fictional articles with hand-authored report fixtures. Attention,
                    sentiment, scores, and model labels are illustrative—not inference results or
                    genuine ISOT records.
                  </p>
                </span>
              </label>
              <label className={mode === "live" ? "selected" : ""}>
                <input
                  type="radio"
                  name="data-mode"
                  checked={mode === "live"}
                  onChange={() => setMode("live")}
                />
                <span>
                  <strong>
                    <Globe2 size={17} />
                    Live API workspace
                  </strong>
                  <p>
                    Actual extraction, inference, metrics, and history from your configured FastAPI
                    service. Missing outputs remain unavailable; they are never filled with
                    demonstration predictions.
                  </p>
                </span>
              </label>
            </fieldset>
            <div className="settings-session-note">
              <Info size={16} />
              <p>
                Preferences and hidden example-history rows exist only in memory for this session.
                This frontend does not create user accounts or store articles in a database.
              </p>
            </div>
          </section>
          <section className="settings-section data-panel reset-demo-section">
            <div>
              <h3>Restore demonstration history</h3>
              <p>
                {hiddenDemoIds.size
                  ? `${hiddenDemoIds.size} synthetic walkthrough${hiddenDemoIds.size === 1 ? " is" : "s are"} hidden.`
                  : "All three walkthroughs are visible."}{" "}
                This never affects your connected API records.
              </p>
            </div>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              <RotateCcw size={15} />
              Restore examples
            </Button>
          </section>
        </TabsContent>
        <TabsContent value="connection">
          <section className="settings-section data-panel">
            <div className="settings-section-heading">
              <span className="overline">YOUR PRODUCTION BACKEND COMES LATER</span>
              <h2>Ready for FastAPI.</h2>
              <p>
                All HTTP calls are centralized in <code>src/services/api.ts</code>. No replacement
                backend has been created.
              </p>
            </div>
            <div className="connection-status">
              <span className="connection-status-icon">
                <PlugZap size={24} />
              </span>
              <div>
                <strong>
                  {apiConfigured ? "API base URL is configured" : "Demonstration mode needs no API"}
                </strong>
                <p>
                  {apiConfigured
                    ? "A value is present. Test the metrics endpoint to confirm connectivity."
                    : "When your Python service is ready, copy .env.example to .env.local, set VITE_API_BASE_URL, and restart this Vite app."}
                </p>
              </div>
              <span className="status-badge status-neutral">
                {apiConfigured ? "Configured" : "Optional"}
              </span>
            </div>
            <div className="environment-example">
              <span>OPTIONAL PUBLIC BASE URL</span>
              <code>VITE_API_BASE_URL=http://localhost:8000</code>
              <small>
                No /api suffix. Never place a private news-provider key in a VITE_ variable.
              </small>
            </div>
            <div className="connection-test">
              <Button
                variant="secondary"
                disabled={!apiConfigured || test.isPending}
                onClick={() => test.mutate()}
              >
                {test.isPending ? (
                  <LoaderCircle size={15} className="spin" />
                ) : (
                  <PlugZap size={15} />
                )}
                Test metrics endpoint
              </Button>
              <span>
                <code>GET /api/v1/model/metrics</code>
              </span>
            </div>
            {test.isSuccess && (
              <div className="inline-alert">
                <CheckCircle2 size={17} />
                <p>
                  The metrics endpoint responded. This confirms reachability, not article extraction
                  or model inference availability.
                </p>
              </div>
            )}
            {test.isError && (
              <div className="inline-alert warning" role="alert">
                <Info size={17} />
                <p>{test.error.message}</p>
              </div>
            )}
            <div className="api-endpoints">
              <h3>Prepared article endpoints</h3>
              {[
                ["POST", "/api/v1/articles/extract"],
                ["POST", "/api/v1/articles/analyze"],
                ["GET", "/api/v1/demo/articles"],
                ["GET", "/api/v1/model/metrics"],
                ["GET", "/api/v1/analyses"],
                ["GET", "/api/v1/analyses/:id"],
              ].map(([verb, path]) => (
                <div key={path}>
                  <span className={`http-verb ${verb.toLowerCase()}`}>{verb}</span>
                  <code>{path}</code>
                </div>
              ))}
            </div>
            <div className="settings-session-note">
              <Info size={17} />
              <p>
                Optional news discovery is prepared as a server-side proxy extension at{" "}
                <code>GET /api/v1/news/search?q=…</code>. It requires a real provider and backend
                implementation. No search results or extracted articles are synthesized. The server
                must enforce URL safety, access rules, input validation, and CORS.
              </p>
            </div>
          </section>
        </TabsContent>
        <TabsContent value="responsibility">
          <section className="settings-section data-panel">
            <div className="settings-section-heading">
              <ShieldCheck size={27} strokeWidth={1.4} />
              <span className="overline">READ CRITICALLY. SHARE RESPONSIBLY.</span>
              <h2>A model output is a starting point.</h2>
              <p>News intelligence should support better questions, not unjustified certainty.</p>
            </div>
            <div className="responsibility-list">
              {[
                [
                  "Fake and Real are dataset classes.",
                  "0 maps to Fake; 1 maps to Real. Neither class is an independently verified factual determination about an article or every claim it contains.",
                ],
                [
                  "Raw scores are not truth probabilities.",
                  "A decision function or sigmoid output may have different meanings across models. Do not compare raw scales as though they were calibrated confidence.",
                ],
                [
                  "Treat source shortcuts seriously.",
                  "ISOT’s Reuters association can make publisher and dateline patterns predictive of the label, without establishing real-world factual verification.",
                ],
                [
                  "Respect your data and its sources.",
                  "Only submit article text you are entitled to use. Live extraction sends the URL to your configured service; live analysis sends the previewed article. That backend controls retention and access.",
                ],
                [
                  "Verify beyond the interface.",
                  "Check primary evidence and independent reporting. Attention weights, emotional tone, and model agreement are not substitutes for verification.",
                ],
              ].map(([title, description], index) => (
                <div key={title}>
                  <span>0{index + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link className="text-link" to="/app/methodology">
              Read the complete methodology
              <ArrowRight size={15} />
            </Link>
          </section>
        </TabsContent>
      </Tabs>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <div className="dialog-icon">
            <RotateCcw size={22} />
          </div>
          <DialogTitle className="dialog-title">Restore the example history?</DialogTitle>
          <DialogDescription className="dialog-description">
            All three synthetic walkthroughs will reappear in this session’s analysis history. Live
            API data is not affected.
          </DialogDescription>
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                resetDemo();
                setOpen(false);
                notify("All three synthetic walkthroughs are visible in history again.");
              }}
            >
              Restore examples
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
