import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useSports } from "../context/SportsContext";
import Skeleton from "../components/Skeleton";
import Picklist from "../components/Picklist";
import CompetitionQuickModal from "../components/CompetitionQuickModal";
import { hashTitle, posterTitleScale } from "../utils/helpers";
import { Trophy, Globe, Shield, Plus, Search, X } from "lucide-react";

const CATEGORY_THEMES = {
  International: {
    key: "international",
    title: "International Tournaments",
    color: "#16a34a",
    border: "rgba(22, 163, 74, 0.25)",
    Icon: Globe,
  },
  League: {
    key: "league",
    title: "Club & Franchise Leagues",
    color: "#d97706",
    border: "rgba(217, 119, 6, 0.25)",
    Icon: Shield,
  },
};

export default function Dashboard() {
  const {
    sports,
    tournaments,
    leagues,
    loading,
    isAdmin,
    openAddEditionModal,
    openCreateSportModal,
    openCreateTournamentModal,
  } = useSports();

  const [searchParams] = useSearchParams();
  const initialSport = searchParams.get("sport") || "all";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSport, setSelectedSport] = useState(initialSport);
  const [selectedFormat, setSelectedFormat] = useState("all"); // "all" | "International" | "League"
  const [inspectedCompetition, setInspectedCompetition] = useState(null);

  useEffect(() => {
    const paramSport = searchParams.get("sport");
    if (paramSport) setSelectedSport(paramSport);
  }, [searchParams]);

  // Precompute editions count per tournament for default ordering
  const compCountMap = useMemo(() => {
    const map = new Map();
    tournaments.forEach((t) => map.set(String(t._id), 0));
    leagues.forEach((l) => {
      const tourId = String(l.tournament?._id || l.tournament || "");
      if (tourId) map.set(tourId, (map.get(tourId) || 0) + 1);
    });
    return map;
  }, [tournaments, leagues]);

  const visibleTournaments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return tournaments
      .filter((t) => {
        const sId = String(t.sport?._id || t.sport || "");
        if (selectedSport !== "all" && sId !== selectedSport) return false;

        const isLeague = t.type === "League";
        if (selectedFormat === "International" && isLeague) return false;
        if (selectedFormat === "League" && !isLeague) return false;

        if (q && !(t.name || "").toLowerCase().includes(q)) return false;

        return true;
      })
      .sort((a, b) => {
        const diff = (compCountMap.get(String(b._id)) || 0) - (compCountMap.get(String(a._id)) || 0);
        if (diff !== 0) return diff;
        return (a.name || "").localeCompare(b.name || "");
      });
  }, [tournaments, searchQuery, selectedSport, selectedFormat, compCountMap]);

  if (loading && tournaments.length === 0) {
    return <Skeleton count={12} />;
  }

  const isFiltered =
    Boolean(searchQuery.trim()) || selectedSport !== "all" || selectedFormat !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedSport("all");
    setSelectedFormat("all");
  };

  const sections = ["International", "League"]
    .map((typeKey) => {
      const items = visibleTournaments.filter((t) =>
        typeKey === "League" ? t.type === "League" : t.type !== "League"
      );
      return {
        typeKey,
        theme: CATEGORY_THEMES[typeKey],
        items,
      };
    })
    .filter((sec) => sec.items.length > 0);

  return (
    <div className="space-y-6">
      {/* Header & Obsidian Filter Bar (Matches Explore & Teams) */}
      <section
        className="space-y-4"
        style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
      >
        <div className="section-header-bar">
          <div className="section-header-left">
            <div className="section-icon-tile">
              <Trophy size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="section-title">Tournaments</h1>
              <span className="section-count tabular-nums">
                {visibleTournaments.length}{" "}
                {visibleTournaments.length === 1 ? "Tournament" : "Tournaments"}
                {isFiltered ? " matching filters" : ` · ${leagues.length} Editions logged`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFiltered && (
              <button
                type="button"
                className="btn-studio btn-ghost !h-8 !px-3 !text-xs"
                onClick={resetFilters}
              >
                <X size={13} />
                <span>Clear Filters</span>
              </button>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => openCreateSportModal()}
                  className="btn-studio btn-ghost !h-8 !px-3 !text-xs"
                  title="Add or manage sports"
                >
                  <Plus size={13} />
                  <span>Sport</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openCreateTournamentModal({
                      sportId: selectedSport !== "all" ? selectedSport : "",
                    })
                  }
                  className="btn-studio btn-primary !h-8 !px-3 !text-xs"
                  title="Add new tournament"
                >
                  <Plus size={13} />
                  <span>Tournament</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="section-rule" />

        <div className="p-3 sm:p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="form-group col-span-2 lg:col-span-1">
              <label htmlFor="tour-search">Tournament</label>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  id="tour-search"
                  type="search"
                  placeholder="e.g. World Cup, IPL…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="form-control !pl-9 !min-h-[40px]"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="tour-sport">Sport</label>
              <Picklist
                id="tour-sport"
                value={selectedSport}
                onChange={setSelectedSport}
                options={[
                  { value: "all", label: "All Sports" },
                  ...sports.map((s) => ({
                    value: s._id,
                    label: s.name,
                    logo: s.imageUrl,
                  })),
                ]}
              />
            </div>

            <div className="form-group">
              <label htmlFor="tour-format">Format</label>
              <Picklist
                id="tour-format"
                value={selectedFormat}
                onChange={setSelectedFormat}
                options={[
                  { value: "all", label: "All Formats" },
                  { value: "International", label: "International" },
                  { value: "League", label: "Club / Franchise League" },
                ]}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Competition Sections */}
      {sections.length > 0 ? (
        sections.map(({ typeKey, theme, items }) => {
          const SectionIcon = theme.Icon;
          return (
            <section
              key={typeKey}
              className="game-section"
              style={{
                "--theme-color": theme.color,
                "--theme-border": theme.border,
              }}
            >
              {/* Section Header Bar */}
              <div className="section-header-bar">
                <div className="section-header-left">
                  <div className="section-icon-tile">
                    <SectionIcon size={20} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="section-title">{theme.title}</h2>
                    <span className="section-count tabular-nums">
                      {items.length} {items.length === 1 ? "Competition" : "Competitions"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="section-rule" />

              {/* Pure 1:1 Logo-Only Card Grid */}
              <div className="cards-grid">
                {items.map((comp) => {
                  const posterIdx = hashTitle(comp.name);
                  const hasLogo = Boolean(comp.imageUrl);

                  return (
                    <button
                      key={comp._id}
                      type="button"
                      className="game-card"
                      onClick={() => setInspectedCompetition(comp)}
                      title={comp.name}
                      aria-label={comp.name}
                    >
                      <div
                        className={`game-card-stage ${
                          hasLogo ? "" : `is-fallback poster-${posterIdx}`
                        }`}
                      >
                        {hasLogo ? (
                          <img
                            src={comp.imageUrl}
                            alt={comp.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span
                            className="game-card-poster-title"
                            style={{ fontSize: posterTitleScale(comp.name) }}
                          >
                            {comp.name}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })
      ) : (
        <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
          <Trophy size={32} className="mx-auto mb-3 text-[var(--text-muted)]" />
          <h3 className="text-lg font-bold text-[var(--text)]">No tournaments found</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto mt-1">
            {sports.length === 0
              ? "Add your first edition to initialize sports, competitions, and champions."
              : "No tournaments match the active filters."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            {isFiltered && (
              <button type="button" onClick={resetFilters} className="btn-studio btn-ghost">
                Clear Filters
              </button>
            )}
            {isAdmin && sports.length === 0 && (
              <button
                type="button"
                onClick={() => openAddEditionModal()}
                className="btn-studio btn-primary"
              >
                <Plus size={16} />
                <span>Add First Edition</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Atmospheric Showcase Modal */}
      <CompetitionQuickModal
        tournament={inspectedCompetition}
        onClose={() => setInspectedCompetition(null)}
      />
    </div>
  );
}
