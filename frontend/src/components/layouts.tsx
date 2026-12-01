import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleHelp,
  ExternalLink,
  FileClock,
  FlaskConical,
  House,
  Menu,
  Microscope,
  Plus,
  ScanLine,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { Brand } from "./shared";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { DropdownMenu, DropdownItem, DropdownSeparator } from "./ui/dropdown-menu";
import { useWorkspace } from "../app/providers";

export function MarketingNav() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <header className="marketing-header">
      <nav className="marketing-nav site-container" aria-label="Main navigation">
        <Brand />
        <div className="desktop-nav">
          <DropdownMenu
            align="start"
            trigger={
              <button className="nav-dropdown">
                Investigate
                <ChevronDown size={13} />
              </button>
            }
          >
            <DropdownItem onSelect={() => navigate("/")}>
              <ScanLine size={16} />
              Investigate an article
            </DropdownItem>
            <DropdownItem onSelect={() => navigate("/app")}>
              <House size={16} />
              Open the workspace
            </DropdownItem>
            <DropdownItem onSelect={() => navigate("/app/report/demo-greenway")}>
              <FileClock size={16} />
              Illustrative report
            </DropdownItem>
          </DropdownMenu>
          <Link to="/app/lab">Research Lab</Link>
          <Link to="/methodology">How it works</Link>
          <Link to="/research">
            Performance
            <ArrowUpRight size={12} />
          </Link>
        </div>
        <div className="nav-actions">
          <span className="nav-prototype">
            <span />
            Research prototype
          </span>
          <Button asChild size="sm">
            <Link to="/app">
              Open workspace
              <ArrowUpRight size={15} />
            </Link>
          </Button>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              className="mobile-menu-trigger"
              size="icon"
              variant="ghost"
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </Button>
          </DialogTrigger>
          <DialogContent className="mobile-nav-dialog">
            <DialogTitle>
              <Brand />
            </DialogTitle>
            <DialogDescription className="sr-only">Explore Veriscope</DialogDescription>
            <div className="mobile-nav-links">
              {[
                ["Investigate an article", "/"],
                ["Research Lab", "/app/lab"],
                ["How it works", "/methodology"],
                ["Model performance", "/research"],
                ["Open workspace", "/app"],
              ].map(([label, path]) => (
                <Link key={path} to={path} onClick={() => setOpen(false)}>
                  {label}
                  <ArrowUpRight size={20} />
                </Link>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand />
            <p>
              Read critically.
              <br />
              Share responsibly.
            </p>
            <span className="prototype-label">
              <span />
              An academic research prototype
            </span>
          </div>
          <div className="footer-link-group">
            <h4>Product</h4>
            <Link to="/app/new">Investigate an article</Link>
            <Link to="/app/lab">Research Lab</Link>
            <Link to="/app">
              Launch workspace
              <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="footer-link-group">
            <h4>Resources</h4>
            <Link to="/methodology">Methodology</Link>
            <Link to="/research">ISOT performance</Link>
            <a href="https://doi.org/10.1016/j.eswa.2024.125024" target="_blank" rel="noreferrer">
              Architecture reference
              <ArrowUpRight size={12} />
            </a>
          </div>
          <div className="footer-link-group">
            <h4>Veriscope</h4>
            <Link to="/about">About the project</Link>
            <Link to="/privacy">Privacy & responsible use</Link>
            <Link to="/app/settings">API connection</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Veriscope. A little more perspective.</span>
          <span>Built to support human judgment. Never to replace it.</span>
          <a href="#top">
            Back to top
            <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
    </footer>
  );
}

export function MarketingLayout() {
  return (
    <div className="marketing-layout" id="top">
      <MarketingNav />
      <main id="main-content">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

const navigation = [
  { to: "/app", label: "Investigate", icon: ScanLine, end: true },
  { to: "/app/history", label: "Analysis history", icon: FileClock },
  { to: "/app/lab", label: "Research Lab", icon: FlaskConical },
  { to: "/app/insights", label: "Model performance", icon: ChartNoAxesCombined },
  { to: "/app/methodology", label: "Methodology", icon: BookOpen },
];

function Sidebar({ close }: { close?: () => void }) {
  const { mode, setMode } = useWorkspace();
  return (
    <div className="sidebar-content">
      <div className="sidebar-brand">
        <Brand />
      </div>
      <DropdownMenu
        align="start"
        trigger={
          <button className="workspace-switch">
            <span className="workspace-mark">V</span>
            <span>
              <strong>News intelligence</strong>
              <small>{mode === "demo" ? "Demonstration mode" : "Live API mode"}</small>
            </span>
            <ChevronDown size={14} />
          </button>
        }
      >
        <DropdownItem onSelect={() => setMode("demo")}>
          <Microscope size={16} />
          Demonstration workspace{mode === "demo" && <Check size={14} />}
        </DropdownItem>
        <DropdownItem onSelect={() => setMode("live")}>
          <ScanLine size={16} />
          Live API workspace{mode === "live" && <Check size={14} />}
        </DropdownItem>
      </DropdownMenu>
      <Button className="sidebar-new-article" asChild size="sm">
        <Link to="/app/new">
          <Plus size={14} />
          New investigation
        </Link>
      </Button>
      <div className="nav-section-label">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Workspace navigation">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={close}
            className={({ isActive }) => (isActive ? "sidebar-link active" : "sidebar-link")}
          >
            <Icon size={18} strokeWidth={1.65} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <ShieldCheck size={21} strokeWidth={1.5} />
          <strong>Your judgment comes first.</strong>
          <p>A model sees patterns. You consider the evidence.</p>
          <Link to="/app/methodology" onClick={close}>
            Understand our approach
            <ArrowRight size={13} />
          </Link>
        </div>
        <NavLink
          to="/app/settings"
          onClick={close}
          className={({ isActive }) => (isActive ? "sidebar-link active" : "sidebar-link")}
        >
          <Settings size={18} strokeWidth={1.65} />
          Settings
        </NavLink>
        <a className="sidebar-link back-site" href="/">
          <ArrowDownLeft size={17} />
          Back to website
          <ExternalLink size={12} />
        </a>
        <div className="sidebar-version">
          <span className="live-dot" />
          <span>eHCAN · ISOT</span>
          <span>Research prototype</span>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceLayout() {
  const { pathname } = useLocation();
  const { mode, setMode } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const title = pathname.includes("/report/")
    ? "Article investigation"
    : [
        ...navigation,
        { to: "/app/settings", label: "Settings" },
        { to: "/app/new", label: "New investigation" },
      ].find((item) => item.to === pathname)?.label || "Workspace";
  return (
    <div className="workspace-layout">
      <aside className="workspace-sidebar">
        <Sidebar />
      </aside>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
            <DialogTrigger asChild>
              <Button
                className="workspace-mobile-toggle"
                variant="ghost"
                size="icon"
                aria-label="Open workspace navigation"
              >
                <Menu size={20} />
              </Button>
            </DialogTrigger>
            <DialogContent className="sidebar-dialog">
              <DialogTitle className="sr-only">Workspace navigation</DialogTitle>
              <DialogDescription className="sr-only">
                Navigate your research workspace
              </DialogDescription>
              <Sidebar close={() => setMobileOpen(false)} />
            </DialogContent>
          </Dialog>
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="topbar-actions">
            <DropdownMenu
              trigger={
                <button className={`mode-indicator ${mode}`}>
                  <span />
                  {mode === "demo" ? "Demo workspace" : "Live API"}
                  <ChevronDown size={12} />
                </button>
              }
            >
              <DropdownItem onSelect={() => setMode("demo")}>
                <Microscope size={16} />
                Demonstration mode
              </DropdownItem>
              <DropdownItem onSelect={() => setMode("live")}>
                <ScanLine size={16} />
                Live API mode
              </DropdownItem>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Help and methodology"
              onClick={() => navigate("/app/methodology")}
            >
              <CircleHelp size={18} />
            </Button>
            <DropdownMenu
              trigger={
                <button className="user-avatar" aria-label="Workspace options">
                  RW
                </button>
              }
            >
              <DropdownItem onSelect={() => navigate("/app/settings")}>
                <Settings size={15} />
                Workspace settings
              </DropdownItem>
              <DropdownSeparator className="dropdown-separator" />
              <DropdownItem onSelect={() => navigate("/")}>
                <ArrowUpRight size={15} />
                Visit website
              </DropdownItem>
            </DropdownMenu>
          </div>
        </header>
        <main className="workspace-main" id="main-content">
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>
            <ShieldCheck size={13} />
            An assessment is a starting point, not a verdict.
          </span>
          <span>Veriscope · Research prototype</span>
        </footer>
      </div>
    </div>
  );
}
