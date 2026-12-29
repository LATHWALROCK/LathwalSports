import React, { useState, useMemo, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { useSports } from "../context/SportsContext";
import { apiConnector } from "../services/apiConnector";
import { teamEndpoints } from "../services/apis";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";
import Logo from "../components/Logo";
import Picklist from "../components/Picklist";
import Skeleton from "../components/Skeleton";
import { Plus, Edit2, Trash2, Trophy, Crown, ArrowLeft, ChevronDown, Users, X } from "lucide-react";
import {
  extractEditionYear,
  buildEraMaxYearMap,
  getEraRecencyScore,
  sortErasByLatest,
  parseEditionOutcomes,
} from "../utils/helpers";

export default function CompetitionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    tournaments,
    teams,
    leagues,
    loading,
    isAdmin,
    fetchEverything,
    openAddEditionModal,
    openEditEditionModal,
    openEditTournamentModal,
    openCreateTeamModal,
    openDeleteConfirmModal,
    openDeleteTournamentModal,
  } = useSports();

  const [summaryOpen, setSummaryOpen] = useState(false);
  const [teamsOpen, setTeamsOpen] = useState(false);
  const [addExistingOpen, setAddExistingOpen] = useState(false);
  const [selectedExistingTeamId, setSelectedExistingTeamId] = useState("");
  const [addingExistingTeam, setAddingExistingTeam] = useState(false);

  const closeAddExistingModal = useCallback(() => {
    if (!addingExistingTeam) {
      setAddExistingOpen(false);
      setSelectedExistingTeamId("");
    }
  }, [addingExistingTeam]);

  const addExistingOverlayHandlers = useOverlayClose(closeAddExistingModal, addExistingOpen);
  useEscapeClose(addExistingOpen, closeAddExistingModal, 230);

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
      const yrLabel = edition.season || edition.year;
      const winSlots = (edition.teams || []).filter(
        (t) => t.position === 1 || (edition.shared && t.position === 2)
      );
      const ruSlots = edition.shared
        ? []
        : (edition.teams || []).filter((t) => t.position === 2);

      const seenWinKeys = new Set();
      winSlots.forEach((slot) => {
        const winTeam = resolveTeam(slot.team);
        if (!winTeam) return;
        const canonical = getCanonicalTeam(winTeam);
        const key = canonical?.canonicalKey || String(winTeam.teamIdentifier || winTeam._id);
        if (seenWinKeys.has(key)) return;
        seenWinKeys.add(key);

        const repTeam = canonical?.primary || winTeam;
        if (!tallyMap.has(key)) {
          tallyMap.set(key, { team: repTeam, wins: [], runnerUps: [], confWins: 0 });
        }
        const entry = tallyMap.get(key);
        updateLeaderboardTeam(entry, repTeam);
        entry.wins.push({
          year: slot.branch && edition.editionFormat === "split_leagues"
            ? `${yrLabel} (${slot.branch})`
            : yrLabel,
          editionId: edition._id,
        });
      });

      const seenRuKeys = new Set();
      ruSlots.forEach((slot) => {
        const ruTeam = resolveTeam(slot.team);
        if (!ruTeam) return;
        const canonical = getCanonicalTeam(ruTeam);
        const key = canonical?.canonicalKey || String(ruTeam.teamIdentifier || ruTeam._id);
        if (seenRuKeys.has(key)) return;
        seenRuKeys.add(key);

        const repTeam = canonical?.primary || ruTeam;
        if (!tallyMap.has(key)) {
          tallyMap.set(key, { team: repTeam, wins: [], runnerUps: [], confWins: 0 });
        }
        const entry = tallyMap.get(key);
        updateLeaderboardTeam(entry, repTeam);
        entry.runnerUps.push({
          year: slot.branch && edition.editionFormat === "split_leagues"
            ? `${yrLabel} (${slot.branch})`
            : yrLabel,
          editionId: edition._id,
        });
      });

      (edition.teams || []).forEach((slot) => {
        if (slot.branchPosition === 1) {
          const bTeam = resolveTeam(slot.team);
          if (!bTeam) return;
          const canonical = getCanonicalTeam(bTeam);
          const key = canonical?.canonicalKey || String(bTeam.teamIdentifier || bTeam._id);
          const repTeam = canonical?.primary || bTeam;
          if (!tallyMap.has(key)) {
            tallyMap.set(key, { team: repTeam, wins: [], runnerUps: [], confWins: 0 });
          }
          const entry = tallyMap.get(key);
          updateLeaderboardTeam(entry, repTeam);
          entry.confWins += 1;
        }
      });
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

  const { associatedTeams, existingEligibleTeams } = useMemo(() => {
    if (!tournament) return { associatedTeams: [], existingEligibleTeams: [] };

    const tourIdStr = String(tournament._id);
    const tourSportId = String(tournament.sport?._id || tournament.sport || "");
    const expectedTeamType = tournament.type === "League" ? "League" : "National";

    const isLinkedToTournament = (tm) => {
      if (String(tm.tournament?._id || tm.tournament || "") === tourIdStr) return true;
      if (Array.isArray(tm.tournaments)) {
        return tm.tournaments.some((t) => String(t?._id || t || "") === tourIdStr);
      }
      return false;
    };

    const linked = [];
    const eligible = [];

    teams.forEach((tm) => {
      if (isLinkedToTournament(tm)) {
        linked.push(tm);
        return;
      }
      const tmSportId = String(tm.sport?._id || tm.sport || "");
      if (tourSportId && tmSportId !== tourSportId) return;
      if (tm.type !== expectedTeamType) return;
      eligible.push(tm);
    });

    const sortAlphaEra = (a, b) => {
      const aCurr = Boolean(a.isCurrent);
      const bCurr = Boolean(b.isCurrent);
      if (aCurr !== bCurr) return aCurr ? -1 : 1;
      return String(a.name || "").localeCompare(String(b.name || ""), undefined, {
        sensitivity: "base",
      });
    };

    linked.sort(sortAlphaEra);
    eligible.sort(sortAlphaEra);

    return { associatedTeams: linked, existingEligibleTeams: eligible };
  }, [tournament, teams]);

  const handleAddExistingTeamSubmit = async (e) => {
    e.preventDefault();
    if (!selectedExistingTeamId || !tournament) {
      toast.error("Please select an existing team");
      return;
    }

    const tm = teams.find((t) => String(t._id) === String(selectedExistingTeamId));
    if (!tm) {
      toast.error("Selected team not found");
      return;
    }

    setAddingExistingTeam(true);
    const toastId = toast.loading(`Adding ${tm.name} to ${tournament.name}...`);

    try {
      const tourIds = [];
      if (Array.isArray(tm.tournaments)) {
        tm.tournaments.forEach((t) => {
          const tid = String(t?._id || t || "");
          if (tid && !tourIds.includes(tid)) tourIds.push(tid);
        });
      }
      const singleTid = String(tm.tournament?._id || tm.tournament || "");
      if (singleTid && !tourIds.includes(singleTid)) tourIds.push(singleTid);
      const targetTid = String(tournament._id);
      if (!tourIds.includes(targetTid)) tourIds.push(targetTid);

      const res = await apiConnector("PUT", teamEndpoints.UPDATE_TEAM, {
        _id: tm._id,
        name: tm.name,
        sport: String(tm.sport?._id || tm.sport),
        type: tm.type,
        tournaments: JSON.stringify(tourIds),
        tournament: tourIds[0] || "",
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to add team to competition");
      }

      toast.success(`Added ${tm.name} to ${tournament.name}!`, { id: toastId });
      await fetchEverything();
      setAddExistingOpen(false);
      setSelectedExistingTeamId("");
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Failed to add team", {
        id: toastId,
      });
    } finally {
      setAddingExistingTeam(false);
    }
  };

  if (loading && tournaments.length === 0) {
    return <Skeleton count={6} />;
  }

  if (!tournament) {
    return (
      <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
        <h2 className="text-lg font-bold text-[var(--text)]">Competition Not Found</h2>
        <Link to="/tournaments" className="btn-studio btn-ghost mt-4 inline-flex">
          <ArrowLeft size={15} /> Back to Tournaments
        </Link>
      </div>
    );
  }

  const latestEdition = compEditions[0];
  const reigningEdition =
    compEditions.find((ed) => ed.teams?.some((t) => t.position === 1)) || latestEdition;
  const reigningWinnerPos = reigningEdition?.teams?.find((t) => t.position === 1);
  const reigningWinner = resolveTeam(reigningWinnerPos?.team);

  const winnerCount = summaryLeaderboard.filter((item) => item.wins.length > 0).length;

  return (
    <div className="space-y-8">
      <Link
        to="/tournaments"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-white transition-colors"
      >
        <ArrowLeft size={14} /> Tournaments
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

        {isAdmin && (
          <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openEditTournamentModal(tournament)}
              className="btn-icon edit"
              title="Edit competition"
              aria-label="Edit competition"
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => openDeleteTournamentModal(tournament, () => navigate("/tournaments"))}
              className="btn-icon del"
              title="Delete competition and all editions"
              aria-label="Delete competition"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}

        <div className="relative z-10 p-4 sm:p-7 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-7">
          <Logo url={tournament.imageUrl} label={tournament.name} size="xl" />

          <div className={`flex-1 min-w-0 w-full text-center sm:text-left ${isAdmin ? "sm:pr-20" : ""}`}>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="studio-pill green">{tournament.sport?.name || "Sport"}</span>
              <span className="studio-pill">
                {tournament.type === "League" ? "Club League" : "International"}
              </span>
            </div>

            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white mt-2.5 leading-tight">
              {tournament.name}
            </h1>

            {/* Compact KPI Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-4 sm:mt-5 max-w-lg mx-auto sm:mx-0">
              <div className="p-2.5 sm:p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker !text-[10px] sm:!text-[0.68rem] block">Editions</span>
                <b className="text-lg sm:text-2xl font-bold text-[var(--text)] tabular-nums mt-0.5 block">
                  {compEditions.length}
                </b>
              </div>
              <div className="p-2.5 sm:p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker !text-[10px] sm:!text-[0.68rem] block">Champions</span>
                <b className="text-lg sm:text-2xl font-bold text-[#4ade80] tabular-nums mt-0.5 block">
                  {winnerCount}
                </b>
              </div>
              <div className="p-2.5 sm:p-3 rounded-[var(--radius)] bg-[var(--bg)]/60 border border-[var(--border)]">
                <span className="stat-kicker !text-[10px] sm:!text-[0.68rem] block">Latest</span>
                <b className="text-lg sm:text-2xl font-bold text-[#fbbf24] tabular-nums mt-0.5 block truncate">
                  {latestEdition?.season || latestEdition?.year || "—"}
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
              <span className="section-count">All-time records &amp; honours summary</span>
            </div>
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

        {/* Collapsible All-Time Summary (Collapsed by default) */}
        <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
          <button
            type="button"
            onClick={() => setSummaryOpen((prev) => !prev)}
            aria-expanded={summaryOpen}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Crown size={16} className="text-[#fbbf24] shrink-0" />
              <span className="text-sm font-bold text-[var(--text)]">All-Time Summary</span>
              <span className="studio-pill tabular-nums">
                {summaryLeaderboard.length} {summaryLeaderboard.length === 1 ? "Finalist" : "Finalists"}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] shrink-0">
              <span className="hidden sm:inline font-medium">
                {summaryOpen ? "Hide table" : "View full table"}
              </span>
              <ChevronDown
                size={16}
                className={`transition-transform duration-200 ${summaryOpen ? "rotate-180" : ""}`}
              />
            </div>
          </button>

          {summaryOpen && (
            <div className="border-t border-[var(--border)]">
              {summaryLeaderboard.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                  <Crown size={26} className="mx-auto mb-2 opacity-40" />
                  No tournament honours recorded yet.
                </div>
              ) : (
                <>
                  {/* Mobile Card Leaderboard (zero horizontal scroll) */}
                  <div className="sm:hidden divide-y divide-[var(--border)]">
                    {summaryLeaderboard.map((item, idx) => {
                      const totalFinals = item.wins.length + item.runnerUps.length;
                      const isTop1 = idx === 0 && item.wins.length > 0;
                      const isTop2 = idx === 1 && item.wins.length > 0;
                      const isTop3 = idx === 2 && item.wins.length > 0;

                      return (
                        <div
                          key={item.team._id || idx}
                          className={`p-3.5 space-y-2.5 ${isTop1 ? "bg-[rgba(251,191,36,0.04)]" : ""}`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <Link
                              to={`/team/${item.team._id}`}
                              className="flex items-center gap-2.5 min-w-0 flex-1 group"
                            >
                              <span className="w-6 text-center text-xs font-bold tabular-nums shrink-0">
                                {isTop1 ? "🥇" : isTop2 ? "🥈" : isTop3 ? "🥉" : `#${idx + 1}`}
                              </span>
                              <Logo url={item.team.imageUrl} label={item.team.name} size="sm" />
                              <div className="min-w-0">
                                <span className="block text-sm font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                                  {item.team.name}
                                </span>
                              </div>
                            </Link>

                            <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                              {item.wins.length > 0 && (
                                <span className="studio-pill gold">{item.wins.length}W</span>
                              )}
                              {item.runnerUps.length > 0 && (
                                <span className="studio-pill">{item.runnerUps.length}RU</span>
                              )}
                              <span className="studio-pill">{totalFinals}F</span>
                            </div>
                          </div>

                          {(item.wins.length > 0 || item.runnerUps.length > 0) && (
                            <div className="season-pills-list pl-8">
                              {item.wins.map((w, wIdx) => (
                                <span key={`w-${wIdx}`} className="season-pill win">
                                  {w.year}
                                </span>
                              ))}
                              {item.runnerUps.map((ru, ruIdx) => (
                                <span key={`ru-${ruIdx}`} className="season-pill ru">
                                  {ru.year}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Tablet & Desktop Table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="comp-summary-table">
                      <thead>
                        <tr>
                          <th className="w-12 text-center">#</th>
                          <th className="min-w-[210px]">Club / National Team</th>
                          <th className="text-center w-24">Titles</th>
                          <th className="text-center w-20">RU</th>
                          <th className="text-center w-20">Finals</th>
                          <th className="min-w-[240px]">Winning Seasons</th>
                          <th className="min-w-[200px]">Runner-up Seasons</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summaryLeaderboard.map((item, idx) => {
                          const totalFinals = item.wins.length + item.runnerUps.length;
                          const isTop1 = idx === 0 && item.wins.length > 0;
                          const isTop2 = idx === 1 && item.wins.length > 0;
                          const isTop3 = idx === 2 && item.wins.length > 0;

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
                              <td>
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
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Competition Teams Management & Registry */}
      <section className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setTeamsOpen((prev) => !prev)}
            aria-expanded={teamsOpen}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer hover:opacity-90"
          >
            <Users size={16} className="text-[#60a5fa] shrink-0" />
            <span className="text-sm font-bold text-[var(--text)]">Competition Teams</span>
            <span className="studio-pill tabular-nums">{associatedTeams.length}</span>
            <ChevronDown
              size={15}
              className={`text-[var(--text-muted)] transition-transform duration-200 ${
                teamsOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn-studio btn-ghost !h-8 !px-2.5 !text-xs"
                onClick={() => {
                  setSelectedExistingTeamId("");
                  setAddExistingOpen(true);
                }}
              >
                <Plus size={13} />
                <span>Add Existing Team</span>
              </button>
              <button
                type="button"
                className="btn-studio btn-primary !h-8 !px-2.5 !text-xs"
                onClick={() =>
                  openCreateTeamModal({
                    role: "general",
                    sportId: String(tournament.sport?._id || tournament.sport || ""),
                    tournamentId: tournament._id,
                    type: tournament.type === "League" ? "League" : "National",
                  })
                }
              >
                <Plus size={13} />
                <span>Create New Team</span>
              </button>
            </div>
          )}
        </div>

        {teamsOpen && (
          <div className="border-t border-[var(--border)] p-4">
            {associatedTeams.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {associatedTeams.map((tm) => (
                  <Link
                    key={tm._id}
                    to={`/team/${tm._id}`}
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[9px] bg-[var(--surface2)] border border-[var(--border)] hover:border-[var(--border-hover)] text-xs font-medium text-[var(--text)] transition-colors"
                    title={`${tm.name}${!tm.isCurrent ? " (Past Era)" : ""}`}
                  >
                    <Logo url={tm.imageUrl} label={tm.name} size="xs" />
                    <span>{tm.name}</span>
                    {!tm.isCurrent && (
                      <span className="text-[10px] text-[var(--text-muted)]">(Past Era)</span>
                    )}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] m-0">
                No teams linked to this competition yet.
              </p>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {compEditions.map((edition) => {
              const {
                editionFormat,
                winners,
                runnersUp,
                branchSummaries,
                otherParticipants,
              } = parseEditionOutcomes(edition);
              const winSlot = winners[0] || null;
              const ruSlot = runnersUp[0] || winners[1] || null;
              const winTeam = winSlot?.team;
              const ruTeam = ruSlot?.team;
              const totalTeams = (edition.teams || []).length;

              return (
                <div
                  key={edition._id}
                  className="p-3.5 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-hover)] transition-colors space-y-2.5"
                >
                  {/* Compact Header Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Logo
                        url={edition.leagueImageUrl || tournament.imageUrl}
                        label={edition.name}
                        size="md"
                      />
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="text-base font-bold text-[var(--text)] tabular-nums">
                          {edition.season || edition.year}
                        </span>
                        {edition.shared && (
                          <span className="studio-pill gold !text-[10px] !py-0.5">Shared</span>
                        )}
                        {editionFormat === "split_leagues" && (
                          <span className="studio-pill purple !text-[10px] !py-0.5">
                            Pre-Merger
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="card-top-right !items-center">
                      {isAdmin && (
                        <div className="card-admin-actions !mt-0">
                          <button
                            type="button"
                            className="btn-icon edit"
                            title="Edit edition"
                            onClick={() => openEditEditionModal(edition)}
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon del"
                            title="Delete edition"
                            onClick={() => openDeleteConfirmModal(edition)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                      {totalTeams > 0 && (
                        <span className="studio-pill tabular-nums">
                          {totalTeams} {totalTeams === 1 ? "Team" : "Teams"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Edition Result Row */}
                  {editionFormat === "split_leagues" && branchSummaries.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
                      {branchSummaries.slice(0, 2).map((br) => {
                        const bWin = br.winner?.team;
                        const bRu = br.runnerUp?.team;
                        return (
                          <div key={br.name} className="px-3 py-2.5 min-w-0 space-y-1.5">
                            <span className="stat-kicker !text-[#fbbf24] block">
                              {br.name} Champion
                            </span>
                            {bWin ? (
                              <Link
                                to={`/team/${bWin._id}`}
                                className="flex items-center gap-2.5 group min-w-0"
                                title={bWin.name}
                              >
                                <Logo url={bWin.imageUrl} label={bWin.name} size="md" />
                                <span className="text-[13px] font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                                  {bWin.name}
                                </span>
                              </Link>
                            ) : (
                              <span className="text-xs text-[var(--text-muted)]">TBD</span>
                            )}
                            {bRu && (
                              <Link
                                to={`/team/${bRu._id}`}
                                className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] hover:text-white truncate pt-0.5"
                              >
                                <span className="font-semibold">RU:</span>
                                <Logo url={bRu.imageUrl} label={bRu.name} size="xs" />
                                <span className="truncate">{bRu.name}</span>
                              </Link>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
                        <div className="px-3 py-2.5 min-w-0">
                          <div className="flex items-center justify-between gap-1.5 mb-1.5">
                            <span className="stat-kicker !text-[#fbbf24]">Champions</span>
                            {winSlot?.branch && (
                              <span className="studio-pill !text-[10px] !py-0">
                                {winSlot.branch}
                              </span>
                            )}
                          </div>
                          {winTeam ? (
                            <Link
                              to={`/team/${winTeam._id}`}
                              className="flex items-center gap-2.5 group min-w-0"
                              title={winTeam.name}
                            >
                              <Logo url={winTeam.imageUrl} label={winTeam.name} size="md" />
                              <span className="text-[13px] font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                                {winTeam.name}
                              </span>
                            </Link>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">
                              {!ruTeam ? "Upcoming / TBD" : "Not awarded"}
                            </span>
                          )}
                        </div>

                        <div className="px-3 py-2.5 min-w-0">
                          <div className="flex items-center justify-between gap-1.5 mb-1.5">
                            <span
                              className={`stat-kicker ${edition.shared ? "!text-[#fbbf24]" : ""}`}
                            >
                              {edition.shared ? "Joint Champions" : "Runner-up"}
                            </span>
                            {ruSlot?.branch && (
                              <span className="studio-pill !text-[10px] !py-0">
                                {ruSlot.branch}
                              </span>
                            )}
                          </div>
                          {ruTeam ? (
                            <Link
                              to={`/team/${ruTeam._id}`}
                              className="flex items-center gap-2.5 group min-w-0"
                              title={ruTeam.name}
                            >
                              <Logo url={ruTeam.imageUrl} label={ruTeam.name} size="md" />
                              <span className="text-[13px] font-medium text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                                {ruTeam.name}
                              </span>
                            </Link>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">—</span>
                          )}
                        </div>
                      </div>

                      {/* Conference Finalists / Runner-ups when conference_final */}
                      {editionFormat === "conference_final" &&
                        branchSummaries.some((b) => b.runnerUp?.team) && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] px-1">
                            {branchSummaries.map((br) =>
                              br.runnerUp?.team ? (
                                <Link
                                  key={br.name}
                                  to={`/team/${br.runnerUp.team._id}`}
                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[var(--surface2)] border border-[var(--border)] hover:border-[var(--border-hover)] text-[var(--text)]"
                                >
                                  <span className="text-[var(--text-muted)] font-semibold">
                                    {br.name} RU:
                                  </span>
                                  <Logo
                                    url={br.runnerUp.team.imageUrl}
                                    label={br.runnerUp.team.name}
                                    size="xs"
                                  />
                                  <span>{br.runnerUp.team.name}</span>
                                </Link>
                              ) : null
                            )}
                          </div>
                        )}
                    </div>
                  )}

                  {/* Crest-Only Participants Strip */}
                  {otherParticipants.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {otherParticipants.map((p) => {
                        const pTeam = p.team;
                        if (!pTeam || typeof pTeam !== "object") return null;
                        return (
                          <Link
                            key={pTeam._id}
                            to={`/team/${pTeam._id}`}
                            className="transition-transform hover:scale-110"
                            title={pTeam.name}
                            aria-label={pTeam.name}
                          >
                            <Logo url={pTeam.imageUrl} label={pTeam.name} size="compact" />
                          </Link>
                        );
                      })}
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

      {/* Add Existing Team Modal */}
      {addExistingOpen && (
        <div
          className="modal-overlay sub-modal"
          onPointerDown={addExistingOverlayHandlers.onPointerDown}
          onClick={addExistingOverlayHandlers.onClick}
          role="dialog"
          aria-modal="true"
          aria-label="Add Existing Team"
        >
          <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <Users size={17} className="text-[#60a5fa]" />
                <span>Add Existing Team</span>
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={closeAddExistingModal}
                disabled={addingExistingTeam}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddExistingTeamSubmit}>
              <div className="modal-body">
                <p className="text-xs text-[var(--text-muted)] m-0">
                  Link an existing {tournament.sport?.name || ""}{" "}
                  {tournament.type === "League" ? "club/franchise" : "national"} team to{" "}
                  <b className="text-[var(--text)]">{tournament.name}</b>.
                </p>

                <div className="form-group">
                  <label htmlFor="existing-team-select">Select Team *</label>
                  <Picklist
                    id="existing-team-select"
                    variant="modal"
                    value={selectedExistingTeamId}
                    onChange={setSelectedExistingTeamId}
                    disabled={existingEligibleTeams.length === 0}
                    placeholder={
                      existingEligibleTeams.length === 0
                        ? "All matching teams are already linked"
                        : "Search & select existing team…"
                    }
                    options={existingEligibleTeams.map((tm) => ({
                      value: tm._id,
                      label: tm.name,
                      sub: !tm.isCurrent ? "Past Era" : "",
                      logo: tm.imageUrl,
                    }))}
                    searchable
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-studio btn-ghost"
                  onClick={closeAddExistingModal}
                  disabled={addingExistingTeam}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-studio btn-primary"
                  disabled={addingExistingTeam || !selectedExistingTeamId}
                >
                  {addingExistingTeam ? "Adding..." : "Add Team"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
