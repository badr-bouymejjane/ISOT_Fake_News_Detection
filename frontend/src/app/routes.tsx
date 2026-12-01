import { useEffect } from "react";
import {
  createBrowserRouter,
  Outlet,
  ScrollRestoration,
  useLocation,
  useRouteError,
  isRouteErrorResponse,
  Link,
} from "react-router";
import { MarketingLayout, WorkspaceLayout } from "../components/layouts";
import { ArticleHomePage } from "../pages/ArticleHome";
import { InformationPage, NotFoundPage } from "../pages/Information";
import { LoadingState } from "../components/shared";

function Root() {
  const { pathname } = useLocation();
  useEffect(() => {
    const names: Record<string, string> = {
      "/": "Read critically. Share responsibly.",
      "/app": "Investigate an article",
      "/app/new": "New article investigation",
      "/app/history": "Analysis history",
      "/app/insights": "ISOT model performance",
      "/app/lab": "Research Lab",
      "/app/methodology": "Methodology",
      "/app/settings": "Workspace settings",
      "/research": "The research",
      "/methodology": "Methodology",
      "/about": "About the project",
      "/privacy": "Privacy & responsible use",
    };
    document.title = `Veriscope — ${pathname.includes("/report/") ? "Article investigation" : names[pathname] || "News intelligence"}`;
  }, [pathname]);
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

function RouteError() {
  const error = useRouteError();
  return (
    <div className="not-found site-container">
      <h1>We hit an unexpected problem.</h1>
      <p>
        {isRouteErrorResponse(error)
          ? `${error.status}: ${error.statusText}`
          : "This page could not be displayed. Please try returning to the workspace."}
      </p>
      <Link className="button button-primary" to="/">
        Return home
      </Link>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    Component: Root,
    errorElement: <RouteError />,
    HydrateFallback: () => (
      <div className="route-loading">
        <LoadingState label="Opening your research workspace…" />
      </div>
    ),
    children: [
      {
        Component: MarketingLayout,
        children: [
          { index: true, Component: ArticleHomePage },
          {
            path: "methodology",
            lazy: async () => ({
              Component: (await import("../pages/Approach")).ApproachPage,
            }),
          },
          {
            path: "research",
            lazy: async () => ({
              Component: (await import("../pages/Performance")).PublicPerformancePage,
            }),
          },
          { path: "about", Component: InformationPage },
          { path: "privacy", Component: InformationPage },
          { path: "*", Component: NotFoundPage },
        ],
      },
      {
        path: "app",
        Component: WorkspaceLayout,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import("../pages/Investigation")).InvestigationPage,
            }),
          },
          {
            path: "new",
            lazy: async () => ({
              Component: (await import("../pages/Investigation")).InvestigationPage,
            }),
          },
          {
            path: "history",
            lazy: async () => ({
              Component: (await import("../pages/Investigations")).InvestigationsPage,
            }),
          },
          {
            path: "report/:id",
            lazy: async () => ({
              Component: (await import("../pages/ArticleReport")).ArticleReportPage,
            }),
          },
          {
            path: "insights",
            lazy: async () => ({
              Component: (await import("../pages/Performance")).PerformancePage,
            }),
          },
          {
            path: "methodology",
            lazy: async () => ({
              Component: (await import("../pages/Approach")).ApproachPage,
            }),
          },
          {
            path: "settings",
            lazy: async () => ({
              Component: (await import("../pages/Preferences")).PreferencesPage,
            }),
          },
          {
            path: "lab",
            lazy: async () => ({
              Component: (await import("../pages/ResearchLab")).ResearchLabPage,
            }),
          },
          { path: "*", Component: NotFoundPage },
        ],
      },
    ],
  },
]);
