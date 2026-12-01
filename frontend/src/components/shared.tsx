import { Link } from "react-router";
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileSearch,
  Info,
  LoaderCircle,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./ui/button";
import { labelName } from "../lib/articles";
import type { ModelLabel } from "../types";

export function Brand({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link to="/" aria-label="Veriscope home" className={`brand ${light ? "brand-light" : ""}`}>
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path
          d="M9 10.5v6a7 7 0 0 0 7 7m7-13v6a7 7 0 0 1-7 7M12.5 8.5v8a3.5 3.5 0 0 0 7 0v-8"
          stroke={light ? "#142C28" : "#C8EDB0"}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="16" cy="8.5" r="1" fill={light ? "#142C28" : "#C8EDB0"} />
      </svg>
      {!compact && (
        <span>
          veriscope<span className="brand-dot">.</span>
        </span>
      )}
    </Link>
  );
}
export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <div className={`eyebrow ${light ? "eyebrow-light" : ""}`}>
      <span />
      {children}
    </div>
  );
}
export function PredictionBadge({ label }: { label: ModelLabel | null | undefined }) {
  return (
    <span
      className={`status-badge ${label === 0 ? "status-warning" : label === 1 ? "status-success" : "status-neutral"}`}
    >
      <span />
      {labelName(label)}
      {label != null && <small>model label</small>}
    </span>
  );
}
export function DemoNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div className="demo-notice">
      <Info size={16} />
      <p>
        <strong>Synthetic demonstration.</strong>{" "}
        {compact
          ? "Fictional articles. Illustrative model outputs."
          : "Articles and outputs are illustrative—not genuine news, ISOT test records, extracted content, or actual inference."}
      </p>
      <Link to="/app/settings">
        About this demo
        <ArrowRight size={14} />
      </Link>
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="overline">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="page-heading-action">{action}</div>}
    </div>
  );
}
export function EmptyState({
  title = "Every investigation starts with a question.",
  description = "Add an article URL, paste the text, or explore a clearly labeled synthetic example.",
  action = true,
}: {
  title?: string;
  description?: string;
  action?: boolean;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <FileSearch size={28} strokeWidth={1.5} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && (
        <Button asChild>
          <Link to="/app/new">
            <Plus size={16} />
            Investigate an article
          </Link>
        </Button>
      )}
    </div>
  );
}
export function ErrorState({ error, retry }: { error: Error | null; retry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={26} />
      <h3>We couldn’t load this information.</h3>
      <p>{error?.message || "Please try again."}</p>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          <RotateCcw size={15} />
          Try again
        </Button>
      )}
      <Link className="text-link" to="/app/settings">
        Connection settings
        <ArrowRight size={14} />
      </Link>
    </div>
  );
}
export function LoadingState({ label = "Loading your workspace…" }: { label?: string }) {
  return (
    <div className="loading-state" role="status">
      <LoaderCircle size={24} className="spin" />
      <p>{label}</p>
      <div className="skeleton-line" />
      <div className="skeleton-line short" />
    </div>
  );
}
export function Tick({ children }: { children: ReactNode }) {
  return (
    <span className="tick">
      <Check size={14} />
      {children}
    </span>
  );
}
export function SyntheticLabel({ children = "Synthetic example" }: { children?: ReactNode }) {
  return (
    <span className="synthetic-label">
      <span />
      {children}
    </span>
  );
}
