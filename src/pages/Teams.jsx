import React, { useState, useMemo } from "react";
import { useSports } from "../context/SportsContext";
import Skeleton from "../components/Skeleton";
import Picklist from "../components/Picklist";
import TeamQuickModal from "../components/TeamQuickModal";
import {
  hashTitle,
  posterTitleScale,
  buildEraMaxYearMap,
  getEraRecencyScore,
  sortErasByLatest,
} from "../utils/helpers";
import { Shield, Globe, Plus, Layers, Users, Search, X } from "lucide-react";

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
    tournaments,
    leagues,
    loading,
    isAdmin,
    openCreateTeamModal,
  } = useSports();

  const [teamQuery, setTeamQuery] = useState("");
  const [selectedSport, setSelectedSport] = useState("all");
  const [selectedType, setSelectedType] = useState("all"); // "all" | "National" | "League"
  const [selectedTournament, setSelectedTournament] = useState("all");
  const [selectedGroup, setSelectedGroup] = useState("all");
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

  const collectTournamentIds = (tm) => {
    const ids = new Set();
    const single = tm.tournament?._id || tm.tournament;
    if (single) ids.add(String(single));
    if (Array.isArray(tm.tournaments)) {
      tm.tournaments.forEach((t) => {
        const id = t?._id || t;
        if (id) ids.add(String(id));
      });
    }
    return ids;
  };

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
      const groupSlug = String(groupEra?.groupIdentifier || groupEra?.groupName || "")
        .trim()
        .toLowerCase();
      const groupLabel = String(groupEra?.groupName || groupEra?.groupIdentifier || "").trim();

      canonicalMap.set(g.key, {
        canonicalName: String(primary?.name || ""),
        groupSlug,
        groupLabel,
      });

      let totalTitles = 0;
      let totalRus = 0;
      let totalParts = 0;
      const linkedTourIds = new Set();

      g.eras.forEach((era) => {
        collectTournamentIds(era).forEach((tid) => linkedTourIds.add(tid));
      });

      allEraIds.forEach((id) => {
        totalTitles += titleWinsMap.get(id) || 0;
        totalRus += ruFinishesMap.get(id) || 0;
        totalParts += participationsMap.get(id) || 0;
      });

      return {
        ...primary,
        uniqueKey: g.key,
        canonicalKey: g.key,
        linkedTourIds,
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
        linkedTourIds: collectTournamentIds(t),
        erasCount: 1,
        totalTitles: titleWinsMap.get(id) || 0,
        totalRus: ruFinishesMap.get(id) || 0,
        totalParts: participationsMap.get(id) || 0,
      };
    });
  }, [teams, titleWinsMap, ruFinishesMap, participationsMap]);

  const baseList = viewMode === "active" ? distinctTeams : allEraRecords;

  const filteredTournaments = useMemo(
    () =>
      tournaments
        .filter((t) => {
          if (selectedSport !== "all" && String(t.sport?._id || t.sport) !== selectedSport) {
            return false;
          }
          if (selectedType === "National" && t.type === "League") return false;
          if (selectedType === "League" && t.type !== "League") return false;
          return true;
        })
        .sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [tournaments, selectedSport, selectedType]
  );

  const ownerGroupOptions = useMemo(() => {
    const map = new Map();
    baseList.forEach((t) => {
      if (selectedSport !== "all" && String(t.sport?._id || t.sport || "") !== selectedSport) {
        return;
      }
      const slug = String(
        t.groupIdentifier ||
          t.groupName ||
          teamCanonicalMap.get(t.canonicalKey)?.groupSlug ||
          ""
      )
        .trim()
        .toLowerCase();
      const label = String(
        t.groupName ||
          t.groupIdentifier ||
          teamCanonicalMap.get(t.canonicalKey)?.groupLabel ||
          ""
      ).trim();
      if (slug && label && !map.has(slug)) {
        map.set(slug, { value: slug, label });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
    );
  }, [baseList, selectedSport, teamCanonicalMap]);

  const visibleTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();

    const getGroupLabel = (t) =>
      String(
        t.groupName ||
          t.groupIdentifier ||
          teamCanonicalMap.get(t.canonicalKey)?.groupLabel ||
          ""
      ).trim();

    const getGroupSlug = (t) =>
      String(
        t.groupIdentifier ||
          t.groupName ||
          teamCanonicalMap.get(t.canonicalKey)?.groupSlug ||
          ""
      )
        .trim()
        .toLowerCase();

    const getTeamSortName = (t) =>
      String(teamCanonicalMap.get(t.canonicalKey)?.canonicalName || t.name || "");

    return baseList
      .filter((t) => {
        const sId = String(t.sport?._id || t.sport || "");
        if (selectedSport !== "all" && sId !== selectedSport) return false;

        if (selectedType === "National" && t.type !== "National") return false;
        if (selectedType === "League" && t.type === "National") return false;

        if (selectedTournament !== "all" && !t.linkedTourIds?.has(selectedTournament)) {
          return false;
        }

        if (selectedGroup === "standalone") {
          if (getGroupSlug(t)) return false;
        } else if (selectedGroup !== "all") {
          if (getGroupSlug(t) !== selectedGroup) return false;
        }

        if (q) {
          const matchName = t.name?.toLowerCase().includes(q);
          const matchCity = t.city?.toLowerCase().includes(q);
          const matchCountry = t.country?.toLowerCase().includes(q);
          const matchGroup = getGroupLabel(t).toLowerCase().includes(q);
          const matchIdent = t.teamIdentifier?.toLowerCase().includes(q);
          if (!matchName && !matchCity && !matchCountry && !matchGroup && !matchIdent) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        // 1. Group wise (owned franchise groups first, sorted alphabetically by group name)
        const groupA = getGroupLabel(a);
        const groupB = getGroupLabel(b);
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
  }, [
    baseList,
    teamQuery,
    selectedSport,
    selectedType,
    selectedTournament,
    selectedGroup,
    eraMaxYearMap,
    teamCanonicalMap,
  ]);

  if (loading && teams.length === 0) {
    return <Skeleton count={12} />;
  }

  const isFiltered =
    Boolean(teamQuery.trim()) ||
    selectedSport !== "all" ||
    selectedType !== "all" ||
    selectedTournament !== "all" ||
    selectedGroup !== "all";

  const resetFilters = () => {
    setTeamQuery("");
    setSelectedSport("all");
    setSelectedType("all");
    setSelectedTournament("all");
    setSelectedGroup("all");
  };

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
    <div className="space-y-6">
      {/* Header & Obsidian Filter Bar (Matches Explore Page) */}
      <section
        className="space-y-4"
        style={{ "--theme-color": "#7c3aed", "--theme-border": "rgba(124, 58, 237, 0.25)" }}
      >
        <div className="section-header-bar">
          <div className="section-header-left">
            <div className="section-icon-tile">
              <Users size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="section-title">Teams</h1>
              <span className="section-count tabular-nums">
                {visibleTeams.length}{" "}
                {viewMode === "active"
                  ? visibleTeams.length === 1
                    ? "Team"
                    : "Teams"
                  : visibleTeams.length === 1
                  ? "Era"
                  : "Eras"}
                {isFiltered ? " matching filters" : " tracked"}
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

            <div className="inline-flex items-center bg-[var(--surface)] border border-[var(--border)] rounded-[8px] p-0.5 gap-0.5">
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
                    tournamentId: selectedTournament !== "all" ? selectedTournament : "",
                    type: selectedType !== "all" ? selectedType : "",
                  })
                }
                className="btn-studio btn-primary !h-8 !px-3 !text-xs"
                title="Add new team"
              >
                <Plus size={13} />
                <span>Team</span>
              </button>
            )}
          </div>
        </div>

        <div className="section-rule" />

        <div className="p-3 sm:p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
            <div className="form-group col-span-2 lg:col-span-1">
              <label htmlFor="teams-search">Team</label>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  id="teams-search"
                  type="search"
                  placeholder="Name, city, country…"
                  value={teamQuery}
                  onChange={(e) => setTeamQuery(e.target.value)}
                  className="form-control !pl-9 !min-h-[40px]"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="teams-sport">Sport</label>
              <Picklist
                id="teams-sport"
                value={selectedSport}
                onChange={(val) => {
                  setSelectedSport(val);
                  setSelectedTournament("all");
                  setSelectedGroup("all");
                }}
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
              <label htmlFor="teams-type">Type</label>
              <Picklist
                id="teams-type"
                value={selectedType}
                onChange={(val) => {
                  setSelectedType(val);
                  setSelectedTournament("all");
                }}
                options={[
                  { value: "all", label: "All Types" },
                  { value: "National", label: "National Teams" },
                  { value: "League", label: "Club & Franchise" },
                ]}
              />
            </div>

            <div className="form-group">
              <label htmlFor="teams-comp">Competition</label>
              <Picklist
                id="teams-comp"
                value={selectedTournament}
                onChange={setSelectedTournament}
                options={[
                  { value: "all", label: "All Competitions" },
                  ...filteredTournaments.map((t) => ({
                    value: t._id,
                    label: t.name,
                    sub: t.type === "League" ? "Club" : "International",
                    logo: t.imageUrl,
                  })),
                ]}
                searchable
              />
            </div>

            <div className="form-group">
              <label htmlFor="teams-group">Owner Group</label>
              <Picklist
                id="teams-group"
                value={selectedGroup}
                onChange={setSelectedGroup}
                options={[
                  { value: "all", label: "All Teams" },
                  { value: "standalone", label: "Standalone Only" },
                  ...ownerGroupOptions,
                ]}
                searchable
              />
            </div>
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
                      {items.length}{" "}
                      {viewMode === "active"
                        ? items.length === 1
                          ? "Team"
                          : "Teams"
                        : items.length === 1
                        ? "Era"
                        : "Eras"}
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
          <h3 className="text-lg font-bold text-[var(--text)]">No teams match your filters</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto mt-1">
            Try adjusting your search or clearing the active filters.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="btn-studio btn-ghost"
              >
                Clear Filters
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => openCreateTeamModal({ role: "general" })}
                className="btn-studio btn-primary"
              >
                <Plus size={16} />
                <span>Add Team</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Atmospheric Showcase Modal */}
      <TeamQuickModal team={inspectedTeam} onClose={() => setInspectedTeam(null)} />
    </div>
  );
}
