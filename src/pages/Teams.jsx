import React, { useState, useMemo } from "react";
import { useSports } from "../context/SportsContext";
import Skeleton from "../components/Skeleton";
import TeamQuickModal from "../components/TeamQuickModal";
import {
  hashTitle,
  posterTitleScale,
  buildEraMaxYearMap,
  getEraRecencyScore,
  sortErasByLatest,
} from "../utils/helpers";
import { Shield, Globe, Plus, Layers } from "lucide-react";

const SPORT_THEME_COLORS = [
  "#16a34a",
  "#d97706",
  "#0891b2",
  "#a855f7",
  "#7c3aed",
];

const TEAM_SECTIONS = {
  National: {
    key: "national",
    title: "National Teams",
    color: "#16a34a",
    border: "rgba(22, 163, 74, 0.25)",
    Icon: Globe,
  },
  League: {
    key: "league",
    title: "Club & Franchise Teams",
    color: "#d97706",
    border: "rgba(217, 119, 6, 0.25)",
    Icon: Shield,
  },
};

export default function Teams() {
  const {
    teams,
    sports,
    leagues,
    loading,
    isAdmin,
    openCreateTeamModal,
  } = useSports();

  const [selectedSport, setSelectedSport] = useState("all");
  const [viewMode, setViewMode] = useState("active"); // "active" | "all"
  const [inspectedTeam, setInspectedTeam] = useState(null);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  const { titleWinsMap, ruFinishesMap, participationsMap } = useMemo(() => {
    const titles = new Map();
    const rus = new Map();
    const parts = new Map();

    leagues.forEach((l) => {
      l.teams?.forEach((item) => {
        const tId = String(item.team?._id || item.team || "");
        if (!tId) return;
        parts.set(tId, (parts.get(tId) || 0) + 1);
        if (item.position === 1 || (l.shared && item.position === 2)) {
          titles.set(tId, (titles.get(tId) || 0) + 1);
        } else if (item.position === 2) {
          rus.set(tId, (rus.get(tId) || 0) + 1);
        }
      });
    });

    return { titleWinsMap: titles, ruFinishesMap: rus, participationsMap: parts };
  }, [leagues]);

  const { distinctTeams, teamCanonicalMap } = useMemo(() => {
    const groups = new Map();

    teams.forEach((t) => {
      const sportId = String(t.sport?._id || t.sport || "");
      const ident = String(t.teamIdentifier || t.name || t._id || "")
        .trim()
        .toLowerCase();
      const key = `${sportId}___${ident}`;
      if (!groups.has(key)) {
        groups.set(key, { key, sportId, ident, eras: [] });
      }
      groups.get(key).eras.push(t);
    });

    const canonicalMap = new Map();
    const list = Array.from(groups.values()).map((g) => {
      const sortedEras = sortErasByLatest(g.eras, eraMaxYearMap);
      const primary = sortedEras[0] || g.eras[0];
      const allEraIds = g.eras.map((era) => String(era._id));

      const groupEra = g.eras.find((e) => e.groupName || e.groupIdentifier) || primary;
      canonicalMap.set(g.key, {
        canonicalName: String(primary?.name || ""),
        groupLabel: String(groupEra?.groupName || groupEra?.groupIdentifier || "").trim(),
      });

      let totalTitles = 0;
      let totalRus = 0;
      let totalParts = 0;
      allEraIds.forEach((id) => {
        totalTitles += titleWinsMap.get(id) || 0;
        totalRus += ruFinishesMap.get(id) || 0;
        totalParts += participationsMap.get(id) || 0;
      });

      return {
        ...primary,
        uniqueKey: g.key,
        canonicalKey: g.key,
        erasCount: g.eras.length,
        totalTitles,
        totalRus,
        totalParts,
      };
    });

    return { distinctTeams: list, teamCanonicalMap: canonicalMap };
  }, [teams, titleWinsMap, ruFinishesMap, participationsMap, eraMaxYearMap]);

  const allEraRecords = useMemo(() => {
    return teams.map((t) => {
      const id = String(t._id);
      const sportId = String(t.sport?._id || t.sport || "");
      const ident = String(t.teamIdentifier || t.name || t._id || "")
        .trim()
        .toLowerCase();
      const canonicalKey = `${sportId}___${ident}`;
      return {
        ...t,
        uniqueKey: id,
        canonicalKey,
        erasCount: 1,
        totalTitles: titleWinsMap.get(id) || 0,
        totalRus: ruFinishesMap.get(id) || 0,
        totalParts: participationsMap.get(id) || 0,
      };
    });
  }, [teams, titleWinsMap, ruFinishesMap, participationsMap]);

  const baseList = viewMode === "active" ? distinctTeams : allEraRecords;

  const sportCounts = useMemo(() => {
    return sports
      .map((s, idx) => {
        const count = baseList.filter(
          (t) => String(t.sport?._id || t.sport || "") === String(s._id)
        ).length;
        return {
          id: s._id,
          name: s.name,
          count,
          color: SPORT_THEME_COLORS[idx % SPORT_THEME_COLORS.length],
        };
      })
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [sports, baseList]);

  const visibleTeams = useMemo(() => {
    const getGroupName = (t) =>
      String(
        t.groupName ||
          t.groupIdentifier ||
          teamCanonicalMap.get(t.canonicalKey)?.groupLabel ||
          ""
      ).trim();

    const getTeamSortName = (t) =>
      String(teamCanonicalMap.get(t.canonicalKey)?.canonicalName || t.name || "");

    return baseList
      .filter((t) => {
        const sId = String(t.sport?._id || t.sport || "");
        return selectedSport === "all" || sId === selectedSport;
      })
      .sort((a, b) => {
        // 1. Group wise (owned franchise groups first, sorted alphabetically by group name)
        const groupA = getGroupName(a);
        const groupB = getGroupName(b);
        if (groupA && !groupB) return -1;
        if (!groupA && groupB) return 1;
        if (groupA && groupB) {
          const groupCmp = groupA.localeCompare(groupB, undefined, { sensitivity: "base" });
          if (groupCmp !== 0) return groupCmp;
        }

        // 2. Alphabetically by canonical team identity so all eras of the same team sit side-by-side
        const teamNameCmp = getTeamSortName(a).localeCompare(getTeamSortName(b), undefined, {
          sensitivity: "base",
        });
        if (teamNameCmp !== 0) return teamNameCmp;

        if (a.canonicalKey !== b.canonicalKey) {
          return String(a.canonicalKey || "").localeCompare(String(b.canonicalKey || ""));
        }

        // 3. Era wise within the same team (active/current era first, then past eras newest first)
        const aCurr = Boolean(a.isCurrent);
        const bCurr = Boolean(b.isCurrent);
        if (aCurr !== bCurr) return aCurr ? -1 : 1;

        const scoreA = getEraRecencyScore(a, eraMaxYearMap);
        const scoreB = getEraRecencyScore(b, eraMaxYearMap);
        if (scoreB.maxYear !== scoreA.maxYear) return scoreB.maxYear - scoreA.maxYear;
        if (scoreB.createdTime !== scoreA.createdTime) return scoreB.createdTime - scoreA.createdTime;

        return String(a.name || "").localeCompare(String(b.name || ""), undefined, {
          sensitivity: "base",
        });
      });
  }, [baseList, selectedSport, eraMaxYearMap, teamCanonicalMap]);

  if (loading && teams.length === 0) {
    return <Skeleton count={12} />;
  }

  const sections = ["National", "League"]
    .map((typeKey) => {
      const items = visibleTeams.filter((t) =>
        typeKey === "National" ? t.type === "National" : t.type !== "National"
      );
      return {
        typeKey,
        theme: TEAM_SECTIONS[typeKey],
        items,
      };
    })
    .filter((sec) => sec.items.length > 0);

  return (
    <div>
      {/* Stats Panel & Sport Split Bar (Matches Dashboard) */}
      <section className="stats-panel" aria-label="Teams overview statistics">
        <div className="stat-lead-group">
          <div className="stat-lead-card">
            <span className="stat-kicker">Clubs &amp; Nations</span>
            <div className="stat-lead-value">
              {distinctTeams.length}
              <span className="stat-lead-unit">teams</span>
            </div>
          </div>

          <div className="stat-lead-card">
            <span className="stat-kicker">Crest Eras</span>
            <div className="stat-lead-value">
              {allEraRecords.length}
              <span className="stat-lead-unit">eras</span>
            </div>
          </div>
        </div>

        <div className="stat-split-card">
          <div className="stat-split-header">
            <span className="stat-kicker">Teams by sport</span>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="inline-flex items-center bg-[var(--surface2)] border border-[var(--border)] rounded-[8px] p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("active")}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    viewMode === "active"
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  <Shield size={11} />
                  <span>Distinct</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("all")}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    viewMode === "all"
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-muted)] hover:text-white"
                  }`}
                >
                  <Layers size={11} />
                  <span>All Eras</span>
                </button>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    openCreateTeamModal({
                      role: "general",
                      sportId: selectedSport !== "all" ? selectedSport : "",
                    })
                  }
                  className="btn-studio btn-primary !h-7 !px-2.5 !text-[11px]"
                  title="Add new team"
                >
                  <Plus size={12} />
                  <span>Team</span>
                </button>
              )}
            </div>
          </div>

          <div className="split-bar" role="group" aria-label="Teams by sport bar">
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
                    title={`${seg.name}: ${seg.count} team${seg.count === 1 ? "" : "s"}`}
                    aria-label={`Filter by ${seg.name}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedSport(isSelected ? "all" : seg.id)}
                  />
                );
              })
            ) : (
              <div className="w-full h-full bg-[var(--surface2)]" />
            )}
          </div>

          <div className="split-legend">
            <button
              type="button"
              className={`split-legend-btn ${selectedSport === "all" ? "is-active" : ""}`}
              style={{ "--seg-color": "var(--accent)" }}
              aria-pressed={selectedSport === "all"}
              onClick={() => setSelectedSport("all")}
            >
              <span>All Sports</span>
              <span className="tabular-nums text-[var(--text-muted)]">{baseList.length}</span>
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
                  onClick={() => setSelectedSport(isSelected ? "all" : seg.id)}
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

      {/* Categorized Pure 1:1 Logo-Only Sections */}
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
              <div className="section-header-bar">
                <div className="section-header-left">
                  <div className="section-icon-tile">
                    <SectionIcon size={20} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="section-title">{theme.title}</h2>
                    <span className="section-count tabular-nums">
                      {items.length} {items.length === 1 ? "Team" : "Teams"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="section-rule" />

              <div className="cards-grid">
                {items.map((team) => {
                  const posterIdx = hashTitle(team.name);
                  const hasLogo = Boolean(team.imageUrl);

                  return (
                    <button
                      key={team.uniqueKey}
                      type="button"
                      className="game-card"
                      onClick={() => setInspectedTeam(team)}
                      title={team.name}
                      aria-label={team.name}
                    >
                      <div
                        className={`game-card-stage ${
                          hasLogo ? "" : `is-fallback poster-${posterIdx}`
                        }`}
                      >
                        {hasLogo ? (
                          <img
                            src={team.imageUrl}
                            alt={team.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span
                            className="game-card-poster-title"
                            style={{ fontSize: posterTitleScale(team.name) }}
                          >
                            {team.name}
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
          <Shield size={32} className="mx-auto mb-3 text-[var(--text-muted)]" />
          <h3 className="text-lg font-bold text-[var(--text)]">No teams found</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto mt-1">
            No teams match the selected filter.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openCreateTeamModal({ role: "general" })}
              className="btn-studio btn-primary mt-4"
            >
              <Plus size={16} />
              <span>Add Team</span>
            </button>
          )}
        </div>
      )}

      {/* Atmospheric Showcase Modal */}
      <TeamQuickModal team={inspectedTeam} onClose={() => setInspectedTeam(null)} />
    </div>
  );
}
