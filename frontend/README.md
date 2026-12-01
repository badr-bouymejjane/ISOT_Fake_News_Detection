# Veriscope

**Read critically. Share responsibly.** An article-level news intelligence and verification-assistance frontend built with React 19, TypeScript, Vite, Tailwind CSS v4, customized Radix/shadcn-style primitives, Lucide, React Router data routes, TanStack Query, and Recharts.

## Explore without a backend

No API configuration, account, database, or backend is required for the complete synthetic demonstration.

- URL-first investigation with four methods: article URL, manual headline/body, an article library, and optional live news discovery.
- A content preview **before** any analysis request.
- Three original fictional articles with unmistakable synthetic provenance.
- Editorial reports with three-model comparison, illustrative sentence/word attention, illustrative VADER, descriptive writing statistics, processing coverage, independent coverage links, JSON/text download, and print-to-PDF.
- A Research Lab for model comparison, original/modified text experiments, publisher metadata and leading Reuters-dateline transformations, stylistic exploration, and an ISOT record library.
- Searchable/filterable/sortable history; example-history hiding and restoration are session-only.
- A complete benchmark page with the supplied ISOT results, Reuters source-bias discussion, and explicit real-world limitations.

**Important:** Bundled articles are not genuine news, extracted content, or actual ISOT test records. Their labels, raw scores, attention weights, sentiment, and processing records are fixed, hand-authored UI fixtures—not model inference. Descriptive statistics are calculated from the displayed text and are separately labeled.

The actual ISOT corpus was not supplied with this frontend. The genuine benchmark library is intentionally empty until the backend returns documented records. Synthetic articles are never relabeled as benchmark articles.

## Local installation and startup in VS Code

Install **Node.js 22.14 or newer** (Node 22 LTS or a newer supported LTS release), including npm 10 or newer. Open the exported project folder—the one containing `package.json`—in VS Code.

No Figma account, Figma CLI, hosted runtime, Supabase project, or paid API is needed.

```sh
npm install
npm run dev
```

Open **http://localhost:8443**. Vite prints the actual address in the terminal. The development port is kept at 8443 to preserve the project's existing preview behavior; it is ordinary local HTTP, not HTTPS. To use Vite's more usual port instead:

```sh
npm run dev -- --port 5173
```

The shell's optional `PORT` variable also overrides the default. There are no required environment variables.

### Checks and production preview

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

`npm run build` checks TypeScript before generating `dist/`. `npm run preview` serves that build at **http://localhost:4173**. For repeatable clean installations, use `npm ci` with the included `package-lock.json`.

The repository also retains its pnpm lockfile for existing development tooling; pnpm is not required to run the export. Use one package manager consistently in your local checkout.

The export audit used Node 22.23.5 and npm 10.9.4 in a clean copy without the `.figma` directory. A public-registry npm install, TypeScript checks, all 33 automated checks, production build, standalone development-configuration loading, local API base URL, and offline asset references passed. npm reported zero known dependency vulnerabilities at audit time. No second development server or real inference backend was started for this audit.

Vite may emit a non-blocking bundle-size advisory. It does not prevent installation, startup, or the production build; it is a future performance-optimization opportunity, not a missing dependency or runtime requirement.

### Offline demonstration

The initial `npm install` needs internet access unless all dependencies are already cached. **After installation, disconnecting from the internet does not prevent the demonstration from working while the local Vite server is running.**

- All three synthetic articles, illustrative reports, attention/sentiment fixtures, benchmark metrics, and text-analysis helpers are local.
- The original **Inter** and **Manrope** variable fonts are bundled as local Latin/Latin-extended WOFF2 assets under `public/fonts/`, with their SIL Open Font License notices.
- The logo, favicon, editorial graphics, and Lucide icons are local or bundled. No Google Fonts stylesheet, remote image, analytics script, or hosted application service is required.
- URL extraction, actual inference, genuine ISOT dataset records, and in-app live news search require your separate backend. They fail honestly rather than substituting a successful demonstration result.
- External news searches, academic publications, and dataset links need internet access only when opened.

Do not double-click `index.html` or open it with a `file://` URL. Vite must serve the application. Static production hosting must rewrite application routes such as `/app/lab` and `/app/report/:id` to `index.html`; Vite dev and preview already support these routes.

## Future Python/FastAPI integration

All HTTP calls live in `src/services/api.ts`. There is no Supabase, Payload, replacement server, database, scraper, or machine-learning implementation in this repository.

1. Build the production Python/FastAPI service separately.
2. Copy `.env.example` to **`.env.local`** in the project root. In PowerShell use `Copy-Item .env.example .env.local`; on macOS/Linux use `cp .env.example .env.local`.
3. Set `VITE_API_BASE_URL=http://localhost:8000` and restart Vite. For a production build, set the intended public API origin before rebuilding.
4. Enable CORS for the frontend origin and appropriate server-side authentication, validation, and retention policies.
5. Choose **Settings → Workspace → Live API workspace**. Connection testing uses the real model-metrics endpoint.

No private provider credentials belong in a `VITE_` variable. Optional news discovery should be proxied through FastAPI with provider secrets held server-side.

### Environment variables

| Variable            | Required? | Local example           | Purpose                                                                     |
| ------------------- | --------- | ----------------------- | --------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | No        | `http://localhost:8000` | Origin of your separately developed FastAPI service, with no `/api` suffix. |

**Demo mode is always the initial mode**, even when this variable is configured. Only choosing Live API mode enables real requests for user-supplied articles. Explicit bundled walkthrough links remain local. There is no automatic fallback from a failed real analysis to an illustrative prediction.

Vite exposes `VITE_` values to the browser and reads them at startup/build time. Changing `.env.local` requires restarting `npm run dev`; changing an already built deployment requires rebuilding it. `.env.local` is intentionally ignored by Git, while `.env.example` is included in the export.

### Backend CORS and troubleshooting

FastAPI must allow the actual frontend origin. Typical development origins are `http://localhost:8443`, `http://127.0.0.1:8443`, and preview `http://localhost:4173`. If you choose port 5173, allow that origin too.

`localhost` is supported for the API base URL. The separate public-article URL safety checks intentionally reject private addresses in article links; they do not restrict your local FastAPI connection.

- **Connection refused:** confirm FastAPI is listening on port 8000 and that `.env.local` is in the project root.
- **CORS error:** configure the backend to allow the frontend origin, GET/POST methods, and JSON request headers.
- **Settings says “configured,” but requests fail:** configured means a base URL exists, not that a backend or model is running.
- **Unsupported or incomplete response:** follow the contracts below. Missing extraction text, invalid labels, malformed metrics, and missing interpretation values are not replaced with invented data.
- **A port is already in use:** stop the other local process or run `npm run dev -- --port 5173` (or another available port).

`npm install`, `npm run dev`, and `npm run build` use only ordinary Node/npm/Vite tooling. The `.figma` directory is not imported or required by the application or its Vite configuration.

### Endpoint contract

The proposed contract uses camelCase JSON matching `src/types.ts`. Python implementations may use Pydantic aliases or adjust the centralized adapter.

| Endpoint                        | Request / response            |
| ------------------------------- | ----------------------------- |
| `POST /api/v1/articles/extract` | `{ url: string }` → `Article` |
| `POST /api/v1/articles/analyze` | `AnalysisInput` → `Analysis`  |
| `GET /api/v1/demo/articles`     | `Article[]`                   |
| `GET /api/v1/model/metrics`     | `ModelMetrics`                |
| `GET /api/v1/analyses`          | `Analysis[]`                  |
| `GET /api/v1/analyses/:id`      | `Analysis`                    |

The UI also prepares **optional extension** `GET /api/v1/news/search?q=…` → `NewsSearchResult[]`. This endpoint is not assumed to exist: unavailable search is shown honestly, and external Google News / Bing News links remain available. No search results are fabricated.

### Articles and provenance

```ts
interface Article {
  id?: string;
  headline: string;
  body: string;
  url: string | null;
  publisher: string | null;
  publishedAt: string | null;
  provenance: "synthetic" | "benchmark" | "manual" | "extracted";
  category?: string;
  datasetId?: string;
  datasetLabel?: 0 | 1;
  derivedFromDatasetId?: string;
  demoReportId?: string;
}
```

- Extraction must return actual retrieved headline/body; unavailable metadata is `null`.
- The frontend never retrieves a supplied URL directly or guesses article content. Failed/unavailable extraction offers manual entry.
- Genuine benchmark articles must have `provenance: 'benchmark'` and an ISOT `datasetId`. Return a reference `datasetLabel` when known. Synthetic text must stay synthetic even if it is analyzed by a real model later.
- `demoReportId` links to an existing illustrative or server-supplied report; it never triggers a fake processing sequence.
- Reserve the `demo-` report ID prefix for the bundled local fixtures.

### Analysis requests and responses

```ts
interface AnalysisInput {
  article: Article;
  models: ("tfidf-lr" | "ehcan-text" | "ehcan-full")[];
  includeAttention: boolean;
  englishConfirmed: boolean;
}

interface ModelPrediction {
  modelId: "tfidf-lr" | "ehcan-text" | "ehcan-full";
  label: 0 | 1 | null; // 0 = Fake, 1 = Real
  rawScore: number | null;
  scoreType: string; // e.g. "decision function", "logit", "raw sigmoid output"
}
```

Return an `Analysis` containing `id`, `article`, `createdAt`, `status`, `primaryModel`, `predictions`, and nullable `attention`, `sentiment`, and `truncation`. Use status `queued`, `processing`, `completed`, or `failed`; failures may include an `error` string. The interface polls actual queued/processing reports every three seconds, without invented progress percentages.

- Raw scores are shown as returned, **not converted into truth probabilities**. Different representations are not treated as directly comparable.
- Return `null` for unavailable labels or scores and an absent model row is shown as “not returned.”
- Attention contains sentence text/weight and per-sentence word text/weight. No attention is inferred when absent. Attention is not a causal explanation or factual proof.
- VADER contains `positive`, `neutral`, `negative` components in [0,1] and `compound` in [-1,1]. The frontend does not approximate VADER from keyword lists.
- Truncation contains `applied`, `originalWords`, `processedWords`, `originalSentences`, and `processedSentences`, plus an optional note. Counts must come from the actual pipeline. If absent, the interface explicitly says full-article processing cannot be assumed.
- `isDemo` is owned by the frontend adapter: local fixtures are true; actual service outputs are false. Article-level synthetic provenance remains independent from whether inference was real.

The backend must validate all input independently. Client-side URL checks are a convenience, **not SSRF protection**: the backend must enforce safe DNS resolution, redirect targets, private/reserved address restrictions, size/time limits, content-type restrictions, and extraction policies. Do not execute or render scraped HTML in this frontend.

### Research Lab semantics

Editing headlines, bodies, or publisher metadata and removing a leading Reuters dateline are actual local text transformations. Writing statistics update from that text.

Modified versions lose the original dataset ID and reference label. They carry `derivedFromDatasetId` for traceability and are marked as manually derived research text, not genuine ISOT records. Synthetic text always retains synthetic provenance, even if a future connected service performs real inference on it.

Changes to model predictions are only available through real backend calls for both versions. The lab does not reuse a fixture’s predictions for edited text. The default dateline template is explicitly synthetic and is not attributed to Reuters as genuine reporting.

## Actual supplied ISOT benchmark

39,105 deduplicated articles: 27,373 training, 5,866 validation, 5,866 held-out test.

| Model                                      | Test accuracy | ROC-AUC          |
| ------------------------------------------ | ------------- | ---------------- |
| TF-IDF + Logistic Regression               | 99.06%        | 0.9996           |
| eHCAN Text Only                            | 99.86%        | 0.9998           |
| eHCAN Full with stylistic features + VADER | 99.93%        | 1.0000 (rounded) |

These are ISOT benchmark results, not established real-world verification performance. The Real class’s association with Reuters creates a source-bias limitation: datelines, publisher names, formatting, and stylistic cues may predict dataset labels without proving factual accuracy. Deduplication does not remove that confound; stripping “Reuters” alone does not eliminate every publisher cue.

The full-scale chart uses a 0–100% axis; exact values are reported in the adjacent table. The frontend does not claim additional precision/recall metrics, a confusion matrix, or evaluation procedures that were not supplied.

Architecture inspiration: J. Alghamdi, Y. Lin, S. Luo, “Enhancing hierarchical attention networks with CNN and stylistic features for fake news detection,” _Expert Systems with Applications_, 2024. [DOI: 10.1016/j.eswa.2024.125024](https://doi.org/10.1016/j.eswa.2024.125024). This publication is an architecture reference, not the source of the adapted project’s ISOT results.

## Structure

```text
src/app/           Data-mode router, query hooks, session state
src/pages/         Article homepage, investigation, reports, lab, performance, settings
src/components/    Input workflow, library, report widgets, history, layouts
src/components/ui/ Accessible customized Radix/shadcn-style primitives
src/data/          Synthetic fixtures, separate from supplied research metrics
src/services/      Centralized, independently testable FastAPI adapter
src/lib/           URL checks, local text statistics, transformations, exports
src/styles/        Article-focused responsive editorial design
src/types.ts       Shared article/model/API contracts
public/fonts/      Local variable fonts, copyright notices, and OFL licenses
tests/             API failures, offline assets, navigation, labels, fixtures, and text checks
```
