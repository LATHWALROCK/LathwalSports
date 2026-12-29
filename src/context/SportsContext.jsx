import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { toast } from "react-hot-toast";
import { apiConnector } from "../services/apiConnector";
import {
  sportEndpoints,
  tournamentEndpoints,
  teamEndpoints,
  leagueEndpoints,
} from "../services/apis";

const SportsContext = createContext(null);

export const useSports = () => {
  const context = useContext(SportsContext);
  if (!context) {
    throw new Error("useSports must be used within a SportsProvider");
  }
  return context;
};

export function SportsProvider({ children }) {
  // Database Entities
  const [sports, setSports] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [leagues, setLeagues] = useState([]);
  const [loading, setLoading] = useState(true);

  // Admin View State
  const [isAdmin, setIsAdmin] = useState(() => {
    return localStorage.getItem("lathwal_admin_mode") === "true";
  });

  const toggleAdmin = () => {
    setIsAdmin((prev) => {
      const next = !prev;
      localStorage.setItem("lathwal_admin_mode", String(next));
      return next;
    });
  };

  // Modals State
  const [editionModal, setEditionModal] = useState({
    isOpen: false,
    editingEdition: null,
    defaultSportId: "",
    defaultTournamentId: "",
  });

  const [sportModal, setSportModal] = useState({
    isOpen: false,
    onSuccessCallback: null,
  });

  const [tournamentModal, setTournamentModal] = useState({
    isOpen: false,
    editingTournament: null,
    sportId: "",
    onSuccessCallback: null,
  });

  const [teamModal, setTeamModal] = useState({
    isOpen: false,
    editingTeam: null,
    role: "winner", // "winner" | "runnerUp" | "general" | "edit"
    sportId: "",
    tournamentId: "",
    onSuccessCallback: null,
  });

  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    edition: null,
  });

  const [deleteTournamentModal, setDeleteTournamentModal] = useState({
    isOpen: false,
    tournament: null,
    onSuccessCallback: null,
  });

  const [deleteTeamModal, setDeleteTeamModal] = useState({
    isOpen: false,
    team: null,
    mode: "team", // "team" | "era"
    eraLabel: "",
    onSuccessCallback: null,
  });

  // Fetch all database records
  const fetchEverything = useCallback(async () => {
    setLoading(true);
    try {
      const [sportRes, tourRes, teamRes, leagueRes] = await Promise.all([
        apiConnector("GET", sportEndpoints.GET_SPORT).catch(() => ({ data: { data: [] } })),
        apiConnector("GET", tournamentEndpoints.GET_TOURNAMENT).catch(() => ({ data: { data: [] } })),
        apiConnector("GET", teamEndpoints.GET_TEAM).catch(() => ({ data: { data: [] } })),
        apiConnector("GET", leagueEndpoints.GET_LEAGUE).catch(() => ({ data: { data: [] } })),
      ]);

      setSports(sportRes.data?.data || []);
      setTournaments(tourRes.data?.data || []);
      setTeams(teamRes.data?.data || []);
      setLeagues(leagueRes.data?.data || []);
    } catch (err) {
      console.error("Error fetching data:", err);
      toast.error("Failed to load records from server");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEverything();
  }, [fetchEverything]);

  // Modal Triggers
  const openAddEditionModal = ({ sportId = "", tournamentId = "" } = {}) => {
    setEditionModal({
      isOpen: true,
      editingEdition: null,
      defaultSportId: sportId,
      defaultTournamentId: tournamentId,
    });
  };

  const openEditEditionModal = (edition) => {
    setEditionModal({
      isOpen: true,
      editingEdition: edition,
      defaultSportId: edition.sport?._id || edition.sport || "",
      defaultTournamentId: edition.tournament?._id || edition.tournament || "",
    });
  };

  const closeEditionModal = () => {
    setEditionModal({
      isOpen: false,
      editingEdition: null,
      defaultSportId: "",
      defaultTournamentId: "",
    });
  };

  const openCreateSportModal = (callback) => {
    setSportModal({
      isOpen: true,
      onSuccessCallback: callback || null,
    });
  };

  const closeCreateSportModal = () => {
    setSportModal({
      isOpen: false,
      onSuccessCallback: null,
    });
  };

  const openCreateTournamentModal = ({ sportId = "", callback } = {}) => {
    setTournamentModal({
      isOpen: true,
      editingTournament: null,
      sportId: sportId || "",
      onSuccessCallback: callback || null,
    });
  };

  const openEditTournamentModal = (tournament, callback) => {
    setTournamentModal({
      isOpen: true,
      editingTournament: tournament,
      sportId: tournament?.sport?._id || tournament?.sport || "",
      onSuccessCallback: callback || null,
    });
  };

  const closeCreateTournamentModal = () => {
    setTournamentModal({
      isOpen: false,
      editingTournament: null,
      sportId: "",
      onSuccessCallback: null,
    });
  };

  const openCreateTeamModal = ({
    role = "winner",
    sportId = "",
    tournamentId = "",
    teamIdentifier = "",
    name = "",
    type = "",
    groupIdentifier = "",
    groupName = "",
    isCurrent,
    callback,
  } = {}) => {
    setTeamModal({
      isOpen: true,
      editingTeam: null,
      role,
      sportId: sportId || "",
      tournamentId: tournamentId || "",
      teamIdentifier: teamIdentifier || "",
      name: name || "",
      type: type || "",
      groupIdentifier: groupIdentifier || "",
      groupName: groupName || "",
      isCurrent: isCurrent !== undefined ? isCurrent : true,
      onSuccessCallback: callback || null,
    });
  };

  const openEditTeamModal = (team, callback) => {
    setTeamModal({
      isOpen: true,
      editingTeam: team,
      role: "edit",
      sportId: team?.sport?._id || team?.sport || "",
      tournamentId: team?.tournament?._id || team?.tournament || "",
      onSuccessCallback: callback || null,
    });
  };

  const closeCreateTeamModal = () => {
    setTeamModal({
      isOpen: false,
      editingTeam: null,
      role: "winner",
      sportId: "",
      tournamentId: "",
      onSuccessCallback: null,
    });
  };

  const openDeleteConfirmModal = (edition) => {
    setDeleteModal({
      isOpen: true,
      edition,
    });
  };

  const closeDeleteConfirmModal = () => {
    setDeleteModal({
      isOpen: false,
      edition: null,
    });
  };

  const openDeleteTournamentModal = (tournament, callback) => {
    setDeleteTournamentModal({
      isOpen: true,
      tournament,
      onSuccessCallback: callback || null,
    });
  };

  const closeDeleteTournamentModal = () => {
    setDeleteTournamentModal({
      isOpen: false,
      tournament: null,
      onSuccessCallback: null,
    });
  };

  const openDeleteTeamModal = (
    team,
    { mode = "team", eraLabel = "", onSuccessCallback = null, callback = null } = {}
  ) => {
    setDeleteTeamModal({
      isOpen: true,
      team,
      mode,
      eraLabel,
      onSuccessCallback: onSuccessCallback || callback || null,
    });
  };

  const closeDeleteTeamModal = () => {
    setDeleteTeamModal({
      isOpen: false,
      team: null,
      mode: "team",
      eraLabel: "",
      onSuccessCallback: null,
    });
  };

  return (
    <SportsContext.Provider
      value={{
        sports,
        tournaments,
        teams,
        leagues,
        loading,
        isAdmin,
        toggleAdmin,
        fetchEverything,
        // Modal State & Controls
        editionModal,
        openAddEditionModal,
        openEditEditionModal,
        closeEditionModal,
        sportModal,
        openCreateSportModal,
        closeCreateSportModal,
        tournamentModal,
        openCreateTournamentModal,
        openEditTournamentModal,
        closeCreateTournamentModal,
        teamModal,
        openCreateTeamModal,
        openEditTeamModal,
        closeCreateTeamModal,
        deleteModal,
        openDeleteConfirmModal,
        closeDeleteConfirmModal,
        deleteTournamentModal,
        openDeleteTournamentModal,
        closeDeleteTournamentModal,
        deleteTeamModal,
        openDeleteTeamModal,
        closeDeleteTeamModal,
      }}
    >
      {children}
    </SportsContext.Provider>
  );
}
