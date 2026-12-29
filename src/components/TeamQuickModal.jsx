import React from "react";
import { Link } from "react-router-dom";
import { Edit2, Trash2, Trophy, ArrowUpRight, Globe, Layers } from "lucide-react";
import Logo from "./Logo";
import { useSports } from "../context/SportsContext";
import { useOverlayClose, useEscapeClose } from "../hooks/useOverlayClose";

/**
 * Atmospheric Showcase Modal for a Team (matches CompetitionQuickModal UX)
 * No X button and no Close button; closes by clicking outside or pressing Escape.
 */
export default function TeamQuickModal({ team, onClose }) {
  const { isAdmin, openEditTeamModal, openDeleteTeamModal } = useSports();

  const overlayHandlers = useOverlayClose(onClose, Boolean(team));
  useEscapeClose(Boolean(team), onClose, 200);

  if (!team) return null;

  const titles = team.totalTitles || 0;
  const rus = team.totalRus || 0;
  const participations = team.totalParts || 0;
  const erasCount = team.erasCount || 1;

  return (
    <div
      className="modal-overlay"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={team.name}
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        {/* Blurred Atmospheric Stage Header */}
        <div className="gd-stage">
          {team.imageUrl && (
            <img
              src={team.imageUrl}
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
                      openEditTeamModal(team);
                    }}
                    title="Edit team"
                    aria-label="Edit team"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="gd-float-btn !w-8 !p-0"
                    onClick={() => {
                      onClose();
                      openDeleteTeamModal(team, { mode: "team" });
                    }}
                    title="Delete team"
                    aria-label="Delete team"
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>

            <Link
              to={`/team/${team._id}`}
              onClick={onClose}
              className="gd-float-btn !w-8 !p-0"
              title="Open Team Profile"
              aria-label="Open Team Profile"
            >
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        {/* Overlapping 1:1 Rounded-Square Crest */}
        <div className="gd-cover-overlap">
          {team.imageUrl ? (
            <img src={team.imageUrl} alt={team.name} referrerPolicy="no-referrer" />
          ) : (
            <Logo label={team.name} size="xl" />
          )}
        </div>

        <h2 className="gd-title">{team.name}</h2>

        <div className="modal-body pt-3 pb-5">
          {/* Unified Telemetry Grid */}
          <div className="gd-meta-grid">
            <div className="gd-meta-cell">
              <span className="stat-kicker">Sport</span>
              <span className="text-sm font-semibold text-[var(--text)]">
                {team.sport?.name || "Sport"}
              </span>
            </div>
            <div className="gd-meta-cell">
              <span className="stat-kicker">Type</span>
              <span className="text-sm font-semibold text-[var(--text)]">
                {team.type === "National" ? "National Team" : "Club / League"}
              </span>
            </div>
          </div>

          {/* Group Metadata */}
          {(team.groupName || team.groupIdentifier || erasCount > 1) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(team.groupName || team.groupIdentifier) && (
                <span className="studio-pill gold">
                  <Globe size={11} /> {team.groupName || team.groupIdentifier}
                </span>
              )}
              {erasCount > 1 && (
                <span className="studio-pill purple tabular-nums">
                  <Layers size={11} /> {erasCount} Eras
                </span>
              )}
            </div>
          )}

          {/* Honours Summary */}
          <div className="p-3.5 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[8px] bg-[var(--surface)] border border-[var(--border)] grid place-items-center text-[#fbbf24]">
                <Trophy size={15} />
              </div>
              <div>
                <span className="stat-kicker block">Roll of Honour</span>
                <span className="text-sm font-semibold text-[var(--text)] tabular-nums">
                  {titles} {titles === 1 ? "Title" : "Titles"}
                  {rus > 0 ? ` · ${rus} RU` : ""}
                </span>
              </div>
            </div>

            <span className="studio-pill tabular-nums shrink-0">
              {participations} {participations === 1 ? "Edition" : "Editions"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
