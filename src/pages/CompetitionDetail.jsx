import React, { useState, useMemo, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { useSports } from "../context/SportsContext";
import Logo from "../components/Logo";
import Skeleton from "../components/Skeleton";
import { Plus, Edit2, Trash2, Trophy, Calendar, Crown, ArrowLeft } from "lucide-react";
import {
  formatLocation,
  extractEditionYear,
  buildEraMaxYearMap,
  getEraRecencyScore,
  sortErasByLatest,
} from "../utils/helpers";

export default function CompetitionDetail() {
  const { id } = useParams();
  const {
    tournaments,
    teams,
    leagues,
    loading,
    isAdmin,
    openAddEditionModal,
    openEditEditionModal,
    openEditTournamentModal,
    openDeleteConfirmModal,
  } = useSports();

  const [historyView, setHistoryView] = useState("timeline"); // "timeline" | "summary"

  const tournament = tournaments.find((t) => t._id === id);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  // Filter editions for this tournament, always newest first
  const compEditions = useMemo(() => {
    return leagues
      .filter((l) => (l.tournament?._id || l.tournament) === id)
      .sort((a, b) => extractEditionYear(b) - extractEditionYear(a));
  }, [leagues, id]);

  const resolveTeam = useCallback(
    (tm) => {
      if (!tm) return null;
      const tmId = String(tm._id || tm);
      const found = teams.find((t) => String(t._id) === tmId);
      if (found) return found;
      if (typeof tm === "object" && tm.name) return tm;
      return null;
    },
    [teams]
  );

  // Canonical team resolver across all eras (prefers active era, then latest era even if all eras inactive)
  const getCanonicalTeam = useCallback(
    (rawTeam) => {
      if (!rawTeam) return null;
      const tmId = String(rawTeam._id || rawTeam);
      const teamDoc =
        teams.find((t) => String(t._id) === tmId) ||
        (typeof rawTeam === "object" ? rawTeam : null);
      if (!teamDoc) return null;

      const sportId = String(
        teamDoc.sport?._id || teamDoc.sport || tournament?.sport?._id || tournament?.sport || ""
      );
      const ident = String(teamDoc.teamIdentifier || "").trim().toLowerCase();
      const nameNorm = String(teamDoc.name || "").trim().toLowerCase();

      const eras = teams.filter((candidate) => {
        const cSportId = String(candidate.sport?._id || candidate.sport || "");
        if (sportId && cSportId && sportId !== cSportId) return false;
        const cIdent = String(candidate.teamIdentifier || "").trim().toLowerCase();
        const cName = String(candidate.name || "").trim().toLowerCase();
        if (ident && cIdent && ident === cIdent) return true;
        if (nameNorm && cName && nameNorm === cName) return true;
        return String(candidate._id) === String(teamDoc._id);
      });

      const sortedEras = sortErasByLatest(eras, eraMaxYearMap);
      const primary = sortedEras[0] || teamDoc;
      const canonicalKey = `${sportId}___${String(primary.teamIdentifier || primary.name || primary._id)
        .trim()
        .toLowerCase()}`;

      return { primary, canonicalKey, allEras: eras };
    },
    [teams, tournament, eraMaxYearMap]
  );

  const timelineEditions = useMemo(() => {
    return compEditions.map((edition) => {
      const winPos = edition.teams?.find((t) => t.position === 1);
      const ruPos = edition.teams?.find((t) => t.position === 2);
      return {
        ...edition,
        winner: resolveTeam(winPos?.team),
        runnerUp: resolveTeam(ruPos?.team),
      };
    });
  }, [compEditions, resolveTeam]);

  const summaryLeaderboard = useMemo(() => {
    const tallyMap = new Map();

    const updateLeaderboardTeam = (entry, repTeam) => {
      if (!entry.team) {
        entry.team = repTeam;
        return;
      }
      if (entry.team._id === repTeam._id) return;

      const scoreEntry = getEraRecencyScore(entry.team, eraMaxYearMap);
      const scoreRep = getEraRecencyScore(repTeam, eraMaxYearMap);
      const repIsBetter =
        (!entry.team.isCurrent && repTeam.isCurrent) ||
        (Boolean(entry.team.isCurrent) === Boolean(repTeam.isCurrent) &&
          (scoreRep.maxYear > scoreEntry.maxYear ||
            (scoreRep.maxYear === scoreEntry.maxYear &&
              scoreRep.createdTime >= scoreEntry.createdTime)));
      if (repIsBetter) entry.team = repTeam;
    };

    compEditions.forEach((edition) => {
      const winPos = edition.teams?.find((t) => t.position === 1);
      const ruPos = edition.teams?.find((t) => t.position === 2);
      const yrLabel = edition.season || edition.year;

      if (winPos) {
        const winTeam = resolveTeam(winPos.team);
        if (winTeam) {
          const canonical = getCanonicalTeam(winTeam);
          const key = canonical?.canonicalKey || String(winTeam.teamIdentifier || winTeam._id);
          const repTeam = canonical?.primary || winTeam;
          if (!tallyMap.has(key)) tallyMap.set(key, { team: repTeam, wins: [], runnerUps: [] });
          const entry = tallyMap.get(key);
          updateLeaderboardTeam(entry, repTeam);
          entry.wins.push({ year: yrLabel, editionId: edition._id });
        }
      }

      if (ruPos) {
        const ruTeam = resolveTeam(ruPos.team);
        if (ruTeam) {
          const canonical = getCanonicalTeam(ruTeam);
          const key = canonical?.canonicalKey || String(ruTeam.teamIdentifier || ruTeam._id);
          const repTeam = canonical?.primary || ruTeam;
          if (!tallyMap.has(key)) tallyMap.set(key, { team: repTeam, wins: [], runnerUps: [] });
          const entry = tallyMap.get(key);
          updateLeaderboardTeam(entry, repTeam);
          if (edition.shared) entry.wins.push({ year: yrLabel, editionId: edition._id });
          else entry.runnerUps.push({ year: yrLabel, editionId: edition._id });
        }
      }
    });

    return Array.from(tallyMap.values()).sort((a, b) => {
      const diffWins = b.wins.length - a.wins.length;
      if (diffWins !== 0) return diffWins;
      const diffRu = b.runnerUps.length - a.runnerUps.length;
      if (diffRu !== 0) return diffRu;
      return (a.team.name || "").localeCompare(b.team.name || "");
    });
  }, [compEditions, resolveTeam, getCanonicalTeam, eraMaxYearMap]);

  const finalistCount = useMemo(() => {
    const finalistSet = new Set();
    compEditions.forEach((edition) => {
      (edition.teams || []).forEach((t) => {
        if (t.position === 1 || t.position === 2) {
          const tm = resolveTeam(t.team);
          if (tm) {
            const canonical = getCanonicalTeam(tm);
            finalistSet.add(canonical?.canonicalKey || String(tm.teamIdentifier || tm._id));
          }
        }
      });
    });
    return finalistSet.size;
  }, [compEditions, resolveTeam, getCanonicalTeam]);

  const mostSuccessfulTeam =
    summaryLeaderboard.length > 0 && summaryLeaderboard[0].wins.length > 0
      ? summaryLeaderboard[0]
      : null;

  if (loading && tournaments.length === 0) {
    return <Skeleton count={6} />;
  }

  if (!tournament) {
    return (
      <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
        <h2 className="text-lg font-bold text-[var(--text)]">Competition Not Found</h2>
        <Link to="/" className="btn-studio btn-ghost mt-4 inline-flex">
          <ArrowLeft size={15} /> Back to Dashboard
        </Link>
      </div>
    );
  }

  const reigningEdition = compEditions[0];
  const reigningWinnerPos = reigningEdition?.teams?.find((t) => t.position === 1);
  const reigningWinner = resolveTeam(reigningWinnerPos?.team);

  const winnerCount = summaryLeaderboard.filter((item) => item.wins.length > 0).length;

  return (
    <div className="space-y-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-white transition-colors"
      >
        <ArrowLeft size={14} /> Dashboard
      </Link>

      {/* Atmospheric Competition Hero */}
      <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {tournament.imageUrl && (
          <img
            src={tournament.imageUrl}
            alt=""
            className="gd-stage-bg opacity-65"
            referrerPolicy="no-referrer"
            onError={(e) => (e.target.style.display = "none")}
          />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(125deg, rgba(15, 15, 19, 0.85) 0%, rgba(26, 26, 36, 0.94) 65%, rgba(26, 26, 36, 0.98) 100%)",
          }}
        />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-7">
          <Logo url={tournament.imageUrl} label={tournament.name} size="xl" />

          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="studio-pill green">{tournament.sport?.name || "Sport"}</span>
              <span className="studio-pill">
                {tournament.type === "League" ? "Club League" : "International"}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openEditTournamentModal(tournament)}
                  className="btn-studio btn-psn !h-7 !px-2.5 !text-xs"
                  title="Edit competition details"
                >
                  <Edit2 size={12} />
                  <span>Edit Competition</span>
                </button>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-2.5 leading-tight">
              {tournament.name}
            </h1>

            {/* Compact KPI Strip */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-5 max-w-lg mx-auto sm:mx-0">
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Editions</span>
                <b className="text-xl sm:text-2xl font-bold text-[var(--text)] tabular-nums mt-0.5 block">
                  {compEditions.length}
                </b>
              </div>
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Champions</span>
                <b className="text-xl sm:text-2xl font-bold text-[#4ade80] tabular-nums mt-0.5 block">
                  {winnerCount}
                </b>
              </div>
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Latest</span>
                <b className="text-xl sm:text-2xl font-bold text-[#fbbf24] tabular-nums mt-0.5 block truncate">
                  {reigningEdition?.season || reigningEdition?.year || "—"}
                </b>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Finals & Honours Archive */}
      <section className="space-y-4">
        <div className="section-header-bar">
          <div className="section-header-left">
            <div
              className="section-icon-tile"
              style={{ "--theme-color": "#d97706", "--theme-border": "rgba(217, 119, 6, 0.25)" }}
            >
              <Crown size={20} />
            </div>
            <div>
              <h2 className="section-title">Winners &amp; Runners-up</h2>
              <span className="section-count">
                {historyView === "timeline" ? "Newest-first timeline" : "All-time honours table"}
              </span>
            </div>
          </div>

          <div className="inline-flex items-center bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-1 gap-1">
            <button
              type="button"
              className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                historyView === "timeline"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-white"
              }`}
              onClick={() => setHistoryView("timeline")}
            >
              <Calendar size={14} />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                historyView === "summary"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-white"
              }`}
              onClick={() => setHistoryView("summary")}
            >
              <Crown size={14} />
              <span>All-Time Summary</span>
            </button>
          </div>
        </div>

        <div
          className="section-rule"
          style={{ "--theme-color": "#d97706", "--theme-border": "rgba(217, 119, 6, 0.25)" }}
        />

        {/* Snapshot Strip (Without runner-up on Reigning Champion) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] flex items-center gap-3.5">
            {mostSuccessfulTeam ? (
              <Logo
                url={mostSuccessfulTeam.team?.imageUrl}
                label={mostSuccessfulTeam.team?.name}
                size="md"
              />
            ) : (
              <div className="w-12 h-12 rounded-[10px] bg-[var(--surface2)] border border-[var(--border)] grid place-items-center">
                <Crown size={18} className="text-[#fbbf24]" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="stat-kicker block">Most Successful Club</span>
              {mostSuccessfulTeam ? (
                <>
                  <Link
                    to={`/team/${mostSuccessfulTeam.team?._id}`}
                    className="block text-sm font-bold text-[var(--text)] hover:text-[#c4b5fd] truncate mt-0.5"
                  >
                    {mostSuccessfulTeam.team?.name}
                  </Link>
                  <span className="text-xs font-semibold text-[#fbbf24] tabular-nums">
                    {mostSuccessfulTeam.wins.length}{" "}
                    {mostSuccessfulTeam.wins.length === 1 ? "Title" : "Titles"}
                    {mostSuccessfulTeam.runnerUps.length > 0 && (
                      <span className="text-[var(--text-muted)]">
                        {" "}
                        · {mostSuccessfulTeam.runnerUps.length} RU
                      </span>
                    )}
                  </span>
                </>
              ) : (
                <span className="text-xs text-[var(--text-muted)] mt-1 block">No champions yet</span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] flex items-center gap-3.5">
            {reigningWinner ? (
              <Logo url={reigningWinner.imageUrl} label={reigningWinner.name} size="md" />
            ) : (
              <div className="w-12 h-12 rounded-[10px] bg-[var(--surface2)] border border-[var(--border)] grid place-items-center">
                <Trophy size={18} className="text-[#4ade80]" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="stat-kicker block">
                Reigning Champion ({reigningEdition?.season || reigningEdition?.year || "—"})
              </span>
              {reigningWinner ? (
                <>
                  <Link
                    to={`/team/${reigningWinner._id}`}
                    className="block text-sm font-bold text-[var(--text)] hover:text-[#c4b5fd] truncate mt-0.5"
                  >
                    {reigningWinner.name}
                  </Link>
                  <span className="text-xs font-semibold text-[#4ade80]">
                    {reigningEdition?.shared ? "Joint Champions" : "Defending Champions"}
                  </span>
                </>
              ) : (
                <span className="text-xs text-[var(--text-muted)] mt-1 block">No champion data</span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-around">
            <div className="text-center">
              <b className="block text-2xl font-bold text-[var(--text)] tabular-nums leading-none">
                {compEditions.length}
              </b>
              <span className="stat-kicker mt-1.5 block">Editions</span>
            </div>
            <div className="w-px h-9 bg-[var(--border)]" />
            <div className="text-center">
              <b className="block text-2xl font-bold text-[var(--text)] tabular-nums leading-none">
                {finalistCount}
              </b>
              <span className="stat-kicker mt-1.5 block">Finalists</span>
            </div>
          </div>
        </div>

        {/* Compact Newest-First Timeline */}
        {historyView === "timeline" && (
          <div>
            {timelineEditions.length === 0 ? (
              <div className="p-8 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
                <Calendar size={26} className="mx-auto mb-2 opacity-40" />
                No tournament editions recorded yet.
              </div>
            ) : (
              <div className="comp-timeline-scroll">
                <div className="comp-timeline-track">
                  {timelineEditions.map((edition, idx) => {
                    const win = edition.winner;
                    const ru = edition.runnerUp;
                    const isShared = edition.shared;

                    return (
                      <div className="comp-timeline-node" key={edition._id || idx}>
                        <div className="comp-node-dot" />
                        <span className="comp-node-badge">{edition.season || edition.year}</span>

                        <div className="comp-timeline-card">
                          {win ? (
                            <Link
                              to={`/team/${win._id}`}
                              className="comp-timeline-row"
                              title={`Winner: ${win.name}`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Logo url={win.imageUrl} label={win.name} size="xs" />
                                <span className="text-xs font-semibold text-[var(--text)] truncate">
                                  {win.name}
                                </span>
                              </div>
                              <span className="studio-pill gold !px-1.5 !py-0.5 !text-[10px]">W</span>
                            </Link>
                          ) : (
                            <div className="comp-timeline-row text-xs text-[var(--text-muted)]">
                              Winner not set
                            </div>
                          )}

                          {ru ? (
                            <Link
                              to={`/team/${ru._id}`}
                              className="comp-timeline-row"
                              title={isShared ? `Joint Winner: ${ru.name}` : `Runner-up: ${ru.name}`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Logo url={ru.imageUrl} label={ru.name} size="xs" />
                                <span className="text-xs font-medium text-[var(--text-muted)] truncate">
                                  {ru.name}
                                </span>
                              </div>
                              <span
                                className={`studio-pill ${isShared ? "gold" : ""} !px-1.5 !py-0.5 !text-[10px]`}
                              >
                                {isShared ? "W" : "RU"}
                              </span>
                            </Link>
                          ) : (
                            <div className="comp-timeline-row text-xs text-[var(--text-muted)]">
                              Runner-up not set
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* All-Time Summary Table (All seasons displayed with proper gaps, no +N truncation) */}
        {historyView === "summary" && (
          <div>
            {summaryLeaderboard.length === 0 ? (
              <div className="p-8 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
                <Crown size={26} className="mx-auto mb-2 opacity-40" />
                No tournament honours recorded yet.
              </div>
            ) : (
              <div className="comp-summary-table-wrap">
                <table className="comp-summary-table">
                  <thead>
                    <tr>
                      <th className="w-12 text-center">#</th>
                      <th className="min-w-[210px]">Club / National Team</th>
                      <th className="text-center w-24">Titles</th>
                      <th className="text-center w-20">RU</th>
                      <th className="text-center w-20">Finals</th>
                      <th className="min-w-[240px]">Winning Seasons</th>
                      <th className="min-w-[200px] hidden sm:table-cell">Runner-up Seasons</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryLeaderboard.map((item, idx) => {
                      const totalFinals = item.wins.length + item.runnerUps.length;
                      const isTop1 = idx === 0 && item.wins.length > 0;
                      const isTop2 = idx === 1 && item.wins.length > 0;
                      const isTop3 = idx === 2 && item.wins.length > 0;
                      const location = formatLocation(item.team.city, item.team.country);

                      return (
                        <tr key={item.team._id || idx} className={isTop1 ? "row-leader" : ""}>
                          <td className="text-center tabular-nums font-bold">
                            {isTop1 ? "🥇" : isTop2 ? "🥈" : isTop3 ? "🥉" : `#${idx + 1}`}
                          </td>
                          <td>
                            <Link
                              to={`/team/${item.team._id}`}
                              className="flex items-center gap-3 group"
                            >
                              <Logo url={item.team.imageUrl} label={item.team.name} size="sm" />
                              <div className="min-w-0">
                                <span className="block font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                                  {item.team.name}
                                </span>
                                {location && (
                                  <span className="block text-xs text-[var(--text-muted)] truncate">
                                    {location}
                                  </span>
                                )}
                              </div>
                            </Link>
                          </td>
                          <td className="text-center tabular-nums">
                            {item.wins.length > 0 ? (
                              <span className="studio-pill gold">{item.wins.length}</span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="text-center tabular-nums">
                            {item.runnerUps.length > 0 ? (
                              <span className="studio-pill">{item.runnerUps.length}</span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="text-center tabular-nums font-semibold text-[var(--text)]">
                            {totalFinals}
                          </td>
                          <td>
                            {item.wins.length > 0 ? (
                              <div className="season-pills-list">
                                {item.wins.map((w, wIdx) => (
                                  <span key={wIdx} className="season-pill win">
                                    {w.year}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="hidden sm:table-cell">
                            {item.runnerUps.length > 0 ? (
                              <div className="season-pills-list">
                                {item.runnerUps.map((ru, ruIdx) => (
                                  <span key={ruIdx} className="season-pill ru">
                                    {ru.year}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Roll of Honour Editions Grid */}
      <section className="space-y-4">
        <div className="section-header-bar">
          <div className="section-header-left">
            <div
              className="section-icon-tile"
              style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
            >
              <Trophy size={20} />
            </div>
            <div>
              <h2 className="section-title">Roll of Honour</h2>
              <span className="section-count tabular-nums">
                {compEditions.length} {compEditions.length === 1 ? "Edition" : "Editions"} · Newest first
              </span>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              className="btn-studio btn-primary"
              onClick={() =>
                openAddEditionModal({
                  tournamentId: tournament._id,
                  sportId: tournament.sport?._id || tournament.sport,
                })
              }
            >
              <Plus size={15} />
              <span>Add Edition</span>
            </button>
          )}
        </div>

        <div
          className="section-rule"
          style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
        />

        {compEditions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {compEditions.map((edition) => {
              const winTeam = edition.teams?.find((t) => t.position === 1)?.team;
              const ruTeam = edition.teams?.find((t) => t.position === 2)?.team;
              const otherParticipants = (edition.teams || []).filter(
                (t) =>
                  t.position !== 1 &&
                  t.position !== 2 &&
                  (t.team?._id || t.team) !== (winTeam?._id || winTeam) &&
                  (t.team?._id || t.team) !== (ruTeam?._id || ruTeam)
              );

              return (
                <div
                  key={edition._id}
                  className="p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Logo
                        url={edition.leagueImageUrl || tournament.imageUrl}
                        label={edition.name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <span className="studio-pill gold tabular-nums">
                          {edition.season || edition.year}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)] mt-1 truncate">
                          {edition.name}
                        </span>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          className="btn-icon edit"
                          title="Edit edition"
                          onClick={() => openEditEditionModal(edition)}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon del"
                          title="Delete edition"
                          onClick={() => openDeleteConfirmModal(edition)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Winner & Runner-up Podium */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-[var(--radius)] bg-[var(--surface2)] border border-[rgba(245,158,11,0.28)]">
                      <span className="stat-kicker text-[#fbbf24] block mb-2">Champions</span>
                      {winTeam ? (
                        <Link to={`/team/${winTeam._id}`} className="flex items-center gap-2.5 group">
                          <Logo url={winTeam.imageUrl} label={winTeam.name} size="sm" />
                          <span className="text-sm font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                            {winTeam.name}
                          </span>
                        </Link>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">Not awarded</span>
                      )}
                    </div>

                    <div
                      className={`p-3 rounded-[var(--radius)] bg-[var(--surface2)] border ${
                        edition.shared ? "border-[rgba(245,158,11,0.28)]" : "border-[var(--border)]"
                      }`}
                    >
                      <span
                        className={`stat-kicker block mb-2 ${
                          edition.shared ? "text-[#fbbf24]" : ""
                        }`}
                      >
                        {edition.shared ? "Joint Champions" : "Runner-up"}
                      </span>
                      {ruTeam ? (
                        <Link to={`/team/${ruTeam._id}`} className="flex items-center gap-2.5 group">
                          <Logo url={ruTeam.imageUrl} label={ruTeam.name} size="sm" />
                          <span className="text-sm font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                            {ruTeam.name}
                          </span>
                        </Link>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">None recorded</span>
                      )}
                    </div>
                  </div>

                  {otherParticipants.length > 0 && (
                    <div className="pt-2.5 border-t border-[var(--border)]">
                      <span className="stat-kicker block mb-2 tabular-nums">
                        Participants ({otherParticipants.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {otherParticipants.map((p) => {
                          const pTeam = p.team;
                          if (!pTeam || typeof pTeam !== "object") return null;
                          return (
                            <Link
                              key={pTeam._id}
                              to={`/team/${pTeam._id}`}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[7px] bg-[var(--surface2)] border border-[var(--border)] hover:border-[var(--border-hover)] text-xs text-[var(--text)]"
                            >
                              <Logo url={pTeam.imageUrl} label={pTeam.name} size="xs" />
                              <span>{pTeam.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
            <Trophy size={32} className="mx-auto mb-3 text-[var(--text-muted)]" />
            <h3 className="text-base font-bold text-[var(--text)]">No editions recorded yet</h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {isAdmin
                ? "Click Add Edition to record the first season for this competition."
                : "Editions will appear here once published."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
