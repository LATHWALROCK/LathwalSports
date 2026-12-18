import React, { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { tournamentEndpoints } from "../../services/apis";
import { fileToDataUrl } from "../../utils/helpers";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import Picklist from "../Picklist";
import { X, Upload, Trash2 } from "lucide-react";

/**
 * Competition Studio Modal (MD GameModal blurred stage + interactive square cover dropzone)
 */
export default function CreateTournamentModal() {
  const { tournamentModal, closeCreateTournamentModal, sports, fetchEverything } = useSports();

  const isEditing = Boolean(tournamentModal.editingTournament);
  const [name, setName] = useState("");
  const [sport, setSport] = useState("");
  const [type, setType] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const overlayHandlers = useOverlayClose(closeCreateTournamentModal, tournamentModal.isOpen);
  useEscapeClose(tournamentModal.isOpen, closeCreateTournamentModal, 230);

  useEffect(() => {
    if (tournamentModal.isOpen) {
      if (tournamentModal.editingTournament) {
        const tour = tournamentModal.editingTournament;
        setName(tour.name || "");
        setSport(tour.sport?._id || tour.sport || tournamentModal.sportId || "");
        setType(tour.type || "");
        setPreview(tour.imageUrl || null);
        setImageFile(null);
      } else {
        setName("");
        setSport(tournamentModal.sportId || "");
        setType("");
        setImageFile(null);
        setPreview(null);
      }
    }
  }, [tournamentModal.isOpen, tournamentModal.editingTournament, tournamentModal.sportId]);

  if (!tournamentModal.isOpen) return null;

  const processFile = async (file) => {
    if (!file) return;
    setImageFile(file);
    const url = await fileToDataUrl(file);
    setPreview(url);
  };

  const handleFileChange = async (e) => {
    await processFile(e.target.files?.[0]);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    await processFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Please enter competition name");
    if (!sport) return toast.error("Please select a sport");
    if (!type) return toast.error("Please select competition type");
    if (!isEditing && !imageFile) return toast.error("Please upload competition logo");
    if (isEditing && !imageFile && !preview) return toast.error("Please upload competition logo");

    setSubmitting(true);
    const toastId = toast.loading(isEditing ? "Updating competition..." : "Creating competition...");

    try {
      const formData = new FormData();
      if (isEditing) formData.append("_id", tournamentModal.editingTournament._id);
      formData.append("name", name.trim());
      formData.append("sport", sport);
      formData.append("type", type === "League" ? "League" : "International");
      if (imageFile) formData.append("image", imageFile);

      const endpoint = isEditing
        ? tournamentEndpoints.UPDATE_TOURNAMENT
        : tournamentEndpoints.CREATE_TOURNAMENT;
      const res = await apiConnector(isEditing ? "PUT" : "POST", endpoint, formData, {
        "Content-Type": "multipart/form-data",
      });

      if (!res.data.success) {
        throw new Error(res.data.message || `Failed to ${isEditing ? "update" : "create"} competition`);
      }

      toast.success(`Competition "${name.trim()}" ${isEditing ? "updated" : "created"}!`, { id: toastId });
      await fetchEverything();

      if (tournamentModal.onSuccessCallback && res.data.tournament) {
        tournamentModal.onSuccessCallback(res.data.tournament);
      }

      closeCreateTournamentModal();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Operation failed", { id: toastId });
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
      aria-label={isEditing ? "Edit Competition" : "Create Competition"}
    >
      <div className="modal-dialog sm" onClick={(e) => e.stopPropagation()}>
        {/* Blurred Atmospheric Stage */}
        <div className="gd-stage compact">
          {preview && <img src={preview} alt="" className="gd-stage-bg" />}
          <div className="gd-stage-scrim" />
          <div className="gd-stage-actions">
            <span className="gd-float-btn pointer-events-none">
              {isEditing ? "Edit Competition" : "New Competition"}
            </span>
            <button
              type="button"
              className="gd-float-btn"
              onClick={closeCreateTournamentModal}
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Interactive Square Dropzone Trigger */}
        <div
          className={`gd-cover-overlap studio-sm cursor-pointer transition-all ${
            dragOver ? "ring-2 ring-[var(--accent)] scale-[1.02]" : ""
          }`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          title="Click or drop competition logo"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          {preview ? (
            <>
              <img src={preview} alt="Competition preview" />
              <button
                type="button"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-[6px] bg-black/75 text-white grid place-items-center hover:bg-red-600 transition-colors"
                title="Remove logo"
                onClick={(e) => {
                  e.stopPropagation();
                  setImageFile(null);
                  setPreview(null);
                }}
              >
                <Trash2 size={12} />
              </button>
            </>
          ) : (
            <div className="text-center text-[#1a1a24] px-2">
              <Upload size={24} className="mx-auto mb-1 opacity-70" />
              <span className="text-[11px] font-bold block leading-tight">Upload Logo</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body pt-1">
            <div className="form-group">
              <label htmlFor="comp-sport">Sport *</label>
              <Picklist
                id="comp-sport"
                variant="modal"
                value={sport}
                onChange={setSport}
                placeholder="Select Sport"
                options={sports.map((s) => ({ value: s._id, label: s.name, logo: s.imageUrl }))}
              />
            </div>

            <div className="form-group">
              <label htmlFor="tour-name">Competition Name *</label>
              <input
                id="tour-name"
                className="form-control"
                type="text"
                placeholder="e.g. FIFA World Cup, Premier League, IPL…"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="comp-type">Format *</label>
              <Picklist
                id="comp-type"
                variant="modal"
                value={type}
                onChange={setType}
                placeholder="Select Competition Format"
                options={[
                  { value: "International", label: "International Tournament" },
                  { value: "League", label: "Club / Franchise League" },
                ]}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-studio btn-ghost"
              onClick={closeCreateTournamentModal}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-studio btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Create Competition"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
