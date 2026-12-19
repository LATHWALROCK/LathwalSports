import React, { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { teamEndpoints } from "../../services/apis";
import { fileToDataUrl } from "../../utils/helpers";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import Picklist from "../Picklist";
import Logo from "../Logo";
import { X, Upload, Trash2, ChevronDown, Globe } from "lucide-react";

/**
 * Team Studio Modal (MD GameModal blurred stage + interactive crest dropzone)
 */
export default function CreateTeamModal() {
  const { teamModal, closeCreateTeamModal, sports, tournaments, teams, fetchEverything } =
    useSports();

  const [name, setName] = useState("");
  const [teamIdentifier, setTeamIdentifier] = useState("");
  const [isCurrent, setIsCurrent] = useState(true);
  const [sport, setSport] = useState("");
  const [type, setType] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [selectedTournaments, setSelectedTournaments] = useState([]);
  const [groupIdentifier, setGroupIdentifier] = useState("");
  const [groupName, setGroupName] = useState("");
  const [showGroupSection, setShowGroupSection] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const isEditing = !!teamModal.editingTeam;

  const overlayHandlers = useOverlayClose(closeCreateTeamModal, teamModal.isOpen);
  useEscapeClose(teamModal.isOpen, closeCreateTeamModal, 230);

  const existingIdentifiers = Array.from(
    new Set(
      teams
        .filter((t) => (!sport ? true : String(t.sport?._id || t.sport) === String(sport)))
        .map((t) => t.teamIdentifier)
        .filter(Boolean)
    )
  );

  const existingGroups = Array.from(
    new Map(
      teams
        .filter((t) => t.groupIdentifier || t.groupName)
        .map((t) => {
          const id =
            t.groupIdentifier ||
            (t.groupName
              ? t.groupName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
              : "");
          return [id, { id, name: t.groupName || t.groupIdentifier }];
        })
    ).values()
  );

  useEffect(() => {
    if (teamModal.isOpen) {
      if (teamModal.editingTeam) {
        const t = teamModal.editingTeam;
        setName(t.name || "");
        setTeamIdentifier(t.teamIdentifier || "");
        setSport(t.sport?._id || t.sport || "");
        setType(t.type || "National");
        setCountry(t.country || "");
        setCity(t.city || "");

        const tourIds = [];
        if (Array.isArray(t.tournaments)) {
          t.tournaments.forEach((tour) => {
            const id = tour?._id || tour;
            if (id && !tourIds.includes(id)) tourIds.push(id);
          });
        }
        const singleId = t.tournament?._id || t.tournament;
        if (singleId && !tourIds.includes(singleId)) tourIds.push(singleId);
        setSelectedTournaments(tourIds);

        setGroupIdentifier(t.groupIdentifier || "");
        setGroupName(t.groupName || "");
        setShowGroupSection(Boolean(t.groupIdentifier || t.groupName));
        setIsCurrent(t.isCurrent !== undefined ? !!t.isCurrent : true);
        setImageFile(null);
        setPreview(t.imageUrl || null);
      } else {
        setName(teamModal.name || "");
        setTeamIdentifier(teamModal.teamIdentifier || "");
        setSport(teamModal.sportId || "");

        const tour = tournaments.find((t) => t._id === teamModal.tournamentId);
        if (tour) {
          setSelectedTournaments([tour._id]);
          setType(teamModal.type || (tour.type === "League" ? "League" : "National"));
        } else {
          setSelectedTournaments([]);
          setType(teamModal.type || "");
        }

        setGroupIdentifier(teamModal.groupIdentifier || "");
        setGroupName(teamModal.groupName || "");
        setShowGroupSection(Boolean(teamModal.groupIdentifier || teamModal.groupName));
        setCountry(teamModal.country || "");
        setCity(teamModal.city || "");
        setImageFile(null);
        setPreview(null);
        setIsCurrent(teamModal.isCurrent !== undefined ? teamModal.isCurrent : true);
      }
    }
  }, [
    teamModal.isOpen,
    teamModal.editingTeam,
    teamModal.sportId,
    teamModal.tournamentId,
    teamModal.teamIdentifier,
    teamModal.name,
    teamModal.type,
    teamModal.country,
    teamModal.city,
    teamModal.groupIdentifier,
    teamModal.groupName,
    teamModal.isCurrent,
    tournaments,
  ]);

  if (!teamModal.isOpen) return null;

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
    if (!name.trim()) return toast.error("Please enter team name");
    if (!sport) return toast.error("Please select a sport");
    if (!type) return toast.error("Please select a team type");
    if (!isEditing && !imageFile) return toast.error("Please upload team crest/logo");
    if (isEditing && !imageFile && !preview) return toast.error("Please upload team crest/logo");

    const cleanId = teamIdentifier.trim()
      ? teamIdentifier.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      : name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    setSubmitting(true);
    const toastId = toast.loading(isEditing ? "Updating team..." : "Saving team record...");

    try {
      const formData = new FormData();
      if (isEditing) formData.append("_id", teamModal.editingTeam._id);
      formData.append("name", name.trim());
      formData.append("teamIdentifier", cleanId);
      formData.append("isCurrent", String(isCurrent));
      formData.append("sport", sport);
      formData.append("type", type);
      if (country) formData.append("country", country.trim());
      if (city) formData.append("city", city.trim());

      formData.append("tournaments", JSON.stringify(selectedTournaments));
      formData.append("tournament", selectedTournaments[0] || "");

      if (type === "National") {
        formData.append("groupIdentifier", "");
        formData.append("groupName", "");
      } else {
        const cleanGroupId = groupIdentifier.trim()
          ? groupIdentifier.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
          : "";
        formData.append("groupIdentifier", cleanGroupId);
        formData.append("groupName", groupName.trim());
      }

      if (imageFile) formData.append("image", imageFile);

      const endpoint = isEditing ? teamEndpoints.UPDATE_TEAM : teamEndpoints.CREATE_TEAM;
      const res = await apiConnector(isEditing ? "PUT" : "POST", endpoint, formData, {
        "Content-Type": "multipart/form-data",
      });

      if (!res.data.success) {
        throw new Error(res.data.message || "Failed to save team");
      }

      toast.success(isEditing ? `Team "${name}" updated!` : `Team "${name}" saved!`, { id: toastId });
      await fetchEverything();

      if (teamModal.onSuccessCallback && res.data.team) {
        teamModal.onSuccessCallback(res.data.team, teamModal.role);
      }

      closeCreateTeamModal();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Team save failed", { id: toastId });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTournaments = tournaments.filter((t) => {
    if (sport && (t.sport?._id || t.sport) !== sport) return false;
    if (type === "National") return t.type === "International" || t.type !== "League";
    if (type === "League") return t.type === "League";
    return true;
  });

  const availableTournamentsToAdd = filteredTournaments.filter(
    (t) => !selectedTournaments.includes(t._id)
  );

  return (
    <div
      className="modal-overlay sub-modal"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit Team" : "Create Team"}
    >
      <div className="modal-dialog lg" onClick={(e) => e.stopPropagation()}>
        {/* Blurred Atmospheric Stage */}
        <div className="gd-stage compact">
          {preview && <img src={preview} alt="" className="gd-stage-bg" />}
          <div className="gd-stage-scrim" />
          <div className="gd-stage-actions">
            <span className="gd-float-btn pointer-events-none">
              {isEditing ? `Edit Team (${teamModal.editingTeam?.name || "Era"})` : "New Team Era"}
            </span>
          </div>
        </div>

        {/* Interactive Square Crest Dropzone */}
        <div
          className={`gd-cover-overlap studio-sm cursor-pointer transition-all ${
            !preview ? "is-empty" : ""
          } ${dragOver ? "ring-2 ring-[var(--accent)] scale-[1.02]" : ""}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          title="Click or drop team crest"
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
              <img src={preview} alt="Team preview" />
              <button
                type="button"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-[6px] bg-black/75 text-white grid place-items-center hover:bg-red-600 transition-colors"
                title="Remove crest"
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
            <div className="text-center px-2">
              <Upload size={22} className="mx-auto mb-1 opacity-80" />
              <span className="text-[11px] font-semibold block leading-tight">Upload Crest</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body pt-1">
            {/* Row 1: Sport & Team Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-group">
                <label htmlFor="team-sport">Sport *</label>
                <Picklist
                  id="team-sport"
                  variant="modal"
                  value={sport}
                  onChange={(val) => {
                    setSport(val);
                    setSelectedTournaments((prev) =>
                      prev.filter((tid) => {
                        const tour = tournaments.find((t) => t._id === tid);
                        return tour && (tour.sport?._id || tour.sport) === val;
                      })
                    );
                  }}
                  placeholder="Select Sport"
                  options={sports.map((s) => ({ value: s._id, label: s.name, logo: s.imageUrl }))}
                />
              </div>

              <div className="form-group">
                <label>Team Type *</label>
                <Picklist
                  variant="modal"
                  value={type}
                  onChange={(val) => {
                    setType(val);
                    if (val === "National") {
                      setGroupIdentifier("");
                      setGroupName("");
                      setShowGroupSection(false);
                      setSelectedTournaments((prev) =>
                        prev.filter((tid) => {
                          const tour = tournaments.find((t) => t._id === tid);
                          return tour && (tour.type === "International" || tour.type !== "League");
                        })
                      );
                    } else if (val === "League") {
                      setSelectedTournaments((prev) =>
                        prev.filter((tid) => {
                          const tour = tournaments.find((t) => t._id === tid);
                          return tour && tour.type === "League";
                        })
                      );
                    }
                  }}
                  placeholder="Select Team Type"
                  options={[
                    { value: "National", label: "National Team" },
                    { value: "League", label: "Club / Franchise" },
                  ]}
                />
              </div>
            </div>

            {/* Row 2: Team Name & Era Identifier */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-group">
                <label htmlFor="team-name">Team Name *</label>
                <input
                  id="team-name"
                  className="form-control"
                  type="text"
                  placeholder="e.g. Real Madrid, Chennai Super Kings…"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!teamIdentifier) {
                      setTeamIdentifier(
                        e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
                      );
                    }
                  }}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="team-identifier">Era Identifier *</label>
                <input
                  id="team-identifier"
                  className="form-control"
                  type="text"
                  placeholder="e.g. chennai-super-kings"
                  value={teamIdentifier}
                  onChange={(e) => setTeamIdentifier(e.target.value)}
                  list="existing-team-identifiers"
                  required
                />
                <datalist id="existing-team-identifiers">
                  {existingIdentifiers.map((idVal) => (
                    <option key={idVal} value={idVal} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Row 3: Location & Current Active Version */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="form-group">
                <label>
                  {type === "League" ? "City" : type === "National" ? "Country" : "City / Country"}
                </label>
                <input
                  className="form-control"
                  type="text"
                  placeholder={type === "League" ? "e.g. Madrid, Mumbai" : "e.g. India, Spain"}
                  value={type === "League" ? city : country}
                  onChange={(e) =>
                    type === "League" ? setCity(e.target.value) : setCountry(e.target.value)
                  }
                />
              </div>

              <div className="form-group">
                <label>Era Status</label>
                <label className="checkbox-label h-10 px-3 rounded-[var(--radius)] bg-[var(--surface2)] border border-[var(--border)]">
                  <input
                    type="checkbox"
                    checked={isCurrent}
                    onChange={(e) => setIsCurrent(e.target.checked)}
                  />
                  <span>Current Active Version</span>
                </label>
              </div>
            </div>

            {/* Row 4: Associated Competitions */}
            <div className="form-group">
              <div className="flex items-center justify-between">
                <label>Associated Competitions</label>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {selectedTournaments.length} selected
                </span>
              </div>

              <Picklist
                variant="modal"
                value=""
                onChange={(val) => {
                  if (val && !selectedTournaments.includes(val)) {
                    setSelectedTournaments((prev) => [...prev, val]);
                  }
                }}
                placeholder={
                  !sport
                    ? "Select sport first"
                    : !type
                    ? "Select team type first"
                    : availableTournamentsToAdd.length === 0
                    ? "No available competitions"
                    : "Select & add competition…"
                }
                options={availableTournamentsToAdd.map((t) => ({
                  value: t._id,
                  label: t.name,
                  logo: t.imageUrl,
                }))}
                disabled={!sport || availableTournamentsToAdd.length === 0}
                searchable
              />

              {selectedTournaments.length > 0 && (
                <div className="comp-tags-container">
                  {selectedTournaments.map((tId) => {
                    const tDoc = tournaments.find((t) => t._id === tId);
                    return (
                      <span key={tId} className="comp-tag-pill">
                        {tDoc?.imageUrl && <Logo url={tDoc.imageUrl} label={tDoc.name} size="xs" />}
                        <span>{tDoc?.name || "Competition"}</span>
                        <button
                          type="button"
                          className="btn-remove-tag"
                          onClick={() =>
                            setSelectedTournaments((prev) => prev.filter((id) => id !== tId))
                          }
                        >
                          <X size={12} />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Row 5: Collapsible Franchise / Ownership Group (Only for Club Teams) */}
            {type !== "National" && (
              <div className="form-group-card">
                <button
                  type="button"
                  onClick={() => setShowGroupSection((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe size={14} className="text-[#fbbf24] shrink-0" />
                    <span className="text-xs font-semibold text-[var(--text)] truncate">
                      Franchise / Ownership Group
                    </span>
                    {groupName && (
                      <span className="studio-pill gold !text-[10px] !py-0.5">{groupName}</span>
                    )}
                  </div>
                  <ChevronDown
                    size={15}
                    className={`text-[var(--text-muted)] transition-transform ${
                      showGroupSection ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showGroupSection && (
                  <div className="pt-3 mt-3 border-t border-[var(--border)] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="form-group">
                        <label htmlFor="group-name">Group Display Name</label>
                        <input
                          id="group-name"
                          className="form-control"
                          type="text"
                          placeholder="e.g. City Football Group"
                          value={groupName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setGroupName(val);
                            if (!val.trim()) {
                              setGroupIdentifier("");
                              return;
                            }
                            const matched = existingGroups.find(
                              (g) => g.name.toLowerCase() === val.toLowerCase()
                            );
                            if (matched) setGroupIdentifier(matched.id);
                            else {
                              setGroupIdentifier(
                                val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
                              );
                            }
                          }}
                          list="existing-group-names"
                        />
                        <datalist id="existing-group-names">
                          {existingGroups.map((g) => (
                            <option key={g.id} value={g.name} />
                          ))}
                        </datalist>
                      </div>

                      <div className="form-group">
                        <label htmlFor="group-identifier">Group Slug</label>
                        <input
                          id="group-identifier"
                          className="form-control"
                          type="text"
                          placeholder="e.g. city-football-group"
                          value={groupIdentifier}
                          onChange={(e) => setGroupIdentifier(e.target.value)}
                        />
                      </div>
                    </div>

                    {(groupName || groupIdentifier) && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          className="text-xs text-[var(--text-muted)] hover:text-[#fca5a5] cursor-pointer"
                          onClick={() => {
                            setGroupName("");
                            setGroupIdentifier("");
                          }}
                        >
                          Clear Group
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-studio btn-ghost"
              onClick={closeCreateTeamModal}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-studio btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Update Team" : "Save Team"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
