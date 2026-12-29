import React, { useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useSports } from "../context/SportsContext";
import Logo from "../components/Logo";
import Skeleton from "../components/Skeleton";
import BulkTeamEditionsModal from "../components/modals/BulkTeamEditionsModal";
import { Trophy, Edit2, Trash2, Plus, ArrowLeft, Layers, Globe, Award } from "lucide-react";
import {
  extractEditionYear,
  buildEraMaxYearMap,
  sortErasByLatest,
} from "../utils/helpers";

export default function TeamDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    teams,
    tournaments,
    leagues,
    loading,
    isAdmin,
    openCreateTeamModal,
    openEditTeamModal,
    openDeleteTeamModal,
  } = useSports();

  const [bulkModalOpen, setBulkModalOpen] = useState(false);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  const team = teams.find((tm) => tm._id === id);

  if (loading && teams.length === 0) {
    return <Skeleton count={6} />;
  }

  if (!team) {
    return (
      <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
        <h2 className="text-lg font-bold text-[var(--text)]">Team Not Found</h2>
        <Link to="/teams" className="btn-studio btn-ghost mt-4 inline-flex">
          <ArrowLeft size={15} /> Back to Teams
        </Link>
      </div>
    );
  }

  const currentSportId = team.sport?._id || team.sport ? String(team.sport?._id || team.sport) : null;
  const teamIdentifier = String(team.teamIdentifier || team._id);

  const rawTeamEras = teams.filter((tm) => {
    const tmSportId = tm.sport?._id || tm.sport ? String(tm.sport?._id || tm.sport) : null;
    const sameSport = currentSportId ? tmSportId === currentSportId : true;
    const sameIdent = String(tm.teamIdentifier || tm._id).toLowerCase() === teamIdentifier.toLowerCase();
    return sameIdent && sameSport;
  });

  const teamEras = rawTeamEras
    .map((era) => {
      const eraEditions = leagues.filter((l) =>
        l.teams?.some((t) => (t.team?._id || t.team) === era._id)
      );
      const years = eraEditions
        .map((l) => extractEditionYear(l))
        .filter((y) => y > 0)
        .sort((a, b) => a - b);

      const minYear = years[0] || null;
      const maxYear = years[years.length - 1] || null;

      let eraDisplay = "";
      if (years.length > 0) {
        if (era.isCurrent) eraDisplay = `${minYear} – Present`;
        else if (minYear === maxYear) eraDisplay = `${minYear}`;
        else eraDisplay = `${minYear} – ${maxYear}`;
      } else {
        eraDisplay = era.isCurrent ? "Current Version" : "Historical Version";
      }

      return {
        ...era,
        firstYear: minYear,
        lastYear: maxYear,
        editionsCount: years.length,
        eraDisplay,
      };
    })
    .sort((a, b) => {
      if (a.firstYear && b.firstYear) return a.firstYear - b.firstYear;
      if (a.firstYear) return -1;
      if (b.firstYear) return 1;
      return (a.isCurrent ? 1 : 0) - (b.isCurrent ? 1 : 0);
    });

  // Resolve active era or latest era even when all eras are inactive
  const latestEraSorted = sortErasByLatest(rawTeamEras, eraMaxYearMap);
  const currentVersion = latestEraSorted[0] || team;
  const eraIds = new Set(teamEras.map((tm) => tm._id));

  const titleWins = leagues.filter((l) =>
    l.teams?.some(
      (t) => eraIds.has(t.team?._id || t.team) && (t.position === 1 || (l.shared && t.position === 2))
    )
  );

  const runnerUpFinishes = leagues.filter((l) =>
    l.teams?.some((t) => eraIds.has(t.team?._id || t.team) && t.position === 2 && !l.shared)
  );

  const allParticipations = leagues.filter((l) =>
    l.teams?.some((t) => eraIds.has(t.team?._id || t.team))
  );

  const compMap = {};
  allParticipations.forEach((l) => {
    const tourId = l.tournament?._id || l.tournament;
    if (!tourId) return;
    if (!compMap[tourId]) {
      const tourDoc = tournaments.find((t) => t._id === tourId);
      compMap[tourId] = {
        tournament: tourDoc || l.tournament,
        editions: [],
        wins: [],
        runnerUps: [],
      };
    }
    compMap[tourId].editions.push(l);
    const pos = l.teams?.find((t) => eraIds.has(t.team?._id || t.team))?.position;
    if (pos === 1 || (l.shared && pos === 2)) compMap[tourId].wins.push(l);
    else if (pos === 2) compMap[tourId].runnerUps.push(l);
  });

  const compList = Object.values(compMap).sort(
    (a, b) => b.wins.length - a.wins.length || b.editions.length - a.editions.length
  );

  const currentGroupId = currentVersion.groupIdentifier;
  const currentGroupName = currentVersion.groupName || currentGroupId;

  const rawGroupTeams = currentGroupId
    ? teams.filter(
        (t) => t.groupIdentifier && t.groupIdentifier.toLowerCase() === currentGroupId.toLowerCase()
      )
    : [];

  const currentTeamKey = String(teamIdentifier);
  const groupTeamsMap = new Map();
  rawGroupTeams.forEach((t) => {
    const sId = String(t.teamIdentifier || t._id);
    if (!groupTeamsMap.has(sId) || t.isCurrent) groupTeamsMap.set(sId, t);
  });
  groupTeamsMap.set(currentTeamKey, currentVersion);

  const groupTeams = Array.from(groupTeamsMap.values()).sort((a, b) => {
    const isA = String(a.teamIdentifier || a._id) === currentTeamKey;
    const isB = String(b.teamIdentifier || b._id) === currentTeamKey;
    if (isA) return -1;
    if (isB) return 1;
    return (a.name || "").localeCompare(b.name || "");
  });

  const associatedTournaments =
    Array.isArray(currentVersion.tournaments) && currentVersion.tournaments.length > 0
      ? currentVersion.tournaments
      : currentVersion.tournament
      ? [currentVersion.tournament]
      : [];

  const latestTitle = titleWins
    .slice()
    .sort((a, b) => extractEditionYear(b) - extractEditionYear(a))[0];

  return (
    <div className="space-y-8">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-white transition-colors cursor-pointer"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={14} /> Back
      </button>

      {/* Atmospheric Team Profile Hero */}
      <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {currentVersion.imageUrl && (
          <img
            src={currentVersion.imageUrl}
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

        {isAdmin && (
          <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5">
            <button
              type="button"
              className="btn-icon edit"
              onClick={() => openEditTeamModal(currentVersion)}
              title="Edit team"
              aria-label="Edit team"
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              className="btn-icon del"
              onClick={() =>
                openDeleteTeamModal(currentVersion, {
                  mode: "team",
                  eraLabel:
                    teamEras.find((e) => String(e._id) === String(currentVersion._id))?.eraDisplay ||
                    "",
                  onSuccessCallback: (deletedScope) => {
                    if (deletedScope === "team" || teamEras.length <= 1) {
                      navigate("/teams");
                    } else if (String(currentVersion._id) === String(id)) {
                      const remaining = teamEras.filter(
                        (e) => String(e._id) !== String(currentVersion._id)
                      );
                      if (remaining.length > 0) navigate(`/team/${remaining[remaining.length - 1]._id}`);
                      else navigate("/teams");
                    }
                  },
                })
              }
              title="Delete team"
              aria-label="Delete team"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}

        <div className="relative z-10 p-4 sm:p-7 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-7">
          <Logo url={currentVersion.imageUrl} label={currentVersion.name} size="xl" />

          <div className={`flex-1 min-w-0 w-full text-center sm:text-left ${isAdmin ? "sm:pr-20" : ""}`}>
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="studio-pill green">{currentVersion.sport?.name || "Sport"}</span>
                <span className="studio-pill">
                  {currentVersion.type === "National" ? "National Team" : "Club / League"}
                </span>
                {currentGroupId && <span className="studio-pill gold">{currentGroupName}</span>}
              </div>

              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white mt-2.5 leading-tight">
                {currentVersion.name}
              </h1>
            </div>

            {associatedTournaments.length > 0 && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mt-3">
                {associatedTournaments.map((tObj) => {
                  const tourData = tournaments.find((t) => t._id === (tObj._id || tObj)) || tObj;
                  return (
                    <Link
                      key={tourData._id || tourData.name}
                      to={`/competition/${tourData._id}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-xs font-medium bg-[var(--bg)]/60 border border-[var(--border)] hover:border-[var(--border-hover)] text-[var(--text)]"
                    >
                      {tourData.imageUrl && (
                        <Logo url={tourData.imageUrl} label={tourData.name} size="xs" />
                      )}
                      <span>{tourData.name}</span>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 max-w-2xl mx-auto sm:mx-0">
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Titles</span>
                <b className="text-xl sm:text-2xl font-bold text-[#fbbf24] tabular-nums mt-0.5 block">
                  {titleWins.length}
                </b>
              </div>
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Runner-ups</span>
                <b className="text-xl sm:text-2xl font-bold text-[var(--silver)] tabular-nums mt-0.5 block">
                  {runnerUpFinishes.length}
                </b>
              </div>
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Editions</span>
                <b className="text-xl sm:text-2xl font-bold text-[var(--text)] tabular-nums mt-0.5 block">
                  {allParticipations.length}
                </b>
              </div>
              <div className="p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker block">Latest Title</span>
                <b className="text-xl sm:text-2xl font-bold text-[#4ade80] tabular-nums mt-0.5 block truncate">
                  {latestTitle?.season || latestTitle?.year || "—"}
                </b>
              </div>
            </div>

            {titleWins.length > 0 && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-4 pt-3.5 border-t border-[var(--border)]">
                {compList
                  .filter((item) => item.wins.length > 0)
                  .map((item) => (
                    <Link
                      key={item.tournament?._id || item.tournament?.name}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[8px] bg-[var(--bg)]/65 border border-[var(--border)] hover:border-[rgba(251,191,36,0.45)] text-xs text-[var(--text)]"
                      to={`/competition/${item.tournament?._id}`}
                    >
                      <Logo url={item.tournament?.imageUrl} label={item.tournament?.name} size="xs" />
                      <span className="font-medium">{item.tournament?.name}</span>
                      <b className="text-[#fbbf24] tabular-nums">×{item.wins.length}</b>
                    </Link>
                  ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Evolution of Crest & Identity */}
      {teamEras.length > 0 && (
        <section className="space-y-4">
          <div className="section-header-bar">
            <div className="section-header-left">
              <div
                className="section-icon-tile"
                style={{ "--theme-color": "#a855f7", "--theme-border": "rgba(168, 85, 247, 0.25)" }}
              >
                <Layers size={20} />
              </div>
              <div>
                <h2 className="section-title">Crest &amp; Identity Eras</h2>
                <span className="section-count tabular-nums">
                  {teamEras.length} {teamEras.length === 1 ? "Era" : "Eras"} Recorded
                </span>
              </div>
            </div>

            {isAdmin && (
              <button
                type="button"
                className="btn-studio btn-ghost"
                onClick={() =>
                  openCreateTeamModal({
                    role: "general",
                    sportId: currentVersion.sport?._id || currentVersion.sport,
                    tournamentId: currentVersion.tournament?._id || currentVersion.tournament,
                    teamIdentifier: currentVersion.teamIdentifier || teamIdentifier,
                    name: currentVersion.name,
                    type: currentVersion.type,
                    groupIdentifier: currentVersion.groupIdentifier,
                    groupName: currentVersion.groupName,
                    isCurrent: false,
                  })
                }
              >
                <Plus size={14} />
                <span>Add Era</span>
              </button>
            )}
          </div>

          <div
            className="section-rule"
            style={{ "--theme-color": "#a855f7", "--theme-border": "rgba(168, 85, 247, 0.25)" }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {teamEras.map((era) => {
              const eraEditions = leagues.filter((l) =>
                l.teams?.some((t) => (t.team?._id || t.team) === era._id)
              );
              const eraWins = eraEditions.filter((l) =>
                l.teams?.some(
                  (t) => (t.team?._id || t.team) === era._id && (t.position === 1 || (l.shared && t.position === 2))
                )
              );

              return (
                <div
                  key={era._id}
                  className={`p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border flex flex-col justify-between gap-3 ${
                    era.isCurrent ? "border-[rgba(22,163,74,0.45)]" : "border-[var(--border)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="studio-pill tabular-nums">{era.eraDisplay}</span>

                    <div className="card-top-right !items-center">
                      {isAdmin && (
                        <div className="card-admin-actions !mt-0">
                          <button
                            type="button"
                            className="btn-icon edit"
                            onClick={() => openEditTeamModal(era)}
                            title={`Edit ${era.name} (${era.eraDisplay})`}
                            aria-label={`Edit ${era.name}`}
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon del"
                            onClick={() =>
                              openDeleteTeamModal(era, {
                                mode: "era",
                                eraLabel: era.eraDisplay,
                                onSuccessCallback: (deletedScope) => {
                                  if (deletedScope === "team" || teamEras.length <= 1) {
                                    navigate("/teams");
                                  } else if (String(era._id) === String(id)) {
                                    const remaining = teamEras.filter(
                                      (e) => String(e._id) !== String(era._id)
                                    );
                                    if (remaining.length > 0) {
                                      navigate(`/team/${remaining[remaining.length - 1]._id}`);
                                    } else {
                                      navigate("/teams");
                                    }
                                  }
                                },
                              })
                            }
                            title={`Delete era ${era.eraDisplay}`}
                            aria-label={`Delete era ${era.eraDisplay}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                      {era.isCurrent && <span className="studio-pill green">Active</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Logo url={era.imageUrl} label={era.name} size="md" />
                    <div className="min-w-0">
                      <b className="block text-sm font-bold text-[var(--text)] truncate" title={era.name}>
                        {era.name}
                      </b>
                      {eraWins.length > 0 && (
                        <span className="text-xs font-semibold text-[#fbbf24] tabular-nums mt-0.5 block">
                          {eraWins.length} {eraWins.length === 1 ? "Title" : "Titles"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Sister Teams */}
      {currentGroupId && groupTeams.length > 1 && (
        <section className="space-y-4">
          <div className="section-header-bar">
            <div className="section-header-left">
              <div
                className="section-icon-tile"
                style={{ "--theme-color": "#0891b2", "--theme-border": "rgba(8, 145, 178, 0.25)" }}
              >
                <Globe size={20} />
              </div>
              <div>
                <h2 className="section-title">{currentGroupName} · Sister Teams</h2>
                <span className="section-count tabular-nums">{groupTeams.length} Clubs in Network</span>
              </div>
            </div>
          </div>

          <div
            className="section-rule"
            style={{ "--theme-color": "#0891b2", "--theme-border": "rgba(8, 145, 178, 0.25)" }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {groupTeams.map((member) => {
              const isOpenTeam = String(member.teamIdentifier || member._id) === currentTeamKey;

              return (
                <Link
                  key={member._id}
                  to={`/team/${member._id}`}
                  className={`p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border flex items-center gap-3.5 transition-colors ${
                    isOpenTeam
                      ? "border-[var(--accent)] bg-[var(--accent-dim)]"
                      : "border-[var(--border)] hover:border-[var(--border-hover)]"
                  }`}
                >
                  <Logo url={member.imageUrl} label={member.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[var(--text)] truncate">
                      {member.name}
                    </span>
                    <span className="block text-xs text-[var(--text-muted)] truncate">
                      {member.sport?.name || "Sport"}
                    </span>
                  </div>
                  {isOpenTeam && <span className="studio-pill purple">Viewing</span>}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Participation & Honours */}
      <section className="space-y-4">
        <div className="section-header-bar">
          <div className="section-header-left">
            <div
              className="section-icon-tile"
              style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
            >
              <Award size={20} />
            </div>
            <div>
              <h2 className="section-title">Participation &amp; Honours</h2>
              <span className="section-count tabular-nums">
                {compList.length} {compList.length === 1 ? "Competition" : "Competitions"}
              </span>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              className="btn-studio btn-primary"
              onClick={() => setBulkModalOpen(true)}
            >
              <Layers size={14} />
              <span>Bulk Update Editions</span>
            </button>
          )}
        </div>

        <div
          className="section-rule"
          style={{ "--theme-color": "#16a34a", "--theme-border": "rgba(22, 163, 74, 0.25)" }}
        />

        {compList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {compList.map((item) => {
              const tour = item.tournament;
              if (!tour) return null;
              const sortedEditions = item.editions
                .slice()
                .sort((a, b) => extractEditionYear(b) - extractEditionYear(a));

              return (
                <div
                  key={tour._id}
                  className="p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] space-y-3"
                >
                  <Link
                    to={`/competition/${tour._id}`}
                    className="flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Logo url={tour.imageUrl} label={tour.name} size="md" />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                          {tour.name}
                        </h3>
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                          {sortedEditions.length}{" "}
                          {sortedEditions.length === 1 ? "edition" : "editions"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.wins.length > 0 && (
                        <span className="studio-pill gold tabular-nums">🏆 {item.wins.length}</span>
                      )}
                      {item.runnerUps.length > 0 && (
                        <span className="studio-pill tabular-nums">🥈 {item.runnerUps.length}</span>
                      )}
                    </div>
                  </Link>

                  <div className="season-pills-list pt-2 border-t border-[var(--border)]">
                    {sortedEditions.map((ed) => {
                      const slot = ed.teams?.find((t) => eraIds.has(t.team?._id || t.team));
                      const pos = slot?.position;
                      const isWin = pos === 1 || (ed.shared && pos === 2);
                      const isRu = !ed.shared && pos === 2;
                      const branchNote = slot?.branch
                        ? ` · ${slot.branch}${
                            slot.branchPosition === 1
                              ? " Champion"
                              : slot.branchPosition === 2
                              ? " Runner-up"
                              : ""
                          }`
                        : "";
                      return (
                        <span
                          key={ed._id}
                          title={`${ed.season || ed.year}${branchNote}`}
                          className={`season-pill ${isWin ? "win" : isRu ? "ru" : ""}`}
                        >
                          {ed.season || ed.year}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
            <Trophy size={32} className="mx-auto mb-3 text-[var(--text-muted)]" />
            <h3 className="text-base font-bold text-[var(--text)]">No participation records yet</h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Add this team to an edition to track their honours history.
            </p>
          </div>
        )}
      </section>

      <BulkTeamEditionsModal
        isOpen={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        team={currentVersion}
        teamEras={teamEras}
      />
    </div>
  );
}
