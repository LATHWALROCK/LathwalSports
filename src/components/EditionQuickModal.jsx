import React from "react";
import { Link } from "react-router-dom";
import { Edit2, Trash2, ArrowUpRight } from "lucide-react";
import Logo from "./Logo";
import { useSports } from "../context/SportsContext";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";
import { parseEditionOutcomes } from "../utils/helpers";

/**
 * Atmospheric Showcase Modal for an Edition (matches CompetitionQuickModal / TeamQuickModal UX)
 * Closes by clicking outside or pressing Escape.
 */
export default function EditionQuickModal({ edition, onClose }) {
  const { isAdmin, openEditEditionModal, openDeleteConfirmModal } = useSports();

  const overlayHandlers = useOverlayClose(onClose, Boolean(edition));
  useEscapeClose(Boolean(edition), onClose, 200);

  if (!edition) return null;

  const tour = edition.tournament;
  const isLeague = tour?.type === "League";
  const seasonLabel = edition.season || edition.year;
  const logoUrl = edition.leagueImageUrl || tour?.imageUrl;

  const { editionFormat, winners, runnersUp, branchSummaries, otherParticipants } =
    parseEditionOutcomes(edition);
  const winSlot = winners[0] || null;
  const ruSlot = runnersUp[0] || winners[1] || null;
  const winTeam = winSlot?.team && typeof winSlot.team === "object" ? winSlot.team : null;
  const ruTeam = ruSlot?.team && typeof ruSlot.team === "object" ? ruSlot.team : null;

  return (
    <div
      className="modal-overlay"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={`${seasonLabel} ${tour?.name || edition.name}`}
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        {/* Blurred Atmospheric Stage Header */}
        <div className="gd-stage">
          {logoUrl && (
            <img
              src={logoUrl}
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
                      openEditEditionModal(edition);
                    }}
                    title="Edit edition"
                    aria-label="Edit edition"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="gd-float-btn !w-8 !p-0"
                    onClick={() => {
                      onClose();
                      openDeleteConfirmModal(edition);
                    }}
                    title="Delete edition"
                    aria-label="Delete edition"
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>

            {tour && (
              <Link
                to={`/competition/${tour._id}`}
                onClick={onClose}
                className="gd-float-btn !w-8 !p-0"
                title="Open Roll of Honour"
                aria-label="Open Roll of Honour"
              >
                <ArrowUpRight size={16} />
              </Link>
            )}
          </div>
        </div>

        {/* Overlapping 1:1 Rounded-Square Logo */}
        <div className="gd-cover-overlap">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`${seasonLabel} ${tour?.name || edition.name}`}
              referrerPolicy="no-referrer"
            />
          ) : (
            <Logo label={tour?.name || edition.name} size="xl" />
          )}
        </div>

        <h2 className="gd-title">
          {seasonLabel} {tour?.name || edition.name}
        </h2>

        <div className="modal-body pt-3 pb-5">
          {/* Telemetry Grid */}
          <div className="gd-meta-grid">
            <div className="gd-meta-cell">
              <span className="stat-kicker">Sport</span>
              <span className="text-sm font-semibold text-[var(--text)]">
                {tour?.sport?.name || "Sport"}
              </span>
            </div>
            <div className="gd-meta-cell">
              <span className="stat-kicker">Format</span>
              <span className="text-sm font-semibold text-[var(--text)]">
                {isLeague ? "Club League" : "International"}
              </span>
            </div>
          </div>

          {/* Edition Result Section */}
          {editionFormat === "split_leagues" && branchSummaries.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
              {branchSummaries.slice(0, 2).map((br) => {
                const bWin = br.winner?.team;
                const bRu = br.runnerUp?.team;
                return (
                  <div key={br.name} className="px-3.5 py-3 min-w-0 space-y-1.5">
                    <span className="stat-kicker !text-[#fbbf24] block">
                      {br.name} Champion
                    </span>
                    {bWin ? (
                      <Link
                        to={`/team/${bWin._id}`}
                        onClick={onClose}
                        className="flex items-center gap-2.5 group min-w-0"
                        title={bWin.name}
                      >
                        <Logo url={bWin.imageUrl} label={bWin.name} size="md" />
                        <span className="text-sm font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                          {bWin.name}
                        </span>
                      </Link>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">TBD</span>
                    )}
                    {bRu && (
                      <Link
                        to={`/team/${bRu._id}`}
                        onClick={onClose}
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
                <div className="px-3.5 py-3 min-w-0">
                  <div className="flex items-center justify-between gap-1.5 mb-2">
                    <span className="stat-kicker !text-[#fbbf24]">Champions</span>
                    {winSlot?.branch && (
                      <span className="studio-pill !text-[10px] !py-0">{winSlot.branch}</span>
                    )}
                  </div>
                  {winTeam ? (
                    <Link
                      to={`/team/${winTeam._id}`}
                      onClick={onClose}
                      className="flex items-center gap-2.5 group min-w-0"
                      title={winTeam.name}
                    >
                      <Logo url={winTeam.imageUrl} label={winTeam.name} size="md" />
                      <span className="text-sm font-semibold text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                        {winTeam.name}
                      </span>
                    </Link>
                  ) : (
                    <span className="text-xs text-[var(--text-muted)]">
                      {!ruTeam ? "Upcoming / TBD" : "Not awarded"}
                    </span>
                  )}
                </div>

                <div className="px-3.5 py-3 min-w-0">
                  <div className="flex items-center justify-between gap-1.5 mb-2">
                    <span
                      className={`stat-kicker ${edition.shared ? "!text-[#fbbf24]" : ""}`}
                    >
                      {edition.shared ? "Joint Champions" : "Runner-up"}
                    </span>
                    {ruSlot?.branch && (
                      <span className="studio-pill !text-[10px] !py-0">{ruSlot.branch}</span>
                    )}
                  </div>
                  {ruTeam ? (
                    <Link
                      to={`/team/${ruTeam._id}`}
                      onClick={onClose}
                      className="flex items-center gap-2.5 group min-w-0"
                      title={ruTeam.name}
                    >
                      <Logo url={ruTeam.imageUrl} label={ruTeam.name} size="md" />
                      <span className="text-sm font-medium text-[var(--text)] group-hover:text-[#c4b5fd] truncate">
                        {ruTeam.name}
                      </span>
                    </Link>
                  ) : (
                    <span className="text-xs text-[var(--text-muted)]">—</span>
                  )}
                </div>
              </div>

              {editionFormat === "conference_final" &&
                branchSummaries.some((b) => b.runnerUp?.team) && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    {branchSummaries.map((br) =>
                      br.runnerUp?.team ? (
                        <Link
                          key={br.name}
                          to={`/team/${br.runnerUp.team._id}`}
                          onClick={onClose}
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

          {/* Other Participants */}
          {otherParticipants.length > 0 && (
            <div className="space-y-2">
              <span className="stat-kicker block tabular-nums">
                Other Participants ({otherParticipants.length})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {otherParticipants.map((p) => {
                  const pTeam = p.team;
                  if (!pTeam || typeof pTeam !== "object") return null;
                  return (
                    <Link
                      key={pTeam._id}
                      to={`/team/${pTeam._id}`}
                      onClick={onClose}
                      className="transition-transform hover:scale-110"
                      title={pTeam.name}
                      aria-label={pTeam.name}
                    >
                      <Logo url={pTeam.imageUrl} label={pTeam.name} size="compact" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
