import { createContext, useContext, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { CheckCircle2, X } from "lucide-react";
import { api } from "../services/api";
import { demoAnalyses, demoArticles, researchMetrics } from "../data/articles";
import type { WorkspaceMode } from "../types";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
interface WorkspaceContextValue {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  hiddenDemoIds: Set<string>;
  hideDemo: (id: string) => void;
  resetDemo: () => void;
  notify: (message: string) => void;
}
const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function Providers({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<WorkspaceMode>("demo");
  const [hiddenDemoIds, setHiddenDemoIds] = useState(new Set<string>());
  const [notice, setNotice] = useState("");
  return (
    <QueryClientProvider client={queryClient}>
      <WorkspaceContext.Provider
        value={{
          mode,
          setMode,
          hiddenDemoIds,
          hideDemo: (id) => setHiddenDemoIds((previous) => new Set([...previous, id])),
          resetDemo: () => setHiddenDemoIds(new Set()),
          notify: setNotice,
        }}
      >
        {children}
        {notice && (
          <div className="toast" role="status">
            <CheckCircle2 size={18} />
            <span>{notice}</span>
            <button aria-label="Dismiss notification" onClick={() => setNotice("")}>
              <X size={16} />
            </button>
          </div>
        )}
      </WorkspaceContext.Provider>
    </QueryClientProvider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("Workspace provider is required.");
  return context;
}

export function useAnalyses() {
  const { mode, hiddenDemoIds } = useWorkspace();
  const query = useQuery({
    queryKey: [mode, "article-analyses"],
    queryFn: () => (mode === "demo" ? Promise.resolve(demoAnalyses) : api.listAnalyses()),
  });
  return {
    ...query,
    data: query.data?.filter((item) => mode !== "demo" || !hiddenDemoIds.has(item.id)),
  };
}

export function useAnalysis(id: string) {
  const isDemo = id.startsWith("demo-");
  return useQuery({
    queryKey: [isDemo ? "demo" : "live", "article-analysis", id],
    queryFn: () => {
      if (!isDemo) return api.getAnalysis(id);
      const analysis = demoAnalyses.find((item) => item.id === id);
      if (!analysis)
        throw new Error(
          "This example report does not exist. Choose a synthetic walkthrough from the article library.",
        );
      return Promise.resolve(analysis);
    },
    refetchInterval: (query) =>
      ["queued", "processing"].includes(query.state.data?.status || "") ? 3000 : false,
  });
}

export function useDemoArticles(enabled = true) {
  const { mode } = useWorkspace();
  return useQuery({
    queryKey: [mode, "demo-articles"],
    queryFn: () => (mode === "demo" ? Promise.resolve(demoArticles) : api.getDemoArticles()),
    enabled,
  });
}

export function useModelMetrics() {
  const { mode } = useWorkspace();
  return useQuery({
    queryKey: [mode, "article-metrics"],
    queryFn: () => (mode === "demo" ? Promise.resolve(researchMetrics) : api.getMetrics()),
  });
}
