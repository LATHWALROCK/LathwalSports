import React, { useState, useEffect, useMemo, useRef } from "react";
import { toast } from "react-hot-toast";
import { useSports } from "../../context/SportsContext";
import { apiConnector } from "../../services/apiConnector";
import { leagueEndpoints } from "../../services/apis";
import { useOverlayClose, useEscapeClose } from "../../hooks/useOverlayClose";
import { extractEditionYear, parseEditionOutcomes } from "../../utils/helpers";
import Logo from "../Logo";
import Picklist from "../Picklist";
import { Layers, Search, CheckSquare, Square, RotateCcw, Sparkles } from "lucide-react";

/**
 * Encodes an edition assignment role + optional conference/split branch into one stable string key.
 * Keys: "" (none) | "participant" | "winner" | "runnerUp" | "winner::<branch>" | "runnerUp::<branch>" | "branchWinner::<branch>"
 */
const encodeSlotValue = (slot, edition) => {
  if (!slot) return "";
  const fmt = edition?.editionFormat || "standard";
  const branch = slot.branch ? String(slot.branch).trim() : "";

  if (fmt === "split_leagues") {
    if (slot.branchPosition === 1 && branch) return `branchWinner::${branch}`;
    if (slot.position === 1 && branch) return `branchWinner::${branch}`;
    return "participant";
  }

  if (fmt === "conference_final") {
    if (slot.position === 1 && branch) return `winner::${branch}`;
    if (slot.branchPosition === 1 && branch) return `branchWinner::${branch}`;
    return "participant";
  }

  if (slot.position === 1) return "winner";
  if (slot.position === 2) return "runnerUp";
  return "participant";
};

const decodeRoleKey = (roleKey) => {
  if (!roleKey) return { role: "remove", branch: "" };
  const [role, branch = ""] = String(roleKey).split("::");
  return { role, branch };
};

const getRoleOptionsForEdition = (edition) => {
  const fmt = edition?.editionFormat || "standard";
  const branches = Array.isArray(edition?.branches) ? edition.branches.filter(Boolean) : [];
  const b1 = branches[0] || "Conference 1";
  const b2 = branches[1] || "Conference 2";

  if (fmt === "split_leagues") {
    return [
      { value: "", label: "Not in Edition" },
      { value: "participant", label: "Participant" },
      { value: `branchWinner::${b1}`, label: `${b1} Champion` },
      { value: `branchWinner::${b2}`, label: `${b2} Champion` },
    ];
  }

  if (fmt === "conference_final") {
    return [
      { value: "", label: "Not in Edition" },
      { value: "participant", label: "Participant" },
      { value: `branchWinner::${b1}`, label: `${b1} Winner` },
      { value: `branchWinner::${b2}`, label: `${b2} Winner` },
      { value: `winner::${b1}`, label: `Super Bowl Winner (${b1})` },
      { value: `winner::${b2}`, label: `Super Bowl Winner (${b2})` },
    ];
  }

  return [
    { value: "", label: "Not in Edition" },
    { value: "participant", label: "Participant" },
    { value: "winner", label: "Champion / Winner" },
    { value: "runnerUp", label: edition?.shared ? "Joint Champion" : "Runner-up" },
  ];
};

const roleBadgeClass = (roleKey) => {
  if (!roleKey) return "text-[var(--text-muted)]";
  if (roleKey.startsWith("winner") || roleKey.startsWith("branchWinner")) return "!text-[#fbbf24]";
  if (roleKey.startsWith("runnerUp")) return "!text-[var(--silver)]";
  return "!text-[#4ade80]";
};

export default function BulkTeamEditionsModal({
  isOpen,
  onClose,
  team,
  teamEras = [],
}) {
  const { tournaments, leagues, fetchEverything } = useSports();

  const overlayHandlers = useOverlayClose(onClose, isOpen);
  useEscapeClose(isOpen, onClose, 220);

  const [selectedTournament, setSelectedTournament] = useState("all");
  const [seasonQuery, setSeasonQuery] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "assigned" | "unassigned" | "modified"
  const [checkedIds, setCheckedIds] = useState(() => new Set());
  const [bulkEraId, setBulkEraId] = useState("");
  const [bulkRoleKey, setBulkRoleKey] = useState("participant");
  const [drafts, setDrafts] = useState({}); // leagueId -> { eraId, roleKey }
  const [submitting, setSubmitting] = useState(false);

  const eraIds = useMemo(() => teamEras.map((e) => String(e._id)), [teamEras]);
  const eraIdSet = useMemo(() => new Set(eraIds), [eraIds]);
  const defaultEraId = String(team?._id || eraIds[eraIds.length - 1] || "");

  const eligibleTournaments = useMemo(() => {
    if (!team) return [];
    const sportId = String(team.sport?._id || team.sport || "");
    const linkedTourIds = new Set();

    teamEras.forEach((era) => {
      if (era.tournament) linkedTourIds.add(String(era.tournament?._id || era.tournament));
      if (Array.isArray(era.tournaments)) {
        era.tournaments.forEach((t) => linkedTourIds.add(String(t?._id || t)));
      }
    });
    leagues.forEach((l) => {
      if (l.teams?.some((t) => eraIdSet.has(String(t.team?._id || t.team || "")))) {
        const tid = String(l.tournament?._id || l.tournament || "");
        if (tid) linkedTourIds.add(tid);
      }
    });

    return tournaments
      .filter((t) => {
        const tSportId = String(t.sport?._id || t.sport || "");
        if (sportId && tSportId !== sportId) return false;
        if (linkedTourIds.has(String(t._id))) return true;
        return team.type === "National" ? t.type !== "League" : t.type === "League";
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [team, teamEras, eraIdSet, tournaments, leagues]);

  const eligibleTournamentMap = useMemo(
    () => new Map(eligibleTournaments.map((t) => [String(t._id), t])),
    [eligibleTournaments]
  );

  // Build baseline status of each eligible edition for this team (across all eras)
  const editionRows = useMemo(() => {
    if (!team) return [];
    return leagues
      .filter((ed) => {
        const tid = String(ed.tournament?._id || ed.tournament || "");
        return eligibleTournamentMap.has(tid);
      })
      .map((ed) => {
        const tid = String(ed.tournament?._id || ed.tournament || "");
        const tourObj = eligibleTournamentMap.get(tid) || ed.tournament;
        const existingSlot = (ed.teams || []).find((entry) =>
          eraIdSet.has(String(entry.team?._id || entry.team || ""))
        );
        const origEraId = existingSlot ? String(existingSlot.team?._id || existingSlot.team) : "";
        const origRoleKey = encodeSlotValue(existingSlot, ed);
        const { winners } = parseEditionOutcomes(ed);
        const currentWinnerNames = winners
          .map((w) => w.team?.name)
          .filter(Boolean)
          .join(", ");

        return {
          edition: ed,
          leagueId: String(ed._id),
          tournamentId: tid,
          tournament: tourObj,
          editionYear: extractEditionYear(ed),
          seasonLabel: ed.season || String(ed.year || ""),
          origEraId,
          origRoleKey,
          currentWinnerNames,
        };
      })
      .sort((a, b) => {
        const yearDiff = b.editionYear - a.editionYear;
        if (yearDiff !== 0) return yearDiff;
        return String(a.tournament?.name || "").localeCompare(String(b.tournament?.name || ""));
      });
  }, [team, leagues, eligibleTournamentMap, eraIdSet]);

  // Reset state only when opening the modal (or switching to a different team), never mid-edit
  const lastInitKeyRef = useRef("");
  const latestRowsRef = useRef({ editionRows: [], defaultEraId: "" });
  latestRowsRef.current = { editionRows, defaultEraId };

  const teamIdStr = team?._id ? String(team._id) : "";
  useEffect(() => {
    if (!isOpen || !teamIdStr) {
      lastInitKeyRef.current = "";
      return;
    }
    if (lastInitKeyRef.current === teamIdStr) return;
    lastInitKeyRef.current = teamIdStr;

    const { editionRows: rows, defaultEraId: defEra } = latestRowsRef.current;
    setSelectedTournament("all");
    setSeasonQuery("");
    setYearFrom("");
    setYearTo("");
    setStatusFilter("all");
    setCheckedIds(new Set());
    setBulkEraId(defEra);
    setBulkRoleKey("participant");

    const initialDrafts = {};
    rows.forEach((row) => {
      initialDrafts[row.leagueId] = {
        eraId: row.origEraId || defEra,
        roleKey: row.origRoleKey,
      };
    });
    setDrafts(initialDrafts);
  }, [isOpen, teamIdStr]);

  const modifiedRows = useMemo(() => {
    return editionRows.filter((row) => {
      const d = drafts[row.leagueId];
      if (!d) return false;
      if (!d.roleKey && !row.origRoleKey) return false;
      if (d.roleKey !== row.origRoleKey) return true;
      if (d.roleKey && d.eraId !== row.origEraId) return true;
      return false;
    });
  }, [editionRows, drafts]);

  const modifiedSet = useMemo(
    () => new Set(modifiedRows.map((r) => r.leagueId)),
    [modifiedRows]
  );

  const visibleRows = useMemo(() => {
    const q = seasonQuery.trim().toLowerCase();
    const minY = /^\d{4}$/.test(yearFrom.trim()) ? Number(yearFrom.trim()) : null;
    const maxY = /^\d{4}$/.test(yearTo.trim()) ? Number(yearTo.trim()) : null;

    return editionRows.filter((row) => {
      if (selectedTournament !== "all" && row.tournamentId !== selectedTournament) return false;
      if (statusFilter === "assigned" && !row.origRoleKey) return false;
      if (statusFilter === "unassigned" && row.origRoleKey) return false;
      if (statusFilter === "modified" && !modifiedSet.has(row.leagueId)) return false;
      if (minY !== null && row.editionYear < minY) return false;
      if (maxY !== null && row.editionYear > maxY) return false;
      if (q) {
        const matchSeason = row.seasonLabel.toLowerCase().includes(q);
        const matchTour = String(row.tournament?.name || "").toLowerCase().includes(q);
        if (!matchSeason && !matchTour) return false;
      }
      return true;
    });
  }, [editionRows, selectedTournament, statusFilter, seasonQuery, yearFrom, yearTo, modifiedSet]);

  if (!isOpen || !team) return null;

  const eraOptions = teamEras.map((era) => ({
    value: String(era._id),
    label: `${era.name}${era.eraDisplay ? ` (${era.eraDisplay})` : ""}`,
    sub: era.isCurrent ? "Active" : "Past Era",
    logo: era.imageUrl,
  }));

  // Build bulk role options dynamically from the checked editions (or visible editions if none checked)
  const bulkRoleOptions = (() => {
    const checkedRows = editionRows.filter((r) => checkedIds.has(r.leagueId));
    const targetRows = checkedRows.length > 0 ? checkedRows : visibleRows;

    const optionMap = new Map();
    optionMap.set("participant", { value: "participant", label: "Participant" });

    targetRows.forEach((row) => {
      getRoleOptionsForEdition(row.edition).forEach((opt) => {
        if (opt.value === "" || opt.value === "participant") return;
        if (!optionMap.has(opt.value)) {
          optionMap.set(opt.value, opt);
        }
      });
    });

    optionMap.set("", { value: "", label: "Remove from Edition" });
    return Array.from(optionMap.values());
  })();

  const activeBulkRoleKey = bulkRoleOptions.some((o) => o.value === bulkRoleKey)
    ? bulkRoleKey
    : "participant";

  const toggleChecked = (leagueId) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(leagueId)) next.delete(leagueId);
      else next.add(leagueId);
      return next;
    });
  };

  const selectAllVisible = () => {
    setCheckedIds(new Set(visibleRows.map((r) => r.leagueId)));
  };

  const selectUnassignedVisible = () => {
    setCheckedIds(new Set(visibleRows.filter((r) => !r.origRoleKey).map((r) => r.leagueId)));
  };

  const clearChecked = () => setCheckedIds(new Set());

  const handleApplyBulkToChecked = () => {
    if (checkedIds.size === 0) {
      toast.error("Select at least one edition checkbox first");
      return;
    }

    const rowMap = new Map(editionRows.map((r) => [r.leagueId, r]));
    setDrafts((prev) => {
      const next = { ...prev };
      checkedIds.forEach((lid) => {
        const row = rowMap.get(lid);
        if (!row) return;
        const allowedKeys = new Set(getRoleOptionsForEdition(row.edition).map((o) => o.value));
        let appliedRole = activeBulkRoleKey;

        // Fall back gracefully if bulk role includes a branch name not present on that edition
        if (appliedRole && !allowedKeys.has(appliedRole)) {
          const [base] = appliedRole.split("::");
          appliedRole = allowedKeys.has(base) ? base : "participant";
        }

        next[lid] = {
          eraId: bulkEraId || prev[lid]?.eraId || defaultEraId,
          roleKey: appliedRole,
        };
      });
      return next;
    });

    toast.success(`Staged update for ${checkedIds.size} ${checkedIds.size === 1 ? "edition" : "editions"}`);
  };

  const handleRowChange = (leagueId, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [leagueId]: {
        eraId: prev[leagueId]?.eraId || defaultEraId,
        roleKey: prev[leagueId]?.roleKey ?? "",
        ...patch,
      },
    }));
  };

  const handleResetChanges = () => {
    const resetDrafts = {};
    editionRows.forEach((row) => {
      resetDrafts[row.leagueId] = {
        eraId: row.origEraId || defaultEraId,
        roleKey: row.origRoleKey,
      };
    });
    setDrafts(resetDrafts);
  };

  const handleSave = async () => {
    if (modifiedRows.length === 0) {
      onClose();
      return;
    }

    const payloadUpdates = modifiedRows.map((row) => {
      const d = drafts[row.leagueId];
      const { role, branch } = decodeRoleKey(d.roleKey);
      return {
        leagueId: row.leagueId,
        eraId: role === "remove" ? "" : d.eraId || defaultEraId,
        role,
        branch,
      };
    });

    setSubmitting(true);
    const toastId = toast.loading(
      `Saving ${payloadUpdates.length} ${payloadUpdates.length === 1 ? "edition" : "editions"}...`
    );

    try {
      const res = await apiConnector("PUT", leagueEndpoints.BULK_UPDATE_TEAM_IN_LEAGUES, {
        eraIds,
        updates: payloadUpdates,
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to update editions");
      }

      toast.success(
        `Updated ${res.data.updatedCount || payloadUpdates.length} ${
          payloadUpdates.length === 1 ? "edition" : "editions"
        }!`,
        { id: toastId }
      );
      await fetchEverything();
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || "Bulk update failed", {
        id: toastId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const allVisibleChecked =
    visibleRows.length > 0 && visibleRows.every((r) => checkedIds.has(r.leagueId));

  return (
    <div
      className="modal-overlay"
      onPointerDown={overlayHandlers.onPointerDown}
      onClick={overlayHandlers.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={`Bulk Update Editions for ${team.name}`}
    >
      <div
        className="modal-dialog !max-w-4xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <Logo url={team.imageUrl} label={team.name} size="sm" />
            <div className="min-w-0">
              <h3 className="!text-base sm:!text-lg truncate">Bulk Update Editions · {team.name}</h3>
              <span className="text-xs text-[var(--text-muted)] block truncate">
                {teamEras.length} {teamEras.length === 1 ? "era" : "eras"} · {editionRows.length}{" "}
                eligible {editionRows.length === 1 ? "edition" : "editions"}
              </span>
            </div>
          </div>

          {modifiedRows.length > 0 && (
            <button
              type="button"
              onClick={handleResetChanges}
              className="btn-studio btn-ghost !h-8 !px-2.5 !text-xs shrink-0"
              title="Revert all unstaged edits"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Reset ({modifiedRows.length})</span>
            </button>
          )}
        </div>

        {/* Filter & Bulk Action Toolbar */}
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border)] bg-[var(--surface2)] space-y-3 shrink-0">
          {/* Row 1: Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-4">
              <Picklist
                variant="compact"
                value={selectedTournament}
                onChange={setSelectedTournament}
                placeholder="All Competitions"
                options={[
                  { value: "all", label: `All Competitions (${eligibleTournaments.length})` },
                  ...eligibleTournaments.map((t) => ({
                    value: String(t._id),
                    label: t.name,
                    sub: t.type === "League" ? "Club" : "International",
                    logo: t.imageUrl,
                  })),
                ]}
                searchable
              />
            </div>

            <div className="sm:col-span-3 flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={yearFrom}
                onChange={(e) => setYearFrom(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="From YYYY"
                aria-label="From year"
                className="form-control !h-[38px] !px-2.5 !text-xs text-center tabular-nums"
              />
              <span className="text-xs text-[var(--text-muted)] shrink-0">–</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={yearTo}
                onChange={(e) => setYearTo(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="To YYYY"
                aria-label="To year"
                className="form-control !h-[38px] !px-2.5 !text-xs text-center tabular-nums"
              />
            </div>

            <div className="sm:col-span-3 relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
              />
              <input
                type="search"
                value={seasonQuery}
                onChange={(e) => setSeasonQuery(e.target.value)}
                placeholder="Search season…"
                className="form-control !h-[38px] !pl-8 !text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <Picklist
                variant="compact"
                value={statusFilter}
                onChange={setStatusFilter}
                disableSearch
                hideInitials
                options={[
                  { value: "all", label: `All (${editionRows.length})` },
                  {
                    value: "assigned",
                    label: `Assigned (${editionRows.filter((r) => r.origRoleKey).length})`,
                  },
                  {
                    value: "unassigned",
                    label: `Missing (${editionRows.filter((r) => !r.origRoleKey).length})`,
                  },
                  { value: "modified", label: `Modified (${modifiedRows.length})` },
                ]}
              />
            </div>
          </div>

          {/* Row 2: Bulk Apply Bar */}
          <div className="p-2.5 rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--border)] flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={allVisibleChecked ? clearChecked : selectAllVisible}
                className="btn-studio btn-ghost !h-8 !px-2.5 !text-xs"
              >
                {allVisibleChecked ? <CheckSquare size={13} /> : <Square size={13} />}
                <span>{allVisibleChecked ? "Unselect Shown" : `Select Shown (${visibleRows.length})`}</span>
              </button>
              <button
                type="button"
                onClick={selectUnassignedVisible}
                className="btn-studio btn-ghost !h-8 !px-2.5 !text-xs"
              >
                <span>Select Missing</span>
              </button>
              {checkedIds.size > 0 && (
                <button
                  type="button"
                  onClick={clearChecked}
                  className="text-xs text-[var(--text-muted)] hover:text-white px-1.5 cursor-pointer"
                >
                  Clear ({checkedIds.size})
                </button>
              )}
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-5">
                <Picklist
                  variant="compact"
                  value={bulkEraId}
                  onChange={setBulkEraId}
                  placeholder="Select Era"
                  options={eraOptions}
                  searchable={eraOptions.length > 6}
                />
              </div>

              <div className="sm:col-span-4">
                <Picklist
                  variant="compact"
                  value={activeBulkRoleKey}
                  onChange={setBulkRoleKey}
                  disableSearch
                  hideInitials
                  options={bulkRoleOptions}
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={handleApplyBulkToChecked}
                  disabled={checkedIds.size === 0}
                  className="btn-studio btn-primary w-full !h-[38px] !text-xs"
                >
                  <Sparkles size={13} />
                  <span>Apply ({checkedIds.size})</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Editions List */}
        <div className="modal-body !py-3 !gap-2 overflow-y-auto flex-1 min-h-0">
          {visibleRows.length > 0 ? (
            visibleRows.map((row) => {
              const draft = drafts[row.leagueId] || {
                eraId: row.origEraId || defaultEraId,
                roleKey: row.origRoleKey,
              };
              const isChecked = checkedIds.has(row.leagueId);
              const isModified = modifiedSet.has(row.leagueId);
              const roleOptions = getRoleOptionsForEdition(row.edition);
              const isAssigned = Boolean(draft.roleKey);

              return (
                <div
                  key={row.leagueId}
                  className={`p-2.5 sm:px-3 rounded-[var(--radius)] border transition-colors flex flex-col md:flex-row md:items-center gap-2.5 ${
                    isModified
                      ? "bg-[#7c3aed]/[0.08] border-[#7c3aed]/50"
                      : isChecked
                      ? "bg-[var(--surface2)] border-[var(--border-hover)]"
                      : "bg-[var(--surface2)]/60 border-[var(--border)]"
                  }`}
                >
                  {/* Left: Checkbox + Edition Identity */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleChecked(row.leagueId)}
                      className={`p-1 rounded-[6px] transition-colors cursor-pointer shrink-0 ${
                        isChecked
                          ? "text-[#c4b5fd]"
                          : "text-[var(--text-muted)] hover:text-white"
                      }`}
                      aria-label={`Select ${row.seasonLabel} ${row.tournament?.name || ""}`}
                    >
                      {isChecked ? <CheckSquare size={17} /> : <Square size={17} />}
                    </button>

                    <Logo
                      url={row.edition.leagueImageUrl || row.tournament?.imageUrl}
                      label={row.tournament?.name || row.seasonLabel}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-white tabular-nums">
                          {row.seasonLabel}
                        </span>
                        <span className="text-xs font-medium text-[var(--text)] truncate">
                          {row.tournament?.name}
                        </span>
                        {row.edition.editionFormat === "split_leagues" && (
                          <span className="studio-pill !text-[10px] !py-0">
                            {(row.edition.branches || []).slice(0, 2).join(" / ") || "Split"}
                          </span>
                        )}
                        {row.edition.editionFormat === "conference_final" && (
                          <span className="studio-pill !text-[10px] !py-0">
                            {(row.edition.branches || []).slice(0, 2).join(" / ") || "Conferences"}
                          </span>
                        )}
                        {row.edition.shared && (
                          <span className="studio-pill gold !text-[10px] !py-0">Shared</span>
                        )}
                        {isModified && (
                          <span className="studio-pill purple !text-[10px] !py-0">Modified</span>
                        )}
                      </div>

                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {row.currentWinnerNames
                          ? `Current Winner: ${row.currentWinnerNames}`
                          : "No winner set"}
                      </div>
                    </div>
                  </div>

                  {/* Right: Inline Era + Role Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:w-[410px] shrink-0 pl-7 md:pl-0">
                    <Picklist
                      variant="compact"
                      value={draft.eraId}
                      disabled={!isAssigned}
                      onChange={(val) => handleRowChange(row.leagueId, { eraId: val })}
                      placeholder="Select Era"
                      options={eraOptions}
                      searchable={eraOptions.length > 6}
                    />

                    <Picklist
                      variant="compact"
                      value={draft.roleKey}
                      onChange={(val) => handleRowChange(row.leagueId, { roleKey: val })}
                      disableSearch
                      hideInitials
                      className={roleBadgeClass(draft.roleKey)}
                      options={roleOptions}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center">
              <Layers size={28} className="mx-auto mb-2 text-[var(--text-muted)] opacity-70" />
              <p className="text-sm font-semibold text-[var(--text)] m-0">
                No editions match these filters
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1 m-0">
                Create editions for this sport first, or clear your search/competition filter.
              </p>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="modal-footer !justify-between flex-wrap gap-2">
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            {modifiedRows.length > 0 ? (
              <span>
                <b className="text-white">{modifiedRows.length}</b>{" "}
                {modifiedRows.length === 1 ? "edition" : "editions"} staged for update
              </span>
            ) : (
              <span>Check multiple rows to batch apply, or edit individual rows directly.</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              className="btn-studio btn-ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-studio btn-primary"
              onClick={handleSave}
              disabled={submitting || modifiedRows.length === 0}
            >
              {submitting
                ? "Saving..."
                : modifiedRows.length > 0
                ? `Save Changes (${modifiedRows.length})`
                : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
