import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { X, Crown, Globe, Shield, Trophy } from "lucide-react";
import Logo from "./Logo";
import { useSports } from "../context/SportsContext";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";
import { buildEraMaxYearMap, sortErasByLatest, extractEditionYear } from "../utils/helpers";

/**
 * Right-Anchored Side Panel (2/3 screen width on desktop)
 * Most Titles Leaderboard with 2 sections:
 *  - National Teams
 *  - Franchise Teams (grouped by ownership; era-wise winning teams only)
 */
export default function TitlesDrawer({ isOpen, onClose }) {
  const { leagues, teams, tournaments } = useSports();
  const [activeSection, setActiveSection] = useState("national"); // "national" | "franchise"

  const backdropHandlers = useOverlayClose(onClose, isOpen);
  useEscapeClose(isOpen, onClose, 220);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  const { nationalRanking, franchiseRanking } = useMemo(() => {
    const teamById = new Map();
    teams.forEach((t) => teamById.set(String(t._id), t));

    const tourById = new Map();
    tournaments.forEach((t) => tourById.set(String(t._id), t));

    // Precompute participation year span per exact Team era _id
    const eraYearsMap = new Map();
    leagues.forEach((l) => {
      const yr = extractEditionYear(l);
      if (yr <= 0 || !Array.isArray(l.teams)) return;
      l.teams.forEach((slot) => {
        const tmId = String(slot.team?._id || slot.team || "");
        if (!tmId) return;
        if (!eraYearsMap.has(tmId)) eraYearsMap.set(tmId, []);
        eraYearsMap.get(tmId).push(yr);
      });
    });

    const formatEraSpan = (era) => {
      const years = [...new Set(eraYearsMap.get(String(era._id)) || [])].sort((a, b) => a - b);
      if (years.length === 0) return era.isCurrent ? "Active" : "";
      const minY = years[0];
      const maxY = years[years.length - 1];
      if (era.isCurrent) return `${minY} – Present`;
      if (minY === maxY) return `${minY}`;
      return `${minY} – ${maxY}`;
    };

    const aggregateTournaments = (edMap) => {
      const tMap = new Map();
      edMap.forEach((tourDoc) => {
        const tId = String(tourDoc._id || tourDoc.name);
        if (!tMap.has(tId)) tMap.set(tId, { tournament: tourDoc, count: 0 });
        tMap.get(tId).count += 1;
      });
      return Array.from(tMap.values()).sort(
        (a, b) =>
          b.count - a.count ||
          String(a.tournament?.name || "").localeCompare(String(b.tournament?.name || ""))
      );
    };

    // ---------------------------------------------------------
    // 1. NATIONAL TEAMS (canonical by sport + teamIdentifier)
    // ---------------------------------------------------------
    const nationalCanonicalMap = new Map();
    const nationalEraToKey = new Map();

    teams.forEach((tm) => {
      if (tm.type !== "National") return;
      const sportId = String(tm.sport?._id || tm.sport || "");
      const ident = String(tm.teamIdentifier || tm.name || tm._id)
        .trim()
        .toLowerCase();
      const key = `${sportId}___${ident}`;

      if (!nationalCanonicalMap.has(key)) {
        nationalCanonicalMap.set(key, { key, sportId, eras: [] });
      }
      nationalCanonicalMap.get(key).eras.push(tm);
      nationalEraToKey.set(String(tm._id), key);
    });

    nationalCanonicalMap.forEach((entry) => {
      const sorted = sortErasByLatest(entry.eras, eraMaxYearMap);
      entry.latestTeam = sorted[0] || entry.eras[0];
    });

    const nationalWinsMap = new Map(); // canonicalKey -> Map(editionId -> tournamentDoc)

    // ---------------------------------------------------------
    // 2. FRANCHISE TEAMS (strictly era-wise wins by exact _id)
    // ---------------------------------------------------------
    const franchiseEraWinsMap = new Map(); // eraId -> { teamDoc, editionWins: Map(editionId -> tourDoc) }

    leagues.forEach((ed) => {
      const rawTour = ed.tournament;
      const tourId = String(rawTour?._id || rawTour || "");
      const tourDoc = tourById.get(tourId) || (typeof rawTour === "object" ? rawTour : null);
      if (!tourDoc) return;

      (ed.teams || []).forEach((slot) => {
        const isWinner = slot.position === 1 || (ed.shared && slot.position === 2);
        if (!isWinner) return;

        const rawTm = slot.team;
        const tmId = String(rawTm?._id || rawTm || "");
        if (!tmId) return;

        const tmDoc = teamById.get(tmId) || (typeof rawTm === "object" ? rawTm : null);
        if (!tmDoc) return;

        if (tmDoc.type === "National") {
          let nKey = nationalEraToKey.get(tmId);
          if (!nKey) {
            const sId = String(
              tmDoc.sport?._id || tmDoc.sport || tourDoc.sport?._id || tourDoc.sport || ""
            );
            const ident = String(tmDoc.teamIdentifier || tmDoc.name || tmDoc._id)
              .trim()
              .toLowerCase();
            nKey = `${sId}___${ident}`;
          }
          if (!nationalWinsMap.has(nKey)) nationalWinsMap.set(nKey, new Map());
          nationalWinsMap.get(nKey).set(String(ed._id), tourDoc);
        } else {
          if (!franchiseEraWinsMap.has(tmId)) {
            franchiseEraWinsMap.set(tmId, {
              teamDoc: tmDoc,
              editionWins: new Map(),
            });
          }
          franchiseEraWinsMap.get(tmId).editionWins.set(String(ed._id), tourDoc);
        }
      });
    });

    const nationalList = [];
    nationalCanonicalMap.forEach((canon) => {
      const winsEdMap = nationalWinsMap.get(canon.key);
      if (!winsEdMap || winsEdMap.size === 0) return;
      nationalList.push({
        key: canon.key,
        team: canon.latestTeam,
        titlesCount: winsEdMap.size,
        tournamentsWon: aggregateTournaments(winsEdMap),
      });
    });

    nationalList.sort(
      (a, b) =>
        b.titlesCount - a.titlesCount ||
        String(a.team?.name || "").localeCompare(String(b.team?.name || ""))
    );

    // Group ONLY winning franchise eras strictly by that specific era's own groupIdentifier/groupName
    const franchiseGroupsMap = new Map();

    franchiseEraWinsMap.forEach(({ teamDoc, editionWins }, eraId) => {
      const winCount = editionWins.size;
      if (winCount === 0) return;

      const rawGroupSlug = String(teamDoc.groupIdentifier || "")
        .trim()
        .toLowerCase();
      const rawGroupName = String(teamDoc.groupName || "").trim();
      const fallbackSlug = rawGroupName
        ? rawGroupName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        : "";
      const groupSlug = rawGroupSlug || fallbackSlug;

      const sportId = String(teamDoc.sport?._id || teamDoc.sport || "");
      const ident = String(teamDoc.teamIdentifier || teamDoc.name || eraId)
        .trim()
        .toLowerCase();

      // Only eras explicitly tagged with the owner group join that group
      const groupKey = groupSlug ? `owner___${groupSlug}` : `club___${sportId}___${ident}`;

      if (!franchiseGroupsMap.has(groupKey)) {
        franchiseGroupsMap.set(groupKey, {
          key: groupKey,
          isOwnerGroup: Boolean(groupSlug),
          groupName: rawGroupName || "",
          eras: [],
          titlesCount: 0,
        });
      }

      const grp = franchiseGroupsMap.get(groupKey);
      if (!grp.groupName && rawGroupName) grp.groupName = rawGroupName;

      grp.eras.push({
        eraId,
        team: teamDoc,
        eraSpan: formatEraSpan(teamDoc),
        titlesCount: winCount,
        tournamentsWon: aggregateTournaments(editionWins),
      });
      grp.titlesCount += winCount;
    });

    const franchiseList = Array.from(franchiseGroupsMap.values())
      .map((g) => {
        const sortedEras = [...g.eras].sort((a, b) => {
          if (b.titlesCount !== a.titlesCount) return b.titlesCount - a.titlesCount;
          const maxA = eraMaxYearMap.get(a.eraId) || 0;
          const maxB = eraMaxYearMap.get(b.eraId) || 0;
          if (maxB !== maxA) return maxB - maxA;
          return String(a.team?.name || "").localeCompare(String(b.team?.name || ""));
        });
        const leadEra = sortedEras[0]?.team;
        return {
          ...g,
          displayName: g.groupName || leadEra?.name || "Franchise",
          sportLabel: leadEra?.sport?.name || "Franchise",
          eras: sortedEras,
        };
      })
      .sort(
        (a, b) =>
          b.titlesCount - a.titlesCount ||
          String(a.displayName || "").localeCompare(String(b.displayName || ""))
      );

    return {
      nationalRanking: nationalList,
      franchiseRanking: franchiseList,
    };
  }, [leagues, teams, tournaments, eraMaxYearMap]);

  if (!isOpen) return null;

  const showNational = activeSection === "national";
  const showFranchise = activeSection === "franchise";

  return (
    <div
      className="psn-drawer-backdrop"
      onPointerDown={backdropHandlers.onPointerDown}
      onClick={backdropHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Most Titles Leaderboard"
    >
      <aside
        className="psn-drawer psn-drawer--leaderboard"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="psn-drawer-header">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[9px] bg-[rgba(251,191,36,0.14)] border border-[rgba(251,191,36,0.35)] grid place-items-center text-[#fbbf24] shrink-0">
              <Crown size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--text)] leading-tight truncate">
                Most Titles Leaderboard
              </h2>
              <span className="text-xs text-[var(--text-muted)] block truncate">
                National teams &amp; franchise era honours
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-icon shrink-0"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X size={16} />
          </button>
        </header>

        <div className="psn-drawer-body">
          {/* 2-Section Switcher (No All Sections) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection("national")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                activeSection === "national"
                  ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
              }`}
            >
              <Globe size={13} />
              <span>National Teams ({nationalRanking.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection("franchise")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                activeSection === "franchise"
                  ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
              }`}
            >
              <Shield size={13} />
              <span>Franchise Teams ({franchiseRanking.length})</span>
            </button>
          </div>

          {/* Section 1: National Teams */}
          {showNational && (
            <section
              className="space-y-3.5"
              style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
            >
              <div className="section-header-bar !mb-0">
                <div className="section-header-left">
                  <div className="section-icon-tile">
                    <Globe size={19} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="section-title !text-lg sm:!text-xl">National Teams</h3>
                    <span className="section-count tabular-nums">
                      {nationalRanking.length}{" "}
                      {nationalRanking.length === 1 ? "Nation" : "Nations"} with titles
                    </span>
                  </div>
                </div>
              </div>

              <div className="section-rule !mb-0" />

              {nationalRanking.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {nationalRanking.map((item, idx) => (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-[var(--radius-lg)] bg-[var(--surface)] border flex flex-col gap-3 ${
                        idx === 0 ? "border-[rgba(251,191,36,0.4)]" : "border-[var(--border)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <Link
                          to={`/team/${item.team._id}`}
                          onClick={onClose}
                          className="flex items-center gap-2.5 min-w-0 flex-1 group"
                        >
                          <span className="w-6 text-center text-xs font-bold tabular-nums shrink-0 text-[var(--text-muted)]">
                            {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                          </span>
                          <Logo url={item.team.imageUrl} label={item.team.name} size="md" />
                          <div className="min-w-0">
                            <span className="block text-sm font-bold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                              {item.team.name}
                            </span>
                            <span className="block text-[11px] text-[var(--text-muted)] truncate">
                              {item.team.sport?.name || "National Team"}
                            </span>
                          </div>
                        </Link>

                        <span className="studio-pill gold tabular-nums shrink-0">
                          {item.titlesCount} {item.titlesCount === 1 ? "Title" : "Titles"}
                        </span>
                      </div>

                      {item.tournamentsWon.length > 0 && (
                        <div className="pt-2.5 border-t border-[var(--border)] space-y-1.5">
                          <span className="stat-kicker block">Tournaments Won</span>
                          <div className="flex flex-wrap items-center gap-2">
                            {item.tournamentsWon.map(({ tournament: tour, count }) => (
                              <Link
                                key={tour._id || tour.name}
                                to={`/competition/${tour._id}`}
                                onClick={onClose}
                                className="relative inline-flex transition-transform hover:scale-110"
                                title={`${tour.name} (${count} ${count === 1 ? "title" : "titles"})`}
                                aria-label={`${tour.name} (${count})`}
                              >
                                <Logo url={tour.imageUrl} label={tour.name} size="compact" />
                                {count > 1 && (
                                  <span className="absolute -bottom-1 -right-1 px-1 min-w-[16px] h-4 rounded-[5px] bg-[#0f0f13] border border-white/25 text-[9px] font-bold text-[#fbbf24] grid place-items-center tabular-nums leading-none">
                                    ×{count}
                                  </span>
                                )}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
                  <Trophy size={22} className="mx-auto mb-2 opacity-40" />
                  No national team titles recorded yet.
                </div>
              )}
            </section>
          )}

          {/* Section 2: Franchise Teams (Era-Wise Winners Only, Grouped by Owner) */}
          {showFranchise && (
            <section
              className="space-y-3.5"
              style={{ "--theme-color": "#d97706", "--theme-border": "rgba(217, 119, 6, 0.25)" }}
            >
              <div className="section-header-bar !mb-0">
                <div className="section-header-left">
                  <div className="section-icon-tile">
                    <Shield size={19} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="section-title !text-lg sm:!text-xl">Franchise Teams</h3>
                    <span className="section-count tabular-nums">
                      {franchiseRanking.length}{" "}
                      {franchiseRanking.length === 1 ? "Group" : "Groups"} · Winning eras only
                    </span>
                  </div>
                </div>
              </div>

              <div className="section-rule !mb-0" />

              {franchiseRanking.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {franchiseRanking.map((group, idx) => (
                    <div
                      key={group.key}
                      className={`p-3.5 rounded-[var(--radius-lg)] bg-[var(--surface)] border flex flex-col gap-3 ${
                        idx === 0 ? "border-[rgba(251,191,36,0.4)]" : "border-[var(--border)]"
                      }`}
                    >
                      {/* Group Header (No Main Group Logo) */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-6 text-center text-xs font-bold tabular-nums shrink-0 text-[var(--text-muted)]">
                            {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                          </span>
                          <div className="min-w-0">
                            <span className="block text-sm font-bold text-[var(--text)] truncate">
                              {group.displayName}
                            </span>
                            <span className="block text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                              {group.eras.length > 1
                                ? `${group.eras.length} Winning Eras in group`
                                : group.sportLabel}
                            </span>
                          </div>
                        </div>

                        <span className="studio-pill gold tabular-nums shrink-0">
                          {group.titlesCount} {group.titlesCount === 1 ? "Title" : "Titles"}
                        </span>
                      </div>

                      {/* Era-Wise Breakdown (Only Eras Related to Group That Won >= 1 Title) */}
                      <div className="rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] divide-y divide-[var(--border)]">
                        {group.eras.map((eraItem) => (
                          <div
                            key={eraItem.eraId}
                            className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                          >
                            <Link
                              to={`/team/${eraItem.team._id}`}
                              onClick={onClose}
                              className="flex items-center gap-2.5 min-w-0 flex-1 group"
                            >
                              <Logo
                                url={eraItem.team.imageUrl}
                                label={eraItem.team.name}
                                size="compact"
                              />
                              <div className="min-w-0">
                                <span className="block text-xs font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                                  {eraItem.team.name}
                                </span>
                                <span className="block text-[11px] text-[#fbbf24] font-semibold tabular-nums truncate">
                                  {eraItem.titlesCount}{" "}
                                  {eraItem.titlesCount === 1 ? "Title" : "Titles"}
                                  {eraItem.eraSpan && (
                                    <span className="text-[var(--text-muted)] font-normal">
                                      {" "}
                                      · {eraItem.eraSpan}
                                    </span>
                                  )}
                                </span>
                              </div>
                            </Link>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {eraItem.tournamentsWon.map(({ tournament: tour, count }) => (
                                <Link
                                  key={tour._id || tour.name}
                                  to={`/competition/${tour._id}`}
                                  onClick={onClose}
                                  className="relative inline-flex transition-transform hover:scale-110"
                                  title={`${eraItem.team.name}${
                                    eraItem.eraSpan ? ` (${eraItem.eraSpan})` : ""
                                  } · ${tour.name} (${count} ${
                                    count === 1 ? "title" : "titles"
                                  })`}
                                  aria-label={`${tour.name} (${count})`}
                                >
                                  <Logo url={tour.imageUrl} label={tour.name} size="compact" />
                                  {count > 1 && (
                                    <span className="absolute -bottom-1 -right-1 px-1 min-w-[16px] h-4 rounded-[5px] bg-[#0f0f13] border border-white/25 text-[9px] font-bold text-[#fbbf24] grid place-items-center tabular-nums leading-none">
                                      ×{count}
                                    </span>
                                  )}
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
                  <Trophy size={22} className="mx-auto mb-2 opacity-40" />
                  No franchise titles recorded yet.
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
