import React, { useState, useMemo } from "react";
import { useSports } from "../context/SportsContext";
import StatsPanel from "../components/StatsPanel";
import Skeleton from "../components/Skeleton";
import CompetitionQuickModal from "../components/CompetitionQuickModal";
import { hashTitle, posterTitleScale } from "../utils/helpers";
import { Trophy, Globe, Shield, Plus } from "lucide-react";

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
  const { sports, tournaments, teams, leagues, loading, isAdmin, openAddEditionModal } = useSports();

  const [selectedSport, setSelectedSport] = useState("all");
  const [inspectedCompetition, setInspectedCompetition] = useState(null);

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
    return tournaments
      .filter((t) => {
        const sId = String(t.sport?._id || t.sport || "");
        return selectedSport === "all" || sId === selectedSport;
      })
      .sort((a, b) => {
        const diff = (compCountMap.get(String(b._id)) || 0) - (compCountMap.get(String(a._id)) || 0);
        if (diff !== 0) return diff;
        return (a.name || "").localeCompare(b.name || "");
      });
  }, [tournaments, selectedSport, compCountMap]);

  if (loading && tournaments.length === 0) {
    return <Skeleton count={12} />;
  }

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
    <div>
      {/* Dashboard Overview Stats Panel & Sport Split Bar */}
      <StatsPanel
        sports={sports}
        tournaments={tournaments}
        leagues={leagues}
        teamsCount={teams.length}
        selectedSport={selectedSport}
        onSelectSport={setSelectedSport}
      />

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
          <h3 className="text-lg font-bold text-[var(--text)]">No competitions found</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto mt-1">
            {sports.length === 0
              ? "Add your first edition to initialize sports, competitions, and champions."
              : "No competitions match the selected sport filter."}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openAddEditionModal()}
              className="btn-studio btn-primary mt-4"
            >
              <Plus size={16} />
              <span>Add First Edition</span>
            </button>
          )}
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
