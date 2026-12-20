import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { Edit2, Trash2, Trophy, Crown, ArrowUpRight, Plus } from "lucide-react";
import Logo from "./Logo";
import { useSports } from "../context/SportsContext";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";
import {
  buildEraMaxYearMap,
  sortErasByLatest,
  extractEditionYear,
} from "../utils/helpers";

/**
 * Atmospheric Showcase Modal for a Competition (MD DetailModal pattern)
 */
export default function CompetitionQuickModal({ tournament, onClose }) {
  const {
    leagues,
    teams,
    isAdmin,
    openEditTournamentModal,
    openAddEditionModal,
    openDeleteTournamentModal,
  } = useSports();

  const overlayHandlers = useOverlayClose(onClose, Boolean(tournament));
  useEscapeClose(Boolean(tournament), onClose, 200);

  const eraMaxYearMap = useMemo(() => buildEraMaxYearMap(leagues), [leagues]);

  const { editions, reigningEdition, reigningWinner, mostSuccessful } = useMemo(() => {
    if (!tournament) {
      return { editions: [], reigningEdition: null, reigningWinner: null, mostSuccessful: null };
    }

    const tourId = String(tournament._id);
    const tourSportId = String(tournament.sport?._id || tournament.sport || "");

    const compEditions = leagues
      .filter((l) => String(l.tournament?._id || l.tournament) === tourId)
      .sort((a, b) => extractEditionYear(b) - extractEditionYear(a));

    const resolveCanonical = (rawTeam) => {
      if (!rawTeam) return null;
      const tmId = String(rawTeam._id || rawTeam);
      const teamDoc = teams.find((t) => String(t._id) === tmId) || (typeof rawTeam === "object" ? rawTeam : null);
      if (!teamDoc) return null;

      const sId = String(teamDoc.sport?._id || teamDoc.sport || tourSportId || "");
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
      const key = `${sId}___${String(primary.teamIdentifier || primary.name || primary._id).trim().toLowerCase()}`;
      return { primary, key };
    };

    const latest =
      compEditions.find((ed) => ed.teams?.some((t) => t.position === 1)) ||
      compEditions[0] ||
      null;
    const latestWinnerRaw = latest?.teams?.find((t) => t.position === 1)?.team;
    const latestWinner = resolveCanonical(latestWinnerRaw)?.primary || latestWinnerRaw || null;

    const tally = new Map();
    compEditions.forEach((ed) => {
      (ed.teams || []).forEach((t) => {
        if (t.position === 1 || (ed.shared && t.position === 2)) {
          const canon = resolveCanonical(t.team);
          if (canon) {
            const cur = tally.get(canon.key) || { count: 0, team: canon.primary };
            tally.set(canon.key, {
              count: cur.count + 1,
              team: cur.team?.isCurrent ? cur.team : canon.primary,
            });
          }
        }
      });
    });

    const top = Array.from(tally.values()).sort((a, b) => b.count - a.count)[0] || null;

    return {
      editions: compEditions,
      reigningEdition: latest,
      reigningWinner: latestWinner,
      mostSuccessful: top,
    };
  }, [tournament, leagues, teams, eraMaxYearMap]);

  if (!tournament) return null;

  const isLeague = tournament.type === "League";

  return (
    <div
      className="modal-overlay"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={tournament.name}
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        {/* Blurred Atmospheric Stage Header */}
        <div className="gd-stage">
          {tournament.imageUrl && (
            <img
              src={tournament.imageUrl}
              alt=""
              className="gd-stage-bg"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="gd-stage-scrim" />

          <div className="gd-stage-actions">
            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    className="gd-float-btn !w-8 !p-0"
                    onClick={() => {
                      onClose();
                      openEditTournamentModal(tournament);
                    }}
                    title="Edit competition"
                    aria-label="Edit competition"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="gd-float-btn !w-8 !p-0"
                    onClick={() => {
                      onClose();
                      openAddEditionModal({
                        tournamentId: tournament._id,
                        sportId: tournament.sport?._id || tournament.sport,
                      });
                    }}
                    title="Add new edition"
                    aria-label="Add new edition"
                  >
                    <Plus size={15} />
                  </button>
                  <button
                    type="button"
                    className="gd-float-btn !w-8 !p-0"
                    onClick={() => {
                      onClose();
                      openDeleteTournamentModal(tournament);
                    }}
                    title="Delete tournament"
                    aria-label="Delete tournament"
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>

            <Link
              to={`/competition/${tournament._id}`}
              onClick={onClose}
              className="gd-float-btn !w-8 !p-0"
              title="Open Roll of Honour"
              aria-label="Open Roll of Honour"
            >
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        {/* Overlapping 1:1 Rounded-Square Artwork */}
        <div className="gd-cover-overlap">
          {tournament.imageUrl ? (
            <img
              src={tournament.imageUrl}
              alt={tournament.name}
              referrerPolicy="no-referrer"
            />
          ) : (
            <Logo label={tournament.name} size="xl" />
          )}
        </div>

        <h2 className="gd-title">{tournament.name}</h2>

        <div className="modal-body pt-3 pb-5">
          {/* Unified Telemetry Grid */}
          <div className="gd-meta-grid">
            <div className="gd-meta-cell">
              <span className="stat-kicker">Sport</span>
              <span className="text-sm font-semibold text-[var(--text)]">
                {tournament.sport?.name || "Sport"}
              </span>
            </div>
            <div className="gd-meta-cell">
              <span className="stat-kicker">Format</span>
              <span className="text-sm font-semibold text-[var(--text)]">
                {isLeague ? "Club League" : "International"}
              </span>
            </div>
          </div>

          {/* Reigning Champion Card */}
          <div className="p-3.5 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {reigningWinner ? (
                <Logo url={reigningWinner.imageUrl} label={reigningWinner.name} size="sm" />
              ) : (
                <div className="w-8 h-8 rounded-[8px] bg-[var(--surface)] border border-[var(--border)] grid place-items-center text-[var(--text-muted)]">
                  <Trophy size={15} />
                </div>
              )}
              <div className="min-w-0">
                <span className="stat-kicker block">
                  Reigning Champion ({reigningEdition?.season || reigningEdition?.year || "—"})
                </span>
                {reigningWinner ? (
                  <Link
                    to={`/team/${reigningWinner._id}`}
                    onClick={onClose}
                    className="text-sm font-semibold text-[var(--text)] hover:text-[#c4b5fd] truncate block"
                  >
                    {reigningWinner.name}
                  </Link>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">No edition recorded yet</span>
                )}
              </div>
            </div>
            <span className="studio-pill gold tabular-nums shrink-0">
              {editions.length} {editions.length === 1 ? "Edition" : "Editions"}
            </span>
          </div>

          {/* Most Successful Club */}
          {mostSuccessful && (
            <div className="p-3.5 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Logo url={mostSuccessful.team?.imageUrl} label={mostSuccessful.team?.name} size="sm" />
                <div className="min-w-0">
                  <span className="stat-kicker flex items-center gap-1">
                    <Crown size={11} className="text-[#fbbf24]" /> Most Successful
                  </span>
                  <Link
                    to={`/team/${mostSuccessful.team?._id}`}
                    onClick={onClose}
                    className="text-sm font-semibold text-[var(--text)] hover:text-[#c4b5fd] truncate block"
                  >
                    {mostSuccessful.team?.name}
                  </Link>
                </div>
              </div>
              <span className="studio-pill purple tabular-nums shrink-0">
                {mostSuccessful.count} {mostSuccessful.count === 1 ? "Title" : "Titles"}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
