import React, { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { leagueEndpoints } from "../../services/apis";
import { fileToDataUrl, startYear, endYear } from "../../utils/helpers";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import Logo from "../Logo";
import Picklist from "../Picklist";
import { X, Upload, Trash2 } from "lucide-react";

/**
 * Edition Studio Modal (MD GameModal blurred stage + interactive poster dropzone)
 */
export default function AddEditionModal() {
  const {
    editionModal,
    closeEditionModal,
    sports,
    tournaments,
    teams,
    fetchEverything,
  } = useSports();

  const isEditing = !!editionModal.editingEdition;

  const [sport, setSport] = useState("");
  const [tournament, setTournament] = useState("");
  const [season, setSeason] = useState("");
  const [winnerId, setWinnerId] = useState("");
  const [runnerUpId, setRunnerUpId] = useState("");
  const [participants, setParticipants] = useState([]);
  const [shared, setShared] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const overlayHandlers = useOverlayClose(closeEditionModal, editionModal.isOpen);
  useEscapeClose(editionModal.isOpen, closeEditionModal, 200);

  useEffect(() => {
    if (editionModal.isOpen) {
      if (editionModal.editingEdition) {
        const e = editionModal.editingEdition;
        setSport(e.sport?._id || e.sport || "");
        setTournament(e.tournament?._id || e.tournament || "");
        setSeason(e.season || (e.year ? String(e.year) : ""));
        const winPos = e.teams?.find((t) => t.position === 1);
        const ruPos = e.teams?.find((t) => t.position === 2);
        const winTeamId = winPos?.team?._id || winPos?.team || "";
        const ruTeamId = ruPos?.team?._id || ruPos?.team || "";
        setWinnerId(winTeamId);
        setRunnerUpId(ruTeamId);

        const otherTeams = (e.teams || [])
          .filter((t) => {
            const tid = t.team?._id || t.team;
            return tid !== winTeamId && tid !== ruTeamId;
          })
          .map((t) => ({ teamId: t.team?._id || t.team }));
        setParticipants(otherTeams);
        setShared(!!e.shared);
        setPreview(e.leagueImageUrl || null);
        setImageFile(null);
      } else {
        setSport(editionModal.defaultSportId || "");
        setTournament(editionModal.defaultTournamentId || "");
        setSeason("");
        setWinnerId("");
        setRunnerUpId("");
        setParticipants([]);
        setShared(false);
        setImageFile(null);
        setPreview(null);
      }
    }
  }, [
    editionModal.isOpen,
    editionModal.editingEdition,
    editionModal.defaultSportId,
    editionModal.defaultTournamentId,
  ]);

  useEffect(() => {
    if (sport && tournament) {
      const tour = tournaments.find((t) => t._id === tournament);
      if (tour && (tour.sport?._id || tour.sport) !== sport) {
        setTournament("");
        setWinnerId("");
        setRunnerUpId("");
        setParticipants([]);
      }
    }
  }, [sport, tournament, tournaments]);

  if (!editionModal.isOpen) return null;

  const filteredTournaments = sport
    ? tournaments.filter((t) => (t.sport?._id || t.sport) === sport)
    : [];
  const selectedTour = tournaments.find((t) => t._id === tournament);

  const filteredTeams = tournament
    ? teams.filter((tm) => {
        if (sport && String(tm.sport?._id || tm.sport || "") !== String(sport)) return false;
        const matchesLegacyTournament =
          String(tm.tournament?._id || tm.tournament || "") === String(tournament);
        const matchesTournaments =
          Array.isArray(tm.tournaments) &&
          tm.tournaments.some((t) => String(t?._id || t || "") === String(tournament));
        return matchesLegacyTournament || matchesTournaments;
      })
    : [];

  const allAvailableTeams = [...filteredTeams];
  if (editionModal.editingEdition) {
    [winnerId, runnerUpId, ...participants.map((p) => p.teamId)].forEach((tid) => {
      if (tid && !allAvailableTeams.some((t) => t._id === tid)) {
        const found = teams.find((t) => t._id === tid);
        if (found) allAvailableTeams.push(found);
      }
    });
  }
  allAvailableTeams.sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" })
  );

  const participantIds = new Set(participants.map((p) => p.teamId));
  const availableParticipantTeams = allAvailableTeams.filter(
    (tm) => tm._id !== winnerId && tm._id !== runnerUpId && !participantIds.has(tm._id)
  );

  const handleWinnerChange = (id) => {
    setWinnerId(id);
    if (id) {
      setParticipants((prev) => prev.filter((p) => p.teamId !== id));
      if (runnerUpId === id) setRunnerUpId("");
    }
  };

  const handleRunnerUpChange = (id) => {
    setRunnerUpId(id);
    if (id) {
      setParticipants((prev) => prev.filter((p) => p.teamId !== id));
      if (winnerId === id) setWinnerId("");
    }
  };

  const handleAddParticipant = (teamId) => {
    if (!teamId) return;
    setParticipants((prev) => {
      if (prev.some((p) => p.teamId === teamId)) return prev;
      const next = [...prev, { teamId }];
      return next.sort((a, b) => {
        const nameA = teams.find((t) => t._id === a.teamId)?.name || "";
        const nameB = teams.find((t) => t._id === b.teamId)?.name || "";
        return nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
      });
    });
  };

  const handleRemoveParticipant = (teamIdToRemove) => {
    setParticipants((prev) => prev.filter((p) => p.teamId !== teamIdToRemove));
  };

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
    if (!sport) return toast.error("Please select a sport");
    if (!tournament) return toast.error("Please select a competition");
    if (!season.trim()) return toast.error("Please enter edition season/year");

    const selectedTourObj = tournaments.find((t) => t._id === tournament);
    const tourName = selectedTourObj?.name || "Competition";
    const leagueName = `${season} ${tourName}`;
    const parsedYear =
      endYear(season) || startYear(season) || parseInt(season, 10) || new Date().getFullYear();

    setSubmitting(true);
    const toastId = toast.loading(isEditing ? "Updating edition..." : "Publishing edition...");

    try {
      const formData = new FormData();
      if (isEditing) formData.append("_id", editionModal.editingEdition._id);
      formData.append("name", leagueName);
      formData.append("year", String(parsedYear));
      formData.append("season", season.trim());
      formData.append("sport", sport);
      formData.append("tournament", tournament);
      formData.append("shared", String(shared));

      if (imageFile) formData.append("image", imageFile);
      else if (preview && isEditing) formData.append("leagueImageUrl", preview);
      else if (selectedTourObj?.imageUrl) formData.append("leagueImageUrl", selectedTourObj.imageUrl);

      let teamIndex = 0;
      if (winnerId) {
        formData.append(`teams[${teamIndex}][team]`, winnerId);
        formData.append(`teams[${teamIndex}][position]`, "1");
        teamIndex++;
      }

      if (runnerUpId) {
        formData.append(`teams[${teamIndex}][team]`, runnerUpId);
        formData.append(`teams[${teamIndex}][position]`, "2");
        teamIndex++;
      }

      participants.forEach((p) => {
        if (p.teamId) {
          formData.append(`teams[${teamIndex}][team]`, p.teamId);
          teamIndex++;
        }
      });

      const endpoint = isEditing ? leagueEndpoints.UPDATE_LEAGUE : leagueEndpoints.CREATE_LEAGUE;
      const res = await apiConnector(isEditing ? "PUT" : "POST", endpoint, formData, {
        "Content-Type": "multipart/form-data",
      });

      if (!res.data.success) throw new Error(res.data.message || "Failed to save edition");

      toast.success(isEditing ? "Edition updated!" : `Edition "${season} ${tourName}" published!`, {
        id: toastId,
      });
      await fetchEverything();
      closeEditionModal();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Failed to save edition", {
        id: toastId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const stageImage = preview || selectedTour?.imageUrl || null;

  return (
    <div
      className="modal-overlay"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit Edition" : "Add New Edition"}
    >
      <div className="modal-dialog lg" onClick={(e) => e.stopPropagation()}>
        {/* Blurred Atmospheric Stage */}
        <div className="gd-stage compact">
          {stageImage && <img src={stageImage} alt="" className="gd-stage-bg" />}
          <div className="gd-stage-scrim" />
          <div className="gd-stage-actions">
            <span className="gd-float-btn pointer-events-none">
              {isEditing ? "Edit Edition" : "New Edition"}
            </span>
          </div>
        </div>

        {/* Interactive Square Poster / Emblem Dropzone */}
        <div
          className={`gd-cover-overlap studio-sm cursor-pointer transition-all ${
            !stageImage ? "is-empty" : ""
          } ${dragOver ? "ring-2 ring-[var(--accent)] scale-[1.02]" : ""}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          title="Click or drop custom edition poster (optional)"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          {stageImage ? (
            <>
              <img src={stageImage} alt="Edition poster preview" />
              {preview && (
                <button
                  type="button"
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-[6px] bg-black/75 text-white grid place-items-center hover:bg-red-600 transition-colors"
                  title="Remove custom poster"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageFile(null);
                    setPreview(null);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </>
          ) : (
            <div className="text-center px-2">
              <Upload size={22} className="mx-auto mb-1 opacity-80" />
              <span className="text-[11px] font-semibold block leading-tight">Poster</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body pt-1">
            {/* Row 1: Sport & Competition */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-group">
                <label>Sport *</label>
                <Picklist
                  variant="modal"
                  value={sport}
                  onChange={(val) => {
                    setSport(val);
                    setTournament("");
                    setWinnerId("");
                    setRunnerUpId("");
                    setParticipants([]);
                  }}
                  placeholder="Select Sport"
                  options={sports.map((s) => ({ value: s._id, label: s.name, logo: s.imageUrl }))}
                />
              </div>

              <div className="form-group">
                <label>Competition *</label>
                <Picklist
                  variant="modal"
                  value={tournament}
                  disabled={!sport}
                  onChange={(tid) => {
                    setTournament(tid);
                    setWinnerId("");
                    setRunnerUpId("");
                    setParticipants([]);
                  }}
                  placeholder={!sport ? "Select Sport First" : "Select Competition"}
                  options={filteredTournaments.map((t) => ({
                    value: t._id,
                    label: t.name,
                    sub: t.type === "League" ? "Club" : "International",
                    logo: t.imageUrl,
                  }))}
                  searchable
                />
              </div>
            </div>

            {/* Row 2: Season / Year & Shared Trophy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="form-group">
                <label htmlFor="edition-season">Season / Year *</label>
                <input
                  id="edition-season"
                  className="form-control"
                  type="text"
                  placeholder="e.g. 2026 or 2025–26"
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Trophy Sharing</label>
                <label className="checkbox-label h-10 px-3 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)]">
                  <input
                    type="checkbox"
                    checked={shared}
                    onChange={(e) => setShared(e.target.checked)}
                  />
                  <span>Shared Trophy (Joint Champions)</span>
                </label>
              </div>
            </div>

            {/* Row 3: Champions & Runner-up */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-group">
                <label className="!text-[#fbbf24]">Champions / Winner (Optional)</label>
                <Picklist
                  variant="modal gold"
                  value={winnerId}
                  disabled={!tournament}
                  onChange={handleWinnerChange}
                  placeholder={!tournament ? "Select Competition First" : "None / Upcoming Edition"}
                  options={[
                    { value: "", label: "None / Upcoming", sub: "Optional" },
                    ...allAvailableTeams.map((tm) => ({
                      value: tm._id,
                      label: tm.name,
                      sub: !tm.isCurrent ? "Past Era" : "",
                      logo: tm.imageUrl,
                    })),
                  ]}
                  searchable
                />
              </div>

              <div className="form-group">
                <label className="!text-[#cbd5e1]">
                  {shared ? "Joint Champion" : "Runner-up (Optional)"}
                </label>
                <Picklist
                  variant="modal silver"
                  value={runnerUpId}
                  disabled={!tournament}
                  onChange={handleRunnerUpChange}
                  placeholder={!tournament ? "Select Competition First" : "None / Not Awarded"}
                  options={[
                    { value: "", label: "None / Not Awarded", sub: "Optional" },
                    ...allAvailableTeams.map((tm) => ({
                      value: tm._id,
                      label: tm.name,
                      sub: !tm.isCurrent ? "Past Era" : "",
                      logo: tm.imageUrl,
                    })),
                  ]}
                  searchable
                />
              </div>
            </div>

            {/* Row 4: Other Participants */}
            <div className="form-group">
              <label className="tabular-nums">Other Participants ({participants.length})</label>
              <Picklist
                variant="modal"
                value=""
                disabled={!tournament || availableParticipantTeams.length === 0}
                onChange={handleAddParticipant}
                placeholder={
                  !tournament
                    ? "Select Competition First"
                    : availableParticipantTeams.length === 0
                    ? "All available teams added"
                    : "Select & add participating team…"
                }
                options={availableParticipantTeams.map((tm) => ({
                  value: tm._id,
                  label: tm.name,
                  sub: !tm.isCurrent ? "Past Era" : "",
                  logo: tm.imageUrl,
                }))}
                searchable
              />

              {participants.length > 0 && (
                <div className="participants-list">
                  {[...participants]
                    .sort((a, b) => {
                      const nameA = teams.find((t) => t._id === a.teamId)?.name || "";
                      const nameB = teams.find((t) => t._id === b.teamId)?.name || "";
                      return nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
                    })
                    .map((p, idx) => {
                      const tmDoc = teams.find((t) => t._id === p.teamId);
                      return (
                        <div key={p.teamId || idx} className="participant-item">
                          <Logo url={tmDoc?.imageUrl} label={tmDoc?.name} size="xs" />
                          <span>{tmDoc?.name || "Team"}</span>
                          <button
                            type="button"
                            className="btn-remove-participant"
                            onClick={() => handleRemoveParticipant(p.teamId)}
                            title="Remove participant"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-studio btn-ghost"
              onClick={closeEditionModal}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-studio btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Publish Edition"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
