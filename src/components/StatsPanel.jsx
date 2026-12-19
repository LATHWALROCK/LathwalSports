import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Plus } from "lucide-react";
import { useSports } from "../context/SportsContext";

const SPORT_THEME_COLORS = [
  "#16a34a", // Played / Emerald
  "#d97706", // Wishlist / Amber
  "#0891b2", // Bought / Cyan
  "#a855f7", // Multiplayer / Purple
  "#7c3aed", // Accent / Violet
];

/**
 * Dashboard Stats Panel (MD Section 5B)
 * 2-region grid: Headline KPI Tiles (Competitions + Editions) & Interactive Split Card
 */
export default function StatsPanel({
  sports = [],
  tournaments = [],
  leagues = [],
  teamsCount = 0,
  selectedSport = "all",
  onSelectSport,
}) {
  const { isAdmin, openCreateSportModal, openCreateTournamentModal } = useSports();
  // Compute sport distribution of competitions
  const sportCounts = sports
    .map((s, idx) => {
      const count = tournaments.filter((t) => String(t.sport?._id || t.sport) === String(s._id)).length;
      return {
        id: s._id,
        name: s.name,
        count,
        color: SPORT_THEME_COLORS[idx % SPORT_THEME_COLORS.length],
      };
    })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  const totalCompetitions = tournaments.length;
  const totalEditions = leagues.length;

  return (
    <section className="stats-panel" aria-label="Library overview statistics">
      {/* Region 1: Headline KPI Tiles */}
      <div className="stat-lead-group">
        <div className="stat-lead-card">
          <div className="flex items-center justify-between gap-2">
            <span className="stat-kicker">Competitions</span>
          </div>
          <div className="stat-lead-value">
            {totalCompetitions}
            <span className="stat-lead-unit">comp</span>
          </div>
        </div>

        <Link to="/teams" className="stat-lead-card" title="Browse all teams & editions">
          <div className="flex items-center justify-between gap-2">
            <span className="stat-kicker">Editions logged</span>
            <ArrowUpRight size={13} className="text-[var(--text-muted)]" />
          </div>
          <div className="stat-lead-value">
            {totalEditions}
            <span className="stat-lead-unit">ed</span>
          </div>
        </Link>
      </div>

      {/* Region 2: Library Split Card */}
      <div className="stat-split-card">
        <div className="stat-split-header">
          <div className="flex items-center gap-2.5">
            <span className="stat-kicker">Competitions by sport</span>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {teamsCount} teams tracked
            </span>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openCreateSportModal()}
                className="btn-studio btn-ghost !h-7 !px-2.5 !text-[11px]"
                title="Add or manage sports"
              >
                <Plus size={12} />
                <span>Sport</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openCreateTournamentModal({
                    sportId: selectedSport !== "all" ? selectedSport : "",
                  })
                }
                className="btn-studio btn-primary !h-7 !px-2.5 !text-[11px]"
                title="Add new tournament"
              >
                <Plus size={12} />
                <span>Tournament</span>
              </button>
            </div>
          )}
        </div>

        {/* Multi-segment Proportional Split Bar */}
        <div className="split-bar" role="group" aria-label="Sport breakdown bar">
          {sportCounts.length > 0 ? (
            sportCounts.map((seg) => {
              const isSelected = selectedSport === seg.id;
              const isDimmed = selectedSport !== "all" && !isSelected;
              return (
                <button
                  key={seg.id}
                  type="button"
                  className={`split-segment ${isDimmed ? "is-dimmed" : ""}`}
                  style={{
                    flexGrow: seg.count,
                    backgroundColor: seg.color,
                  }}
                  title={`${seg.name}: ${seg.count} competition${seg.count === 1 ? "" : "s"}`}
                  aria-label={`Filter by ${seg.name}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSport(isSelected ? "all" : seg.id)}
                />
              );
            })
          ) : (
            <div className="w-full h-full bg-[var(--surface2)]" />
          )}
        </div>

        {/* Interactive Legend Pills */}
        <div className="split-legend">
          <button
            type="button"
            className={`split-legend-btn ${selectedSport === "all" ? "is-active" : ""}`}
            style={{ "--seg-color": "var(--accent)" }}
            aria-pressed={selectedSport === "all"}
            onClick={() => onSelectSport("all")}
          >
            <span>All Sports</span>
            <span className="tabular-nums text-[var(--text-muted)]">{totalCompetitions}</span>
          </button>

          {sportCounts.map((seg) => {
            const isSelected = selectedSport === seg.id;
            const isDimmed = selectedSport !== "all" && !isSelected;
            return (
              <button
                key={seg.id}
                type="button"
                className={`split-legend-btn ${isSelected ? "is-active" : ""} ${
                  isDimmed ? "is-dimmed" : ""
                }`}
                style={{ "--seg-color": seg.color }}
                aria-pressed={isSelected}
                onClick={() => onSelectSport(isSelected ? "all" : seg.id)}
              >
                <span className="split-legend-dot" style={{ backgroundColor: seg.color }} />
                <span>{seg.name}</span>
                <span className="tabular-nums text-[var(--text-muted)]">{seg.count}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
