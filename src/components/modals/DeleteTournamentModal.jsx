import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { tournamentEndpoints } from "../../services/apis";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import Logo from "../Logo";
import { X, AlertTriangle } from "lucide-react";

export default function DeleteTournamentModal() {
  const {
    deleteTournamentModal,
    closeDeleteTournamentModal,
    leagues,
    fetchEverything,
  } = useSports();
  const [submitting, setSubmitting] = useState(false);

  const overlayHandlers = useOverlayClose(
    closeDeleteTournamentModal,
    deleteTournamentModal.isOpen
  );
  useEscapeClose(deleteTournamentModal.isOpen, closeDeleteTournamentModal, 230);

  if (!deleteTournamentModal.isOpen || !deleteTournamentModal.tournament) return null;

  const tournament = deleteTournamentModal.tournament;
  const editionsCount = leagues.filter(
    (l) => String(l.tournament?._id || l.tournament) === String(tournament._id)
  ).length;

  const handleDelete = async () => {
    setSubmitting(true);
    const toastId = toast.loading(`Deleting ${tournament.name}...`);

    try {
      const res = await apiConnector("DELETE", tournamentEndpoints.DELETE_TOURNAMENT, {
        _id: tournament._id,
        name: tournament.name,
      });

      if (!res.data.success) {
        throw new Error(res.data.message || "Failed to delete tournament");
      }

      toast.success(
        editionsCount > 0
          ? `Deleted ${tournament.name} and ${editionsCount} ${
              editionsCount === 1 ? "edition" : "editions"
            }`
          : `Deleted ${tournament.name}`,
        { id: toastId }
      );

      const cb = deleteTournamentModal.onSuccessCallback;
      await fetchEverything();
      closeDeleteTournamentModal();
      if (cb) cb();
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
      aria-label="Delete Tournament"
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="!text-[#fca5a5]">
            <AlertTriangle size={18} />
            <span>Delete Tournament</span>
          </h3>
          <button
            className="modal-close"
            onClick={closeDeleteTournamentModal}
            type="button"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="text-sm text-[var(--text)] m-0">
            Are you sure you want to permanently delete this tournament?
          </p>

          <div className="gd-delete-confirm">
            <div className="flex items-center gap-3">
              <Logo url={tournament.imageUrl} label={tournament.name} size="sm" />
              <div className="min-w-0">
                <b className="text-base text-white block truncate">{tournament.name}</b>
                <span className="text-xs text-[var(--text-muted)]">
                  {tournament.sport?.name || "Sport"} ·{" "}
                  {tournament.type === "League" ? "Club League" : "International"}
                </span>
              </div>
            </div>

            <small className="text-xs text-[#fca5a5] leading-relaxed">
              {editionsCount > 0
                ? `This will also permanently delete all ${editionsCount} recorded ${
                    editionsCount === 1 ? "edition" : "editions"
                  } and remove their titles from team records.`
                : "This tournament currently has 0 recorded editions."}
            </small>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-studio btn-ghost"
            onClick={closeDeleteTournamentModal}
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
              : editionsCount > 0
              ? `Delete All (${editionsCount} ${editionsCount === 1 ? "Edition" : "Editions"})`
              : "Delete Tournament"}
          </button>
        </div>
      </div>
    </div>
  );
}
