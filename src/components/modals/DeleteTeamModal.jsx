import React, { useState, useEffect, useMemo } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { teamEndpoints } from "../../services/apis";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import Logo from "../Logo";
import { AlertTriangle, Layers, Shield } from "lucide-react";

export default function DeleteTeamModal() {
  const {
    deleteTeamModal,
    closeDeleteTeamModal,
    teams,
    leagues,
    fetchEverything,
  } = useSports();

  const [scope, setScope] = useState("team");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (deleteTeamModal.isOpen) {
      setScope(deleteTeamModal.mode === "era" ? "era" : "team");
    }
  }, [deleteTeamModal.isOpen, deleteTeamModal.mode]);

  const overlayHandlers = useOverlayClose(closeDeleteTeamModal, deleteTeamModal.isOpen);
  useEscapeClose(deleteTeamModal.isOpen, closeDeleteTeamModal, 230);

  const team = deleteTeamModal.team;

  const relatedEras = useMemo(() => {
    if (!team) return [];
    const sportId = String(team.sport?._id || team.sport || "");
    const ident = String(team.teamIdentifier || team._id || "").toLowerCase();
    return teams.filter((t) => {
      const tSportId = String(t.sport?._id || t.sport || "");
      const tIdent = String(t.teamIdentifier || t._id || "").toLowerCase();
      return tIdent === ident && (!sportId || tSportId === sportId);
    });
  }, [team, teams]);

  if (!deleteTeamModal.isOpen || !team) return null;

  const hasMultipleEras = relatedEras.length > 1;
  const effectiveScope = hasMultipleEras ? scope : "era";
  const targetIds = new Set(
    effectiveScope === "team"
      ? relatedEras.map((e) => String(e._id))
      : [String(team._id)]
  );

  const editionsCount = leagues.filter((l) =>
    l.teams?.some((entry) => targetIds.has(String(entry.team?._id || entry.team || "")))
  ).length;

  const handleDelete = async () => {
    setSubmitting(true);
    const toastId = toast.loading(
      effectiveScope === "team" ? `Deleting ${team.name}...` : `Deleting era of ${team.name}...`
    );

    try {
      const res = await apiConnector("DELETE", teamEndpoints.DELETE_TEAM, {
        _id: team._id,
        name: team.name,
        scope: effectiveScope,
      });

      if (!res.data.success) {
        throw new Error(res.data.message || "Failed to delete");
      }

      toast.success(
        effectiveScope === "team"
          ? `Deleted ${team.name}${relatedEras.length > 1 ? ` (${relatedEras.length} eras)` : ""}`
          : `Deleted era${deleteTeamModal.eraLabel ? ` (${deleteTeamModal.eraLabel})` : ""} of ${team.name}`,
        { id: toastId }
      );

      const cb = deleteTeamModal.onSuccessCallback;
      await fetchEverything();
      closeDeleteTeamModal();
      if (cb) cb(effectiveScope, res.data);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Deletion failed", {
        id: toastId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay sub-modal"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={effectiveScope === "team" ? "Delete Team" : "Delete Specific Era"}
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="!text-[#fca5a5]">
            <AlertTriangle size={18} />
            <span>{effectiveScope === "team" ? "Delete Team" : "Delete Era"}</span>
          </h3>
        </div>

        <div className="modal-body">
          <p className="text-sm text-[var(--text)] m-0">
            {effectiveScope === "team"
              ? "Are you sure you want to permanently delete this team and all its recorded eras?"
              : "Are you sure you want to permanently delete this specific era?"}
          </p>

          {hasMultipleEras && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope("era")}
                className={`p-2.5 rounded-[var(--radius)] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  scope === "era"
                    ? "bg-[#dc2626]/15 border-[#dc2626]/50 text-[#fca5a5]"
                    : "bg-[var(--surface2)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
                }`}
              >
                <Layers size={13} />
                <span>This Era Only</span>
              </button>
              <button
                type="button"
                onClick={() => setScope("team")}
                className={`p-2.5 rounded-[var(--radius)] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  scope === "team"
                    ? "bg-[#dc2626]/15 border-[#dc2626]/50 text-[#fca5a5]"
                    : "bg-[var(--surface2)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
                }`}
              >
                <Shield size={13} />
                <span>Whole Team ({relatedEras.length})</span>
              </button>
            </div>
          )}

          <div className="gd-delete-confirm">
            <div className="flex items-center gap-3">
              <Logo url={team.imageUrl} label={team.name} size="sm" />
              <div className="min-w-0">
                <b className="text-base text-white block truncate">{team.name}</b>
                <span className="text-xs text-[var(--text-muted)]">
                  {team.sport?.name || "Sport"} ·{" "}
                  {team.type === "National" ? "National Team" : "Club / League"}
                  {effectiveScope === "era" && (deleteTeamModal.eraLabel || (team.isCurrent ? "Active Era" : "Historical Era"))
                    ? ` · ${deleteTeamModal.eraLabel || (team.isCurrent ? "Active Era" : "Historical Era")}`
                    : ""}
                </span>
              </div>
            </div>

            <small className="text-xs text-[#fca5a5] leading-relaxed">
              {effectiveScope === "team"
                ? `Removes all ${relatedEras.length} ${relatedEras.length === 1 ? "era" : "eras"} and clears ${editionsCount} edition ${
                    editionsCount === 1 ? "appearance" : "appearances"
                  }.`
                : editionsCount > 0
                ? `Removes this era and clears ${editionsCount} edition ${
                    editionsCount === 1 ? "appearance" : "appearances"
                  }${hasMultipleEras ? " (other eras remain intact)." : "."}`
                : `This era currently has 0 recorded edition appearances${
                    hasMultipleEras ? " (other eras remain intact)." : "."
                  }`}
            </small>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-studio btn-ghost"
            onClick={closeDeleteTeamModal}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-studio btn-danger-soft"
            onClick={handleDelete}
            disabled={submitting}
          >
            {submitting
              ? "Deleting..."
              : effectiveScope === "team" && hasMultipleEras
              ? `Delete Team (${relatedEras.length} Eras)`
              : effectiveScope === "era" && hasMultipleEras
              ? "Delete Era"
              : "Delete Team"}
          </button>
        </div>
      </div>
    </div>
  );
}
