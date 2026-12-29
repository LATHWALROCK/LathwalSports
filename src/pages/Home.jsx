import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useSports } from "../context/SportsContext";
import Skeleton from "../components/Skeleton";
import Logo from "../components/Logo";
import CompetitionQuickModal from "../components/CompetitionQuickModal";
import EditionQuickModal from "../components/EditionQuickModal";
import TeamQuickModal from "../components/TeamQuickModal";
import {
  extractEditionYear,
  hashTitle,
  posterTitleScale,
  buildEraMaxYearMap,
  sortErasByLatest,
} from "../utils/helpers";
import { Trophy, Compass, Users, ArrowRight, Plus, Layers, Crown } from "lucide-react";

export default function Home() {
  const { sports, tournaments, teams, leagues, loading, isAdmin, openAddEditionModal } =
    useSports();

  const [inspectedCompetition, setInspectedCompetition] = useState(null);
  const [inspectedEdition, setInspectedEdition] = useState(null);
  const [inspectedTeam, setInspectedTeam] = useState(null);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  // Precompute edition counts & latest editions
  const { latestEditions, topCompetitions, topTeams, distinctTeamsCount, sportSummary } =
    useMemo(() => {
      const compCountMap = new Map();
      tournaments.forEach((t) => compCountMap.set(String(t._id), 0));

      const sortedEditions = [...leagues].sort((a, b) => {
        const diff = extractEditionYear(b) - extractEditionYear(a);
        if (diff !== 0) return diff;
        return String(a.tournament?.name || a.name || "").localeCompare(
          String(b.tournament?.name || b.name || "")
        );
      });

      const titleWinsMap = new Map();
      const ruFinishesMap = new Map();
      const partsMap = new Map();

      leagues.forEach((l) => {
        const tourId = String(l.tournament?._id || l.tournament || "");
        if (tourId) compCountMap.set(tourId, (compCountMap.get(tourId) || 0) + 1);

        (l.teams || []).forEach((item) => {
          const tId = String(item.team?._id || item.team || "");
          if (!tId) return;
          partsMap.set(tId, (partsMap.get(tId) || 0) + 1);
          if (item.position === 1 || (l.shared && item.position === 2)) {
            titleWinsMap.set(tId, (titleWinsMap.get(tId) || 0) + 1);
          } else if (item.position === 2) {
            ruFinishesMap.set(tId, (ruFinishesMap.get(tId) || 0) + 1);
          }
        });
      });

      const topComps = [...tournaments]
        .sort((a, b) => {
          const diff =
            (compCountMap.get(String(b._id)) || 0) - (compCountMap.get(String(a._id)) || 0);
          if (diff !== 0) return diff;
          return (a.name || "").localeCompare(b.name || "");
        })
        .slice(0, 6);

      // Distinct teams sorted by total titles
      const teamGroups = new Map();
      teams.forEach((t) => {
        const sportId = String(t.sport?._id || t.sport || "");
        const ident = String(t.teamIdentifier || t.name || t._id || "")
          .trim()
          .toLowerCase();
        const key = `${sportId}___${ident}`;
        if (!teamGroups.has(key)) teamGroups.set(key, { key, eras: [] });
        teamGroups.get(key).eras.push(t);
      });

      const distinctList = Array.from(teamGroups.values()).map((g) => {
        const sortedEras = sortErasByLatest(g.eras, eraMaxYearMap);
        const primary = sortedEras[0] || g.eras[0];
        let totalTitles = 0;
        let totalRus = 0;
        let totalParts = 0;
        g.eras.forEach((era) => {
          const id = String(era._id);
          totalTitles += titleWinsMap.get(id) || 0;
          totalRus += ruFinishesMap.get(id) || 0;
          totalParts += partsMap.get(id) || 0;
        });

        return {
          ...primary,
          uniqueKey: g.key,
          erasCount: g.eras.length,
          totalTitles,
          totalRus,
          totalParts,
        };
      });

      const sortedTeams = [...distinctList]
        .sort((a, b) => {
          const diff = (b.totalTitles || 0) - (a.totalTitles || 0);
          if (diff !== 0) return diff;
          return (a.name || "").localeCompare(b.name || "");
        })
        .slice(0, 6);

      const sportBreakdown = sports
        .map((s) => {
          const sId = String(s._id);
          const compCount = tournaments.filter(
            (t) => String(t.sport?._id || t.sport || "") === sId
          ).length;
          const edCount = leagues.filter((l) => {
            const lSport = l.sport?._id || l.sport || l.tournament?.sport?._id || l.tournament?.sport;
            return String(lSport || "") === sId;
          }).length;
          return { sport: s, compCount, edCount };
        })
        .filter((item) => item.compCount > 0 || item.edCount > 0)
        .sort((a, b) => b.compCount - a.compCount || b.edCount - a.edCount);

      return {
        latestEditions: sortedEditions.slice(0, 6),
        topCompetitions: topComps,
        topTeams: sortedTeams,
        distinctTeamsCount: distinctList.length,
        sportSummary: sportBreakdown,
      };
    }, [sports, tournaments, teams, leagues, eraMaxYearMap]);

  if (loading && tournaments.length === 0 && leagues.length === 0) {
    return <Skeleton count={12} />;
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {/* Subtle ambient gradient & spotlight */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 88% 14%, rgba(124, 58, 237, 0.22), transparent 46%), radial-gradient(circle at 12% 90%, rgba(22, 163, 74, 0.14), transparent 44%), linear-gradient(135deg, rgba(15, 15, 19, 0.72) 0%, rgba(26, 26, 36, 0.96) 100%)",
          }}
        />

        <div className="relative z-10 p-5 sm:p-8 space-y-6">
          <div className="max-w-2xl space-y-3">
            <span className="studio-pill purple">
              <Crown size={11} />
              Roll of Honour &amp; Crest Archive
            </span>

            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Every Season. Every Crest. Every Title.
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
              Browse international tournaments, club &amp; franchise leagues, historical team crest
              eras, and season-by-season champions in one archive.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link to="/tournaments" className="btn-studio btn-primary">
                <Trophy size={15} />
                <span>Browse Tournaments</span>
              </Link>
              <Link to="/explore" className="btn-studio btn-ghost">
                <Compass size={15} />
                <span>Explore Editions</span>
              </Link>
              <Link to="/teams" className="btn-studio btn-ghost">
                <Users size={15} />
                <span>Teams Archive</span>
              </Link>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAddEditionModal()}
                  className="btn-studio btn-ghost !border-[rgba(251,191,36,0.35)] !text-[#fde68a]"
                >
                  <Plus size={15} />
                  <span>Add Edition</span>
                </button>
              )}
            </div>
          </div>

          {/* Compact Telemetry KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <Link
              to="/tournaments"
              className="p-3 sm:p-4 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)] hover:border-[var(--border-hover)] transition-colors group"
            >
              <span className="stat-kicker block">Tournaments</span>
              <b className="text-2xl sm:text-3xl font-bold text-white tabular-nums mt-1 block group-hover:text-[#c4b5fd] transition-colors">
                {tournaments.length}
              </b>
            </Link>

            <Link
              to="/explore"
              className="p-3 sm:p-4 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)] hover:border-[var(--border-hover)] transition-colors group"
            >
              <span className="stat-kicker block">Editions Logged</span>
              <b className="text-2xl sm:text-3xl font-bold text-[#4ade80] tabular-nums mt-1 block">
                {leagues.length}
              </b>
            </Link>

            <Link
              to="/teams"
              className="p-3 sm:p-4 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)] hover:border-[var(--border-hover)] transition-colors group"
            >
              <span className="stat-kicker block">Teams Tracked</span>
              <b className="text-2xl sm:text-3xl font-bold text-[#60a5fa] tabular-nums mt-1 block">
                {distinctTeamsCount}
                <span className="text-xs font-medium text-[var(--text-muted)] ml-1.5">
                  · {teams.length} eras
                </span>
              </b>
            </Link>

            <div className="p-3 sm:p-4 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
              <span className="stat-kicker block">Sports</span>
              <b className="text-2xl sm:text-3xl font-bold text-[#fbbf24] tabular-nums mt-1 block">
                {sports.length}
              </b>
            </div>
          </div>
        </div>
      </section>

      {/* Sports Quick Jump Strip */}
      {sportSummary.length > 0 && (
        <section
          className="space-y-3"
          style={{ "--theme-color": "#7c3aed", "--theme-border": "rgba(124, 58, 237, 0.25)" }}
        >
          <div className="section-header-bar !mb-0">
            <div className="section-header-left">
              <div className="section-icon-tile">
                <Layers size={19} strokeWidth={2.2} />
              </div>
              <div>
                <h2 className="section-title">Sports</h2>
                <span className="section-count tabular-nums">
                  Jump directly to any sport archive
                </span>
              </div>
            </div>
          </div>

          <div className="section-rule !mb-0" />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {sportSummary.map(({ sport, compCount, edCount }) => (
              <Link
                key={sport._id}
                to={`/tournaments?sport=${sport._id}`}
                className="p-3.5 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-hover)] transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Logo url={sport.imageUrl} label={sport.name} size="md" />
                  <div className="min-w-0">
                    <span className="block text-sm font-bold text-[var(--text)] group-hover:text-white truncate">
                      {sport.name}
                    </span>
                    <span className="block text-xs text-[var(--text-muted)] tabular-nums">
                      {compCount} {compCount === 1 ? "tournament" : "tournaments"} · {edCount}{" "}
                      {edCount === 1 ? "edition" : "editions"}
                    </span>
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="text-[var(--text-muted)] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest Editions Preview */}
      {latestEditions.length > 0 && (
        <section
          className="space-y-4"
          style={{ "--theme-color": "#0891b2", "--theme-border": "rgba(8, 145, 178, 0.25)" }}
        >
          <div className="section-header-bar !mb-0">
            <div className="section-header-left">
              <div className="section-icon-tile">
                <Compass size={19} strokeWidth={2.2} />
              </div>
              <div>
                <h2 className="section-title">Latest Editions</h2>
                <span className="section-count">Recent seasons &amp; champions</span>
              </div>
            </div>

            <Link
              to="/explore"
              className="btn-studio btn-ghost !h-8 !px-3 !text-xs shrink-0"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="section-rule !mb-0" />

          <div className="cards-grid">
            {latestEditions.map((edition) => {
              const tour = edition.tournament;
              const winSlots = (edition.teams || []).filter(
                (t) =>
                  (t.position === 1 || (edition.shared && t.position === 2)) &&
                  t.team &&
                  typeof t.team === "object"
              );
              const logoUrl = edition.leagueImageUrl || tour?.imageUrl;
              const posterIdx = hashTitle(tour?.name || edition.name);
              const seasonLabel = edition.season || edition.year;
              const winnerSummary = winSlots
                .map((s) => (s.branch && edition.editionFormat === "split_leagues" ? `${s.branch}: ${s.team.name}` : s.team.name))
                .join(" · ");
              const titleText = `${seasonLabel} ${tour?.name || edition.name}${
                winnerSummary ? ` · ${winnerSummary}` : ""
              }`;

              return (
                <button
                  key={edition._id}
                  type="button"
                  className="game-card"
                  onClick={() => setInspectedEdition(edition)}
                  title={titleText}
                  aria-label={titleText}
                >
                  <div
                    className={`game-card-stage ${
                      logoUrl ? "" : `is-fallback poster-${posterIdx}`
                    }`}
                  >
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={tour?.name || edition.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span
                        className="game-card-poster-title"
                        style={{ fontSize: posterTitleScale(tour?.name || edition.name) }}
                      >
                        {tour?.name || edition.name}
                      </span>
                    )}
                  </div>

                  {winSlots.length > 0 && (
                    <div className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 z-10 pointer-events-none flex items-center gap-1">
                      {winSlots.slice(0, 2).map((s) => (
                        <Logo
                          key={s.team._id}
                          url={s.team.imageUrl}
                          label={s.team.name}
                          size="compact"
                          className="!border-2 !border-[#0f0f13] !shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                        />
                      ))}
                    </div>
                  )}

                  {seasonLabel && (
                    <span className="absolute bottom-1.5 right-2 sm:bottom-2 sm:right-2.5 z-10 pointer-events-none text-[13px] sm:text-[15px] font-extrabold tracking-tight text-white/[0.85] leading-none tabular-nums [text-shadow:0_2px_10px_rgba(0,0,0,0.75),0_1px_3px_rgba(0,0,0,0.95)]">
                      {seasonLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Tournaments Preview */}
      {topCompetitions.length > 0 && (
        <section
          className="space-y-4"
          style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
        >
          <div className="section-header-bar !mb-0">
            <div className="section-header-left">
              <div className="section-icon-tile">
                <Trophy size={19} strokeWidth={2.2} />
              </div>
              <div>
                <h2 className="section-title">Top Tournaments</h2>
                <span className="section-count">Most editions recorded</span>
              </div>
            </div>

            <Link
              to="/tournaments"
              className="btn-studio btn-ghost !h-8 !px-3 !text-xs shrink-0"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="section-rule !mb-0" />

          <div className="cards-grid">
            {topCompetitions.map((comp) => {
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
      )}

      {/* Top Champions Preview */}
      {topTeams.length > 0 && (
        <section
          className="space-y-4"
          style={{ "--theme-color": "#d97706", "--theme-border": "rgba(217, 119, 6, 0.25)" }}
        >
          <div className="section-header-bar !mb-0">
            <div className="section-header-left">
              <div className="section-icon-tile">
                <Users size={19} strokeWidth={2.2} />
              </div>
              <div>
                <h2 className="section-title">Top Teams</h2>
                <span className="section-count">Most championships won</span>
              </div>
            </div>

            <Link
              to="/teams"
              className="btn-studio btn-ghost !h-8 !px-3 !text-xs shrink-0"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="section-rule !mb-0" />

          <div className="cards-grid">
            {topTeams.map((team) => {
              const posterIdx = hashTitle(team.name);
              const hasLogo = Boolean(team.imageUrl);

              return (
                <button
                  key={team.uniqueKey}
                  type="button"
                  className="game-card"
                  onClick={() => setInspectedTeam(team)}
                  title={`${team.name}${team.totalTitles ? ` · ${team.totalTitles} Titles` : ""}`}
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
      )}

      {/* Quick Showcase Modals */}
      <CompetitionQuickModal
        tournament={inspectedCompetition}
        onClose={() => setInspectedCompetition(null)}
      />
      <EditionQuickModal
        edition={inspectedEdition}
        onClose={() => setInspectedEdition(null)}
      />
      <TeamQuickModal
        team={inspectedTeam}
        onClose={() => setInspectedTeam(null)}
      />
    </div>
  );
}
