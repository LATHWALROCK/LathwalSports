import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { leagueEndpoints } from "../../services/apis";
import { fileToDataUrl, startYear, endYear } from "../../utils/helpers";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import Logo from "../Logo";
import Picklist from "../Picklist";
import { X, Upload, Plus } from "lucide-react";

export default function AddEditionModal() {
  const {
    editionModal,
    closeEditionModal,
    openCreateSportModal,
    openCreateTournamentModal,
    openCreateTeamModal,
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
  const [selectedParticipantId, setSelectedParticipantId] = useState("");
  const [shared, setShared] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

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
        setSelectedParticipantId("");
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
        setSelectedParticipantId("");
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
        setSelectedParticipantId("");
      }
    }
  }, [sport, tournament, tournaments]);

  if (!editionModal.isOpen) return null;

  const filteredTournaments = sport
    ? tournaments.filter((t) => (t.sport?._id || t.sport) === sport)
    : [];
  const selectedTour = tournaments.find((t) => t._id === tournament);
  const isClubTournament = selectedTour?.type === "League";

  const filteredTeams = tournament
    ? teams.filter((tm) => {
        if (sport && (tm.sport?._id || tm.sport) !== sport) return false;
        if (isClubTournament) {
          return (
            (tm.tournament?._id || tm.tournament) === tournament ||
            (Array.isArray(tm.tournaments) &&
              tm.tournaments.some((t) => (t?._id || t) === tournament))
          );
        }
        return tm.type === "National";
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

  const handleAddParticipant = () => {
    if (!selectedParticipantId) return;
    setParticipants((prev) => [...prev, { teamId: selectedParticipantId }]);
    setSelectedParticipantId("");
  };

  const handleRemoveParticipant = (indexToRemove) => {
    setParticipants((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const url = await fileToDataUrl(file);
      setPreview(url);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sport) return toast.error("Please select or create a sport");
    if (!tournament) return toast.error("Please select or create a competition");
    if (!season.trim()) return toast.error("Please enter edition season/year");
    if (!winnerId) return toast.error("Please select or create the Winner team");

    const selectedTourObj = tournaments.find((t) => t._id === tournament);
    const tourName = selectedTourObj?.name || "Competition";
    const leagueName = `${season} ${tourName}`;
    const parsedYear =
      endYear(season) || startYear(season) || parseInt(season, 10) || new Date().getFullYear();

    setSubmitting(true);
    const toastId = toast.loading(isEditing ? "Updating edition..." : "Adding edition...");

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
      formData.append(`teams[${teamIndex}][team]`, winnerId);
      formData.append(`teams[${teamIndex}][position]`, "1");
      teamIndex++;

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
        <div className="modal-header">
          <h3>{isEditing ? "Edit Edition" : "Add New Edition"}</h3>
          <button className="modal-close" onClick={closeEditionModal} type="button">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Sport *</label>
              <div className="ref-select-row">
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
                  placeholder={sports.length === 0 ? "No sports yet" : "Select Sport"}
                  options={sports.map((s) => ({ value: s._id, label: s.name, logo: s.imageUrl }))}
                />
                <button
                  type="button"
                  className="btn-ref-create"
                  onClick={() => openCreateSportModal((s) => setSport(s._id))}
                >
                  <Plus size={15} /> Create Sport
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Competition *</label>
              <div className="ref-select-row">
                <Picklist
                  variant="modal"
                  value={tournament}
                  disabled={!sport}
                  onChange={(tid) => {
                    setTournament(tid);
                    setWinnerId("");
                    setRunnerUpId("");
                    setParticipants([]);
                    setSelectedParticipantId("");
                  }}
                  placeholder={!sport ? "Select Sport First" : "Select Competition"}
                  options={filteredTournaments.map((t) => ({
                    value: t._id,
                    label: t.name,
                    sub: t.type === "League" ? "Club" : "International",
                    logo: t.imageUrl,
                  }))}
                />
                <button
                  type="button"
                  className="btn-ref-create"
                  onClick={() =>
                    openCreateTournamentModal({
                      sportId: sport,
                      callback: (newTour) => {
                        setTournament(newTour._id);
                        if (!sport) setSport(newTour.sport?._id || newTour.sport);
                      },
                    })
                  }
                >
                  <Plus size={15} /> Create Competition
                </button>
              </div>
            </div>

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
              <label className="!text-[#fbbf24]">Champions / Winner *</label>
              <div className="ref-select-row">
                <Picklist
                  variant="modal gold"
                  value={winnerId}
                  disabled={!tournament}
                  onChange={handleWinnerChange}
                  placeholder={!tournament ? "Select Competition First" : "Select Winner Team"}
                  options={allAvailableTeams.map((tm) => ({
                    value: tm._id,
                    label: tm.name,
                    sub: !tm.isCurrent ? "Past Era" : "",
                    logo: tm.imageUrl,
                  }))}
                />
                <button
                  type="button"
                  className="btn-ref-create"
                  onClick={() =>
                    openCreateTeamModal({
                      role: "winner",
                      sportId: sport,
                      tournamentId: tournament,
                      callback: (newTeam) => handleWinnerChange(newTeam._id),
                    })
                  }
                >
                  <Plus size={15} /> Create Team
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="!text-[#cbd5e1]">Runner-up (Optional)</label>
              <div className="ref-select-row">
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
                />
                <button
                  type="button"
                  className="btn-ref-create"
                  onClick={() =>
                    openCreateTeamModal({
                      role: "runnerUp",
                      sportId: sport,
                      tournamentId: tournament,
                      callback: (newTeam) => handleRunnerUpChange(newTeam._id),
                    })
                  }
                >
                  <Plus size={15} /> Create Team
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="tabular-nums">Other Participants ({participants.length})</label>
              <div className="ref-select-row">
                <Picklist
                  variant="modal"
                  value={selectedParticipantId}
                  disabled={!tournament}
                  onChange={setSelectedParticipantId}
                  placeholder={
                    !tournament
                      ? "Select Competition First"
                      : availableParticipantTeams.length === 0
                      ? "No more teams"
                      : "Select Participant"
                  }
                  options={availableParticipantTeams.map((tm) => ({
                    value: tm._id,
                    label: tm.name,
                    sub: !tm.isCurrent ? "Past Era" : "",
                    logo: tm.imageUrl,
                  }))}
                />
                <button
                  type="button"
                  className="btn-studio btn-primary !h-10"
                  onClick={handleAddParticipant}
                  disabled={!selectedParticipantId || !tournament}
                >
                  <Plus size={15} /> Add
                </button>
                <button
                  type="button"
                  className="btn-ref-create"
                  onClick={() =>
                    openCreateTeamModal({
                      role: "participant",
                      sportId: sport,
                      tournamentId: tournament,
                      callback: (newTeam) =>
                        setParticipants((prev) => [...prev, { teamId: newTeam._id }]),
                    })
                  }
                >
                  <Plus size={15} /> Create Team
                </button>
              </div>

              {participants.length > 0 && (
                <div className="participants-list">
                  {participants.map((p, idx) => {
                    const tmDoc = teams.find((t) => t._id === p.teamId);
                    return (
                      <div key={p.teamId || idx} className="participant-item">
                        <Logo url={tmDoc?.imageUrl} label={tmDoc?.name} size="xs" />
                        <span>{tmDoc?.name || "Team"}</span>
                        <button
                          type="button"
                          className="btn-remove-participant"
                          onClick={() => handleRemoveParticipant(idx)}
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

            <div className="form-group">
              <label>Edition Poster / Logo (Optional)</label>
              <label className="image-dropzone">
                <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                {preview ? (
                  <div className="dropzone-preview">
                    <img src={preview} alt="Edition preview" />
                    <div className="preview-info">
                      <b>{imageFile?.name || "Poster selected"}</b>
                      <small>Click to change file</small>
                    </div>
                    <button
                      type="button"
                      className="btn-remove-img"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setImageFile(null);
                        setPreview(null);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload size={22} className="text-[#c4b5fd]" />
                    <div>
                      <b className="text-xs text-[var(--text)] block">Click to upload poster</b>
                      <small className="text-[11px] text-[var(--text-muted)]">
                        PNG, SVG, JPG or WebP (falls back to competition logo)
                      </small>
                    </div>
                  </>
                )}
              </label>
            </div>

            <div className="form-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={shared}
                  onChange={(e) => setShared(e.target.checked)}
                />
                <span>Shared Trophy</span>
              </label>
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
