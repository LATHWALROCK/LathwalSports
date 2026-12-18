import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { leagueEndpoints } from "../../services/apis";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import { X, AlertTriangle } from "lucide-react";

export default function DeleteEditionModal() {
  const { deleteModal, closeDeleteConfirmModal, fetchEverything } = useSports();
  const [submitting, setSubmitting] = useState(false);

  const overlayHandlers = useOverlayClose(closeDeleteConfirmModal, deleteModal.isOpen);
  useEscapeClose(deleteModal.isOpen, closeDeleteConfirmModal, 230);

  if (!deleteModal.isOpen || !deleteModal.edition) return null;

  const edition = deleteModal.edition;
  const tourName = edition.tournament?.name || edition.name || "Edition";
  const season = edition.season || edition.year;

  const handleDelete = async () => {
    setSubmitting(true);
    const toastId = toast.loading("Deleting edition...");

    try {
      const res = await apiConnector("DELETE", leagueEndpoints.DELETE_LEAGUE, {
        _id: edition._id,
        name: edition.name,
      });

      if (!res.data.success) {
        throw new Error(res.data.message || "Failed to delete edition");
      }

      toast.success(`Deleted ${season} ${tourName}`, { id: toastId });
      await fetchEverything();
      closeDeleteConfirmModal();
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
      aria-label="Delete Edition"
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="!text-[#fca5a5]">
            <AlertTriangle size={18} />
            <span>Delete Edition</span>
          </h3>
          <button className="modal-close" onClick={closeDeleteConfirmModal} type="button">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="text-sm text-[var(--text)] m-0">
            Are you sure you want to permanently remove this edition?
          </p>

          <div className="gd-delete-confirm">
            <b className="text-base text-white block">
              {season} {tourName}
            </b>
            <small className="text-xs text-[var(--text-muted)]">
              This removes the edition from the Roll of Honour and team trophy tallies.
            </small>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-studio btn-ghost"
            onClick={closeDeleteConfirmModal}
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
            {submitting ? "Deleting..." : "Delete Permanently"}
          </button>
        </div>
      </div>
    </div>
  );
}
