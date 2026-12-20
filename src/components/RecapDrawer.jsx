import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { X, CalendarRange, Trophy, ArrowUpRight } from "lucide-react";
import Logo from "./Logo";
import { useSports } from "../context/SportsContext";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";
import {
  extractEditionYear,
  buildEraMaxYearMap,
  sortErasByLatest,
} from "../utils/helpers";

/**
 * Right-Anchored Studio Slide-Over Drawer for Season / Honours Recap (MD Section 6D)
 */
export default function RecapDrawer({ isOpen, onClose }) {
  const { leagues, sports, teams } = useSports();
  const [selectedYear, setSelectedYear] = useState("all");

  const backdropHandlers = useOverlayClose(onClose, isOpen);
  useEscapeClose(isOpen, onClose, 220);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  const years = useMemo(() => {
    const set = new Set();
    leagues.forEach((l) => {
      const y = extractEditionYear(l);
      if (y > 0) set.add(y);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [leagues]);

  const filteredEditions = useMemo(() => {
    return leagues
      .filter((l) => {
        if (selectedYear === "all") return true;
        return extractEditionYear(l) === Number(selectedYear);
      })
      .sort((a, b) => extractEditionYear(b) - extractEditionYear(a));
  }, [leagues, selectedYear]);

  const { uniqueComps, uniqueWinners, topChampion, sportBars } = useMemo(() => {
    const compSet = new Set();
    const winnerSet = new Set();
    const winCounts = new Map();
    const sportMap = new Map();

    const resolveCanonical = (rawTeam, sportFallback = "") => {
      if (!rawTeam) return null;
      const tmId = String(rawTeam._id || rawTeam);
      const teamDoc =
        teams.find((t) => String(t._id) === tmId) ||
        (typeof rawTeam === "object" ? rawTeam : null);
      if (!teamDoc) return null;

      const sId = String(teamDoc.sport?._id || teamDoc.sport || sportFallback || "");
      const ident = String(teamDoc.teamIdentifier || "").trim().toLowerCase();
      const nameNorm = String(teamDoc.name || "").trim().toLowerCase();

      const eras = teams.filter((c) => {
        const cS = String(c.sport?._id || c.sport || "");
        if (sId && cS && sId !== cS) return false;
        const cIdent = String(c.teamIdentifier || "").trim().toLowerCase();
        const cName = String(c.name || "").trim().toLowerCase();
        if (ident && cIdent && ident === cIdent) return true;
        if (nameNorm && cName && nameNorm === cName) return true;
        return String(c._id) === String(teamDoc._id);
      });

      const sorted = sortErasByLatest(eras, eraMaxYearMap);
      const primary = sorted[0] || teamDoc;
      const key = `${sId}___${String(primary.teamIdentifier || primary.name || primary._id)
        .trim()
        .toLowerCase()}`;
      return { primary, key };
    };

    filteredEditions.forEach((ed) => {
      const tId = ed.tournament?._id || ed.tournament;
      if (tId) compSet.add(String(tId));

      const sId = ed.sport?._id || ed.sport || ed.tournament?.sport?._id || ed.tournament?.sport || "";
      const sName = ed.sport?.name || ed.tournament?.sport?.name || "Other";
      sportMap.set(sName, (sportMap.get(sName) || 0) + 1);

      (ed.teams || []).forEach((t) => {
        if (t.position === 1 || (ed.shared && t.position === 2)) {
          const canon = resolveCanonical(t.team, sId);
          if (canon) {
            winnerSet.add(canon.key);
            const cur = winCounts.get(canon.key) || { team: canon.primary, count: 0 };
            winCounts.set(canon.key, {
              team: cur.team?.isCurrent ? cur.team : canon.primary,
              count: cur.count + 1,
            });
          }
        }
      });
    });

    const top = Array.from(winCounts.values()).sort((a, b) => b.count - a.count)[0] || null;
    const maxSportCount = Math.max(1, ...Array.from(sportMap.values()));
    const bars = Array.from(sportMap.entries())
      .map(([name, count]) => ({ name, count, pct: Math.round((count / maxSportCount) * 100) }))
      .sort((a, b) => b.count - a.count);

    return {
      uniqueComps: compSet.size,
      uniqueWinners: winnerSet.size,
      topChampion: top,
      sportBars: bars,
    };
  }, [filteredEditions, teams, eraMaxYearMap]);

  if (!isOpen) return null;

  return (
    <div
      className="psn-drawer-backdrop"
      onPointerDown={backdropHandlers.onPointerDown}
      onClick={backdropHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Honours and Season Recap"
    >
      <aside className="psn-drawer" onClick={(e) => e.stopPropagation()}>
        <header className="psn-drawer-header">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[9px] bg-[rgba(96,165,250,0.14)] border border-[rgba(96,165,250,0.3)] grid place-items-center text-[#60a5fa] shrink-0">
              <CalendarRange size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--text)] leading-tight truncate">
                Honours Recap
              </h2>
              <span className="text-xs text-[var(--text-muted)] block">
                {selectedYear === "all" ? "All-Time Archive" : `${selectedYear} Season Highlights`}
              </span>
            </div>
          </div>

          <button type="button" className="btn-icon shrink-0" onClick={onClose} aria-label="Close drawer">
            <X size={16} />
          </button>
        </header>

        <div className="psn-drawer-body">
          {/* Year Selector Pill Rail */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedYear("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedYear === "all"
                  ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
              }`}
            >
              All Years
            </button>
            {years.slice(0, 20).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(String(yr))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedYear === String(yr)
                    ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                    : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {/* 3-Card Bento KPI Grid */}
          <div className="psn-bento-grid">
            <div className="psn-bento-card">
              <span className="stat-kicker block">Editions</span>
              <b className="text-2xl font-bold text-[var(--text)] tabular-nums mt-1 block">
                {filteredEditions.length}
              </b>
            </div>
            <div className="psn-bento-card">
              <span className="stat-kicker block">Competitions</span>
              <b className="text-2xl font-bold text-[#60a5fa] tabular-nums mt-1 block">
                {uniqueComps}
              </b>
            </div>
            <div className="psn-bento-card">
              <span className="stat-kicker block">Champions</span>
              <b className="text-2xl font-bold text-[#4ade80] tabular-nums mt-1 block">
                {uniqueWinners}
              </b>
            </div>
          </div>

          {/* Blurred Spotlight Card for #1 Champion */}
          {topChampion && (
            <div className="recap-spotlight">
              {topChampion.team.imageUrl && (
                <img
                  src={topChampion.team.imageUrl}
                  alt=""
                  className="recap-spotlight-bg"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="recap-spotlight-scrim" />
              <div className="relative z-10 flex items-center gap-3.5 w-full min-w-0">
                <Logo url={topChampion.team.imageUrl} label={topChampion.team.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <span className="studio-pill gold mb-1.5">#1 Top Champion</span>
                  <Link
                    to={`/team/${topChampion.team._id}`}
                    onClick={onClose}
                    className="block text-base font-bold text-white hover:text-[#c4b5fd] truncate"
                  >
                    {topChampion.team.name}
                  </Link>
                  <span className="text-xs text-[var(--text)]/85 tabular-nums block mt-0.5">
                    {topChampion.count} {topChampion.count === 1 ? "title" : "titles"} in selected window
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Sport Distribution Bar Breakdown */}
          {sportBars.length > 0 && (
            <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="stat-kicker">Editions by sport</span>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {sports.length} total sports
                </span>
              </div>
              <div className="space-y-2">
                {sportBars.map((bar) => (
                  <div key={bar.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text)]">{bar.name}</span>
                      <span className="tabular-nums text-[var(--text-muted)]">{bar.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface2)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8b5cf6] to-[#60a5fa]"
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clickable Recent Champions Feed */}
          <div className="space-y-2">
            <span className="stat-kicker block">Crowned Editions ({filteredEditions.length})</span>
            {filteredEditions.length > 0 ? (
              <div className="space-y-2">
                {filteredEditions.slice(0, 25).map((ed) => {
                  const winTeam = ed.teams?.find((t) => t.position === 1)?.team;
                  const tour = ed.tournament;
                  return (
                    <Link
                      key={ed._id}
                      to={tour ? `/competition/${tour._id}` : "/"}
                      onClick={onClose}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-hover)] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Logo
                          url={winTeam?.imageUrl || ed.leagueImageUrl || tour?.imageUrl}
                          label={winTeam?.name || tour?.name || ed.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <span className="block text-sm font-semibold text-[var(--text)] truncate">
                            {winTeam?.name || "Upcoming / TBD"}
                          </span>
                          <span className="block text-xs text-[var(--text-muted)] truncate">
                            {tour?.name || ed.name} · {ed.season || ed.year}
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight size={14} className="text-[var(--text-muted)] shrink-0" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
                <Trophy size={24} className="mx-auto mb-2 opacity-40" />
                No editions recorded for this year.
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
