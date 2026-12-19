import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { sportEndpoints } from "../../services/apis";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import { X, Trash2, AlertTriangle } from "lucide-react";

export default function CreateSportModal() {
  const { sportModal, closeCreateSportModal, sports, tournaments, fetchEverything } = useSports();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [armedDeleteId, setArmedDeleteId] = useState(null);

  const armedSport = sports.find((s) => s._id === armedDeleteId);
  const linkedCompetitionsCount = armedSport
    ? tournaments.filter((t) => String(t.sport?._id || t.sport) === String(armedSport._id)).length
    : 0;

  const closeDeleteConfirm = () => {
    if (!deleting) setArmedDeleteId(null);
  };

  const overlayHandlers = useOverlayClose(closeCreateSportModal, sportModal.isOpen && !armedSport);
  useEscapeClose(sportModal.isOpen && !armedSport, closeCreateSportModal, 230);

  const deleteOverlayHandlers = useOverlayClose(closeDeleteConfirm, Boolean(armedSport));
  useEscapeClose(Boolean(armedSport), closeDeleteConfirm, 250);

  useEffect(() => {
    if (sportModal.isOpen) {
      setName("");
      setArmedDeleteId(null);
      setDeleting(false);
    }
  }, [sportModal.isOpen]);

  if (!sportModal.isOpen) return null;

  const handleDeleteSport = async (sportItem) => {
    setDeleting(true);
    const toastId = toast.loading(`Deleting ${sportItem.name}...`);
    try {
      const res = await apiConnector("DELETE", sportEndpoints.DELETE_SPORT, {
        _id: sportItem._id,
        name: sportItem.name,
      });
      if (res.data.success) {
        toast.success(`Sport "${sportItem.name}" deleted`, { id: toastId });
        setArmedDeleteId(null);
        await fetchEverything();
      } else {
        toast.error(res.data.message || "Failed to delete sport", { id: toastId });
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Failed to delete sport", {
        id: toastId,
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a sport name");
      return;
    }

    setSubmitting(true);
    const toastId = toast.loading("Creating new sport...");

    try {
      const formData = new FormData();
      formData.append("name", name.trim());

      const res = await apiConnector("POST", sportEndpoints.CREATE_SPORT, formData, {
        "Content-Type": "multipart/form-data",
      });

      if (!res.data.success) {
        throw new Error(res.data.message || "Failed to create sport");
      }

      toast.success(`Sport "${name}" created!`, { id: toastId });
      await fetchEverything();

      if (sportModal.onSuccessCallback && res.data.sport) {
        sportModal.onSuccessCallback(res.data.sport);
      }

      setName("");
      closeCreateSportModal();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Sport creation failed", {
        id: toastId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="modal-overlay sub-modal"
        onPointerDown={overlayHandlers.onPointerDown}
        onClick={overlayHandlers.onClick}
        role="dialog"
        aria-modal="true"
        aria-label="Manage Sports"
      >
        <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>Manage Sports</h3>
            <button className="modal-close" onClick={closeCreateSportModal} type="button">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="sport-name">Add New Sport *</label>
                <input
                  id="sport-name"
                  className="form-control"
                  type="text"
                  placeholder="e.g. Football, Cricket, Basketball…"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              {sports.length > 0 && (
                <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
                  <span className="stat-kicker block tabular-nums">
                    Existing Sports ({sports.length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {sports.map((s) => (
                      <div
                        key={s._id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] border text-xs font-medium ${
                          armedDeleteId === s._id
                            ? "bg-[rgba(239,68,68,0.14)] border-[rgba(239,68,68,0.45)] text-[#fca5a5]"
                            : "bg-[var(--surface2)] border-[var(--border)] text-[var(--text)]"
                        }`}
                      >
                        <span>{s.name}</span>
                        <button
                          type="button"
                          onClick={() => setArmedDeleteId(s._id)}
                          title={`Delete ${s.name}`}
                          aria-label={`Delete ${s.name}`}
                          className="text-[var(--text-muted)] hover:text-[#f87171] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-studio btn-ghost"
                onClick={closeCreateSportModal}
                disabled={submitting}
              >
                Cancel
              </button>
              <button type="submit" className="btn-studio btn-primary" disabled={submitting}>
                {submitting ? "Creating..." : "Save Sport"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {armedSport && (
        <div
          className="modal-overlay sub-modal !z-[250]"
          onPointerDown={deleteOverlayHandlers.onPointerDown}
          onClick={deleteOverlayHandlers.onClick}
          role="dialog"
          aria-modal="true"
          aria-label="Delete Sport"
        >
          <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="!text-[#fca5a5]">
                <AlertTriangle size={18} />
                <span>Delete Sport</span>
              </h3>
              <button
                className="modal-close"
                onClick={closeDeleteConfirm}
                type="button"
                disabled={deleting}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <p className="text-sm text-[var(--text)] m-0">
                Are you sure you want to permanently delete this sport?
              </p>

              <div className="gd-delete-confirm">
                <b className="text-base text-white block">{armedSport.name}</b>
                <small className="text-xs text-[#fca5a5] leading-relaxed">
                  {linkedCompetitionsCount > 0
                    ? `${linkedCompetitionsCount} ${
                        linkedCompetitionsCount === 1 ? "competition currently belongs" : "competitions currently belong"
                      } to this sport.`
                    : "This permanently removes the sport from your tracker."}
                </small>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-studio btn-ghost"
                onClick={closeDeleteConfirm}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-studio btn-danger-soft"
                onClick={() => handleDeleteSport(armedSport)}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Sport"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
