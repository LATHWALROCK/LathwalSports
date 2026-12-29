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

const FORMAT_OPTIONS = [
  { value: "standard", label: "Standard (1 Winner)" },
  { value: "conference_final", label: "2 Conferences + Final" },
  { value: "split_leagues", label: "Split Leagues (2 Winners)" },
];

/**
 * Edition Studio Modal
 * Supports Standard, 2 Conferences + Final (e.g. NFL AFC/NFC), and Split Leagues (e.g. Pre-merger AFL/NFL).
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
  const [editionFormat, setEditionFormat] = useState("standard");
  const [branch1Name, setBranch1Name] = useState("AFC");
  const [branch2Name, setBranch2Name] = useState("NFC");

  // Standard slots
  const [winnerId, setWinnerId] = useState("");
  const [runnerUpId, setRunnerUpId] = useState("");
  const [shared, setShared] = useState(false);

  // Branch / Conference slots
  const [b1WinnerId, setB1WinnerId] = useState("");
  const [b1RuId, setB1RuId] = useState("");
  const [b2WinnerId, setB2WinnerId] = useState("");
  const [b2RuId, setB2RuId] = useState("");
  const [overallSide, setOverallSide] = useState(""); // "" | "branch1" | "branch2"

  const [participants, setParticipants] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const overlayHandlers = useOverlayClose(closeEditionModal, editionModal.isOpen);
  useEscapeClose(editionModal.isOpen, closeEditionModal, 200);

  const applyTournamentDefaults = (tourObj) => {
    if (tourObj?.hasBranches) {
      setEditionFormat("conference_final");
      const firstPreset = tourObj.branchPresets?.[0];
      setBranch1Name(firstPreset?.branches?.[0] || "AFC");
      setBranch2Name(firstPreset?.branches?.[1] || "NFC");
    } else {
      setEditionFormat("standard");
      setBranch1Name("AFC");
      setBranch2Name("NFC");
    }
  };

  useEffect(() => {
    if (editionModal.isOpen) {
      if (editionModal.editingEdition) {
        const e = editionModal.editingEdition;
        const tourId = e.tournament?._id || e.tournament || "";
        const tourObj = tournaments.find((t) => t._id === tourId) || e.tournament;
        const fmt = e.editionFormat || "standard";

        setSport(e.sport?._id || e.sport || "");
        setTournament(tourId);
        setSeason(e.season || (e.year ? String(e.year) : ""));
        setEditionFormat(fmt);

        const defaultB1 = tourObj?.branchPresets?.[0]?.branches?.[0] || "AFC";
        const defaultB2 = tourObj?.branchPresets?.[0]?.branches?.[1] || "NFC";
        const b1 = e.branches?.[0] || defaultB1;
        const b2 = e.branches?.[1] || defaultB2;
        setBranch1Name(b1);
        setBranch2Name(b2);

        const list = e.teams || [];

        if (fmt === "standard") {
          const winPos = list.find((t) => t.position === 1);
          const ruPos = list.find((t) => t.position === 2);
          const winTeamId = String(winPos?.team?._id || winPos?.team || "");
          const ruTeamId = String(ruPos?.team?._id || ruPos?.team || "");
          setWinnerId(winTeamId);
          setRunnerUpId(ruTeamId);
          setB1WinnerId("");
          setB1RuId("");
          setB2WinnerId("");
          setB2RuId("");
          setOverallSide("");

          const otherTeams = list
            .filter((t) => {
              const tid = String(t.team?._id || t.team || "");
              return tid && tid !== winTeamId && tid !== ruTeamId;
            })
            .map((t) => ({ teamId: String(t.team?._id || t.team) }));
          setParticipants(otherTeams);
        } else {
          const getId = (entry) => String(entry?.team?._id || entry?.team || "");
          const b1Win = list.find((t) => t.branch === b1 && t.branchPosition === 1);
          const b1Ru = list.find((t) => t.branch === b1 && t.branchPosition === 2);
          const b2Win = list.find((t) => t.branch === b2 && t.branchPosition === 1);
          const b2Ru = list.find((t) => t.branch === b2 && t.branchPosition === 2);

          const b1WId = getId(b1Win);
          const b1RId = getId(b1Ru);
          const b2WId = getId(b2Win);
          const b2RId = getId(b2Ru);

          setB1WinnerId(b1WId);
          setB1RuId(b1RId);
          setB2WinnerId(b2WId);
          setB2RuId(b2RId);
          setWinnerId("");
          setRunnerUpId("");

          if (fmt === "conference_final") {
            const overallWin = list.find((t) => t.position === 1);
            const overallWId = getId(overallWin);
            if (overallWId && overallWId === b1WId) setOverallSide("branch1");
            else if (overallWId && overallWId === b2WId) setOverallSide("branch2");
            else setOverallSide("");
          } else {
            setOverallSide("");
          }

          const used = new Set([b1WId, b1RId, b2WId, b2RId].filter(Boolean));
          const otherTeams = list
            .filter((t) => {
              const tid = getId(t);
              return tid && !used.has(tid);
            })
            .map((t) => ({ teamId: getId(t) }));
          setParticipants(otherTeams);
        }

        setShared(!!e.shared);
        setPreview(e.leagueImageUrl || null);
        setImageFile(null);
      } else {
        const defTourId = editionModal.defaultTournamentId || "";
        const tourObj = tournaments.find((t) => t._id === defTourId);

        setSport(editionModal.defaultSportId || "");
        setTournament(defTourId);
        setSeason("");
        setWinnerId("");
        setRunnerUpId("");
        setB1WinnerId("");
        setB1RuId("");
        setB2WinnerId("");
        setB2RuId("");
        setOverallSide("");
        setParticipants([]);
        setShared(false);
        setImageFile(null);
        setPreview(null);
        applyTournamentDefaults(tourObj);
      }
    }
  }, [
    editionModal.isOpen,
    editionModal.editingEdition,
    editionModal.defaultSportId,
    editionModal.defaultTournamentId,
    tournaments,
  ]);

  useEffect(() => {
    if (sport && tournament) {
      const tour = tournaments.find((t) => t._id === tournament);
      if (tour && (tour.sport?._id || tour.sport) !== sport) {
        setTournament("");
        setWinnerId("");
        setRunnerUpId("");
        setB1WinnerId("");
        setB1RuId("");
        setB2WinnerId("");
        setB2RuId("");
        setOverallSide("");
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
    [
      winnerId,
      runnerUpId,
      b1WinnerId,
      b1RuId,
      b2WinnerId,
      b2RuId,
      ...participants.map((p) => p.teamId),
    ].forEach((tid) => {
      if (tid && !allAvailableTeams.some((t) => t._id === tid)) {
        const found = teams.find((t) => t._id === tid);
        if (found) allAvailableTeams.push(found);
      }
    });
  }
  allAvailableTeams.sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" })
  );

  const usedIds = new Set(
    editionFormat === "standard"
      ? [winnerId, runnerUpId].filter(Boolean)
      : [b1WinnerId, b1RuId, b2WinnerId, b2RuId].filter(Boolean)
  );
  const participantIds = new Set(participants.map((p) => p.teamId));
  const availableParticipantTeams = allAvailableTeams.filter(
    (tm) => !usedIds.has(tm._id) && !participantIds.has(tm._id)
  );

  const clearBranchSlots = () => {
    setWinnerId("");
    setRunnerUpId("");
    setB1WinnerId("");
    setB1RuId("");
    setB2WinnerId("");
    setB2RuId("");
    setOverallSide("");
    setParticipants([]);
  };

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

  const setExclusiveBranchSlot = (slotName, id) => {
    if (slotName === "b1W") setB1WinnerId(id);
    if (slotName === "b1R") setB1RuId(id);
    if (slotName === "b2W") setB2WinnerId(id);
    if (slotName === "b2R") setB2RuId(id);

    if (slotName === "b1W" && !id && overallSide === "branch1") setOverallSide("");
    if (slotName === "b2W" && !id && overallSide === "branch2") setOverallSide("");

    if (id) {
      setParticipants((prev) => prev.filter((p) => p.teamId !== id));
      if (slotName !== "b1W" && b1WinnerId === id) setB1WinnerId("");
      if (slotName !== "b1R" && b1RuId === id) setB1RuId("");
      if (slotName !== "b2W" && b2WinnerId === id) setB2WinnerId("");
      if (slotName !== "b2R" && b2RuId === id) setB2RuId("");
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

    const cleanB1 = branch1Name.trim() || "Conference 1";
    const cleanB2 = branch2Name.trim() || "Conference 2";

    if (editionFormat !== "standard" && cleanB1.toLowerCase() === cleanB2.toLowerCase()) {
      return toast.error("The two conferences / leagues must have different names");
    }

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
      formData.append("shared", String(editionFormat === "standard" ? shared : false));
      formData.append("editionFormat", editionFormat);

      if (editionFormat !== "standard") {
        formData.append("branches", JSON.stringify([cleanB1, cleanB2]));
      } else {
        formData.append("branches", JSON.stringify([]));
      }

      if (imageFile) formData.append("image", imageFile);
      else if (preview && isEditing) formData.append("leagueImageUrl", preview);
      else if (selectedTourObj?.imageUrl) formData.append("leagueImageUrl", selectedTourObj.imageUrl);

      let teamIndex = 0;
      const appendTeam = ({ teamId, position, branch, branchPosition }) => {
        if (!teamId) return;
        formData.append(`teams[${teamIndex}][team]`, teamId);
        if (position !== undefined && position !== null) {
          formData.append(`teams[${teamIndex}][position]`, String(position));
        }
        if (branch) {
          formData.append(`teams[${teamIndex}][branch]`, branch);
        }
        if (branchPosition !== undefined && branchPosition !== null) {
          formData.append(`teams[${teamIndex}][branchPosition]`, String(branchPosition));
        }
        teamIndex++;
      };

      if (editionFormat === "standard") {
        appendTeam({ teamId: winnerId, position: 1 });
        appendTeam({ teamId: runnerUpId, position: 2 });
      } else if (editionFormat === "conference_final") {
        const b1OverallPos =
          overallSide === "branch1" ? 1 : overallSide === "branch2" ? 2 : undefined;
        const b2OverallPos =
          overallSide === "branch2" ? 1 : overallSide === "branch1" ? 2 : undefined;

        appendTeam({
          teamId: b1WinnerId,
          position: b1OverallPos,
          branch: cleanB1,
          branchPosition: 1,
        });
        appendTeam({
          teamId: b1RuId,
          branch: cleanB1,
          branchPosition: 2,
        });
        appendTeam({
          teamId: b2WinnerId,
          position: b2OverallPos,
          branch: cleanB2,
          branchPosition: 1,
        });
        appendTeam({
          teamId: b2RuId,
          branch: cleanB2,
          branchPosition: 2,
        });
      } else if (editionFormat === "split_leagues") {
        // Pre-merger split leagues: each branch has its own independent league champion & runner-up
        appendTeam({
          teamId: b1WinnerId,
          position: 1,
          branch: cleanB1,
          branchPosition: 1,
        });
        appendTeam({
          teamId: b1RuId,
          position: 2,
          branch: cleanB1,
          branchPosition: 2,
        });
        appendTeam({
          teamId: b2WinnerId,
          position: 1,
          branch: cleanB2,
          branchPosition: 1,
        });
        appendTeam({
          teamId: b2RuId,
          position: 2,
          branch: cleanB2,
          branchPosition: 2,
        });
      }

      participants.forEach((p) => {
        appendTeam({ teamId: p.teamId });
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
  const teamOptions = allAvailableTeams.map((tm) => ({
    value: tm._id,
    label: tm.name,
    sub: !tm.isCurrent ? "Past Era" : "",
    logo: tm.imageUrl,
  }));

  const b1WinnerDoc = allAvailableTeams.find((t) => t._id === b1WinnerId);
  const b2WinnerDoc = allAvailableTeams.find((t) => t._id === b2WinnerId);
  const overallWinnerOptions = [
    { value: "", label: "None / Upcoming Final", sub: "Optional" },
    ...(b1WinnerDoc
      ? [
          {
            value: "branch1",
            label: b1WinnerDoc.name,
            sub: `${branch1Name.trim() || "Conference 1"} Winner`,
            logo: b1WinnerDoc.imageUrl,
          },
        ]
      : []),
    ...(b2WinnerDoc
      ? [
          {
            value: "branch2",
            label: b2WinnerDoc.name,
            sub: `${branch2Name.trim() || "Conference 2"} Winner`,
            logo: b2WinnerDoc.imageUrl,
          },
        ]
      : []),
  ];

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
                    clearBranchSlots();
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
                    const tourObj = tournaments.find((t) => t._id === tid);
                    clearBranchSlots();
                    applyTournamentDefaults(tourObj);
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

            {/* Row 2: Season / Year & Edition Format */}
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

              {selectedTour?.hasBranches || editionFormat !== "standard" ? (
                <div className="form-group">
                  <label>Edition Structure</label>
                  <Picklist
                    variant="modal"
                    value={editionFormat}
                    disableSearch
                    hideInitials
                    onChange={(fmt) => {
                      setEditionFormat(fmt);
                      setOverallSide("");
                    }}
                    options={FORMAT_OPTIONS}
                  />
                </div>
              ) : (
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
              )}
            </div>

            {/* Branch Labels & Presets when Multi-Conference / Split Leagues */}
            {editionFormat !== "standard" && (
              <div className="form-group-card space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="stat-kicker">Conferences / Merged Leagues</span>
                  {selectedTour?.branchPresets?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedTour.branchPresets.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (p.branches?.[0]) setBranch1Name(p.branches[0]);
                            if (p.branches?.[1]) setBranch2Name(p.branches[1]);
                          }}
                          className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold border transition-colors cursor-pointer ${
                            branch1Name === p.branches?.[0] && branch2Name === p.branches?.[1]
                              ? "bg-[var(--accent-dim)] border-[var(--accent)] text-white"
                              : "bg-[var(--surface2)] border-[var(--border)] text-[var(--text-muted)] hover:text-white"
                          }`}
                        >
                          {p.label || `${p.branches?.[0]} / ${p.branches?.[1]}`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    className="form-control !h-9 !text-xs"
                    placeholder="Side 1 (e.g. AFC or NFL)"
                    value={branch1Name}
                    onChange={(e) => setBranch1Name(e.target.value)}
                  />
                  <input
                    type="text"
                    className="form-control !h-9 !text-xs"
                    placeholder="Side 2 (e.g. NFC or AFL)"
                    value={branch2Name}
                    onChange={(e) => setBranch2Name(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Edition Winners Section */}
            {editionFormat === "standard" ? (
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
                      ...teamOptions,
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
                      ...teamOptions,
                    ]}
                    searchable
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Side 1 */}
                  <div className="form-group-card space-y-2.5">
                    <span className="stat-kicker !text-[#60a5fa] block">
                      {branch1Name.trim() || "Conference 1"}
                    </span>
                    <div className="form-group">
                      <label>Winner</label>
                      <Picklist
                        variant="modal"
                        value={b1WinnerId}
                        disabled={!tournament}
                        onChange={(val) => setExclusiveBranchSlot("b1W", val)}
                        placeholder={!tournament ? "Select Competition" : "Select Winner"}
                        options={[
                          { value: "", label: "None / TBD", sub: "Optional" },
                          ...teamOptions,
                        ]}
                        searchable
                      />
                    </div>
                    <div className="form-group">
                      <label>Runner-up (Optional)</label>
                      <Picklist
                        variant="modal"
                        value={b1RuId}
                        disabled={!tournament}
                        onChange={(val) => setExclusiveBranchSlot("b1R", val)}
                        placeholder={!tournament ? "Select Competition" : "None"}
                        options={[
                          { value: "", label: "None", sub: "Optional" },
                          ...teamOptions,
                        ]}
                        searchable
                      />
                    </div>
                  </div>

                  {/* Side 2 */}
                  <div className="form-group-card space-y-2.5">
                    <span className="stat-kicker !text-[#4ade80] block">
                      {branch2Name.trim() || "Conference 2"}
                    </span>
                    <div className="form-group">
                      <label>Winner</label>
                      <Picklist
                        variant="modal"
                        value={b2WinnerId}
                        disabled={!tournament}
                        onChange={(val) => setExclusiveBranchSlot("b2W", val)}
                        placeholder={!tournament ? "Select Competition" : "Select Winner"}
                        options={[
                          { value: "", label: "None / TBD", sub: "Optional" },
                          ...teamOptions,
                        ]}
                        searchable
                      />
                    </div>
                    <div className="form-group">
                      <label>Runner-up (Optional)</label>
                      <Picklist
                        variant="modal"
                        value={b2RuId}
                        disabled={!tournament}
                        onChange={(val) => setExclusiveBranchSlot("b2R", val)}
                        placeholder={!tournament ? "Select Competition" : "None"}
                        options={[
                          { value: "", label: "None", sub: "Optional" },
                          ...teamOptions,
                        ]}
                        searchable
                      />
                    </div>
                  </div>
                </div>

                {editionFormat === "conference_final" && (
                  <div className="form-group">
                    <label className="!text-[#fbbf24]">
                      Championship Final Winner (From {branch1Name.trim() || "Side 1"} vs{" "}
                      {branch2Name.trim() || "Side 2"})
                    </label>
                    <Picklist
                      variant="modal gold"
                      value={overallSide}
                      disabled={!tournament || (!b1WinnerId && !b2WinnerId)}
                      disableSearch
                      onChange={setOverallSide}
                      placeholder={
                        !b1WinnerId && !b2WinnerId
                          ? "Select conference winners above first"
                          : "Select Overall Champion"
                      }
                      options={overallWinnerOptions}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Other Participants */}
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
