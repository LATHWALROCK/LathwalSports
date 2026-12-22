import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSports } from "../context/SportsContext";
import {
  Shield,
  User,
  Menu,
  X,
  Trophy,
  Users,
  Compass,
  Crown,
} from "lucide-react";

export default function Topbar({ onOpenTitles }) {
  const { isAdmin, toggleAdmin, loading } = useSports();

  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navLinks = [
    {
      to: "/tournaments",
      label: "Tournaments",
      icon: Trophy,
      active:
        location.pathname === "/tournaments" ||
        location.pathname.startsWith("/competition/") ||
        location.pathname.startsWith("/c/"),
    },
    {
      to: "/explore",
      label: "Explore",
      icon: Compass,
      active: location.pathname === "/explore",
    },
    {
      to: "/teams",
      label: "Teams",
      icon: Users,
      active: location.pathname === "/teams" || location.pathname.startsWith("/team/"),
    },
  ];

  return (
    <header className="studio-navbar">
      <div className="studio-navbar-inner">
        {/* Left: Brand + Desktop Navigation */}
        <div className="flex items-center gap-5 min-w-0">
          <Link to="/" className="studio-brand">
            <span className="studio-brand-mark" aria-hidden="true">
              <Trophy size={16} strokeWidth={2.3} />
            </span>
            <span>Champions Tracker</span>
          </Link>

          <nav className="studio-nav-links hidden md:flex" aria-label="Primary">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`studio-nav-link ${link.active ? "active" : ""}`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right Action Cluster (MD Section 5A) */}
        <div className="studio-nav-actions">
          {loading && (
            <span className="save-indicator hidden sm:inline-flex" role="status">
              <span className="save-dot" />
              <span>Syncing…</span>
            </span>
          )}

          {/* Most Titles Side Panel Trigger (2/3 width drawer) */}
          {onOpenTitles && (
            <button
              type="button"
              onClick={onOpenTitles}
              className="btn-studio btn-ghost studio-nav-icon-btn"
              title="Open Most Titles Leaderboard"
              aria-label="Open Most Titles Leaderboard"
            >
              <Crown size={15} className="text-[#fbbf24]" />
              <span className="nav-btn-label">Most Titles</span>
            </button>
          )}

          {/* Mode Switch CTA (PlayStation-blue accent pill when Admin, ghost/blue on Normal) */}
          <button
            type="button"
            onClick={toggleAdmin}
            className={`btn-studio studio-nav-icon-btn ${isAdmin ? "btn-psn" : "btn-ghost"}`}
            title={isAdmin ? "Admin Mode active (click for Public View)" : "Switch to Admin Mode"}
            aria-label={isAdmin ? "Switch to Public Mode" : "Switch to Admin Mode"}
          >
            {isAdmin ? <Shield size={15} /> : <User size={15} />}
            <span className="nav-btn-label">{isAdmin ? "Admin" : "Public"}</span>
          </button>

          {/* Mobile Drawer Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="btn-studio btn-ghost studio-nav-icon-btn md:!hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Sheet */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[var(--border)] bg-[#14151e]/95 backdrop-blur-xl px-4 py-3 space-y-2">
          <nav className="flex flex-wrap gap-2" aria-label="Mobile navigation">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex-1 min-w-[100px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-[10px] text-sm font-semibold border transition-colors ${
                    link.active
                      ? "bg-[var(--accent-dim)] border-[rgba(124,58,237,0.45)] text-white"
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  <Icon size={16} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
