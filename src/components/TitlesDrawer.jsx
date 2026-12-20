import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { X, Crown, Globe, Trophy } from "lucide-react";
import Logo from "./Logo";
import { useSports } from "../context/SportsContext";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";
import { buildEraMaxYearMap, sortErasByLatest } from "../utils/helpers";

/**
 * Right-Anchored Side Panel (2/3 screen width on desktop)
 * Most Titles Leaderboard for National Teams.
 */
export default function TitlesDrawer({ isOpen, onClose }) {
  const { leagues, teams, tournaments } = useSports();

  const backdropHandlers = useOverlayClose(onClose, isOpen);
  useEscapeClose(isOpen, onClose, 220);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  const nationalRanking = useMemo(() => {
    const tourById = new Map();
    tournaments.forEach((t) => tourById.set(String(t._id), t));

    // Group national team records into canonical teams (sport + teamIdentifier), collapsing all eras
    const canonicalMap = new Map();
    const eraIdToCanonicalKey = new Map();

    teams.forEach((tm) => {
      if (tm.type !== "National") return;
      const sportId = String(tm.sport?._id || tm.sport || "");
      const ident = String(tm.teamIdentifier || tm.name || tm._id)
        .trim()
        .toLowerCase();
      const key = `${sportId}___${ident}`;

      if (!canonicalMap.has(key)) {
        canonicalMap.set(key, {
          key,
          sportId,
          eras: [],
        });
      }
      canonicalMap.get(key).eras.push(tm);
      eraIdToCanonicalKey.set(String(tm._id), key);
    });

    canonicalMap.forEach((entry) => {
      const sorted = sortErasByLatest(entry.eras, eraMaxYearMap);
      entry.latestTeam = sorted[0] || entry.eras[0];
    });

    // Collect title wins per canonical national team
    const canonicalWinsMap = new Map();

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
        let cKey = eraIdToCanonicalKey.get(tmId);

        if (!cKey && typeof rawTm === "object" && rawTm && rawTm.type === "National") {
          const sId = String(
            rawTm.sport?._id || rawTm.sport || tourDoc.sport?._id || tourDoc.sport || ""
          );
          const ident = String(rawTm.teamIdentifier || rawTm.name || rawTm._id)
            .trim()
            .toLowerCase();
          cKey = `${sId}___${ident}`;
        }
        if (!cKey || !canonicalMap.has(cKey)) return;

        if (!canonicalWinsMap.has(cKey)) canonicalWinsMap.set(cKey, new Map());
        canonicalWinsMap.get(cKey).set(String(ed._id), tourDoc);
      });
    });

    const list = [];
    canonicalMap.forEach((canon) => {
      const winsEdMap = canonicalWinsMap.get(canon.key);
      if (!winsEdMap || winsEdMap.size === 0) return;

      const tMap = new Map();
      winsEdMap.forEach((tourDoc) => {
        const tId = String(tourDoc._id || tourDoc.name);
        if (!tMap.has(tId)) tMap.set(tId, { tournament: tourDoc, count: 0 });
        tMap.get(tId).count += 1;
      });

      const tournamentsWon = Array.from(tMap.values()).sort(
        (a, b) =>
          b.count - a.count ||
          String(a.tournament?.name || "").localeCompare(String(b.tournament?.name || ""))
      );

      list.push({
        key: canon.key,
        team: canon.latestTeam,
        titlesCount: winsEdMap.size,
        tournamentsWon,
      });
    });

    return list.sort(
      (a, b) =>
        b.titlesCount - a.titlesCount ||
        String(a.team?.name || "").localeCompare(String(b.team?.name || ""))
    );
  }, [leagues, teams, tournaments, eraMaxYearMap]);

  if (!isOpen) return null;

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
                National teams honours ranking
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
        </div>
      </aside>
    </div>
  );
}
