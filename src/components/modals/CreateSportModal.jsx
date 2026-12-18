import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { sportEndpoints } from "../../services/apis";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import { X, Trash2, AlertTriangle } from "lucide-react";

export default function CreateSportModal() {
  const { sportModal, closeCreateSportModal, sports, fetchEverything } = useSports();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [armedDeleteId, setArmedDeleteId] = useState(null);

  const overlayHandlers = useOverlayClose(closeCreateSportModal, sportModal.isOpen);
  useEscapeClose(sportModal.isOpen, closeCreateSportModal, 230);

  useEffect(() => {
    if (sportModal.isOpen) {
      setName("");
      setArmedDeleteId(null);
    }
  }, [sportModal.isOpen]);

  if (!sportModal.isOpen) return null;

  const handleDeleteSport = async (sportItem) => {
    try {
      const res = await apiConnector("DELETE", sportEndpoints.DELETE_SPORT, {
        _id: sportItem._id,
        name: sportItem.name,
      });
      if (res.data.success) {
        toast.success(`Sport "${sportItem.name}" deleted`);
        setArmedDeleteId(null);
        await fetchEverything();
      } else {
        toast.error(res.data.message || "Failed to delete sport");
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Failed to delete sport");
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

  const armedSport = sports.find((s) => s._id === armedDeleteId);

  return (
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
                        onClick={() => setArmedDeleteId(armedDeleteId === s._id ? null : s._id)}
                        title={`Delete ${s.name}`}
                        className="text-[var(--text-muted)] hover:text-[#f87171] cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Two-Step Inline Confirmation Banner */}
                {armedSport && (
                  <div className="gd-delete-confirm">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#fca5a5]">
                      <AlertTriangle size={14} />
                      <span>Confirm deleting “{armedSport.name}”?</span>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        className="btn-studio btn-ghost !h-8 !text-xs"
                        onClick={() => setArmedDeleteId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn-studio btn-danger-soft !h-8 !text-xs"
                        onClick={() => handleDeleteSport(armedSport)}
                      >
                        Delete Sport
                      </button>
                    </div>
                  </div>
                )}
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
  );
}
