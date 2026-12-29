const League = require("../models/League");
const Team = require("../models/Team");
const cloudinary = require("cloudinary").v2;

const ALLOWED_EDITION_FORMATS = new Set(["standard", "split_leagues", "conference_final"]);

const normalizeEditionFormat = (raw) => {
  const val = String(raw || "standard").trim();
  return ALLOWED_EDITION_FORMATS.has(val) ? val : "standard";
};

const parseBranches = (raw) => {
  if (!raw) return [];
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      arr = raw.split(",");
    }
  }
  if (!Array.isArray(arr)) return [];
  return arr.map((b) => String(b || "").trim()).filter(Boolean);
};

const parseTeamsFromBody = (body) => {
  const teams = [];
  const teamKeys = Object.keys(body).filter((key) => key.startsWith("teams["));
  if (teamKeys.length === 0) return { teams };

  const indexes = [...new Set(teamKeys.map((k) => k.match(/teams\[(\d+)\]/)?.[1]).filter(Boolean))];
  for (const idx of indexes) {
    const teamId = body[`teams[${idx}][team]`];
    const position = body[`teams[${idx}][position]`];
    const branch = body[`teams[${idx}][branch]`];
    const branchPosition = body[`teams[${idx}][branchPosition]`];

    if (!teamId) {
      return { error: `Missing team reference at index ${idx}` };
    }

    const teamObj = { team: teamId };
    if (position !== undefined && position !== null && position !== "") {
      teamObj.position = Number(position);
    }
    if (branch !== undefined && branch !== null && String(branch).trim() !== "") {
      teamObj.branch = String(branch).trim();
    }
    if (branchPosition !== undefined && branchPosition !== null && branchPosition !== "") {
      teamObj.branchPosition = Number(branchPosition);
    }
    teams.push(teamObj);
  }
  return { teams };
};

// Normalize teams per editionFormat:
// - standard: strip any stray branch/branchPosition metadata
// - conference_final & split_leagues: conference/branch runner-ups (branchPosition > 1) become plain participants
const sanitizeTeamsForFormat = (teams, editionFormat) => {
  if (!Array.isArray(teams)) return [];

  return teams.map((entry) => {
    const base = { team: entry.team };

    if (editionFormat === "standard") {
      if (entry.position === 1 || entry.position === 2) {
        base.position = entry.position;
      }
      return base;
    }

    if (editionFormat === "split_leagues") {
      if (entry.branch && entry.branchPosition === 1) {
        base.position = 1;
        base.branch = entry.branch;
        base.branchPosition = 1;
      }
      return base;
    }

    // conference_final: only branchPosition === 1 (conference winners) keep branch metadata;
    // any branch runner-up becomes a plain participant; overall final winner/runner-up must be a conference winner.
    if (entry.branch && entry.branchPosition === 1) {
      base.branch = entry.branch;
      base.branchPosition = 1;
      if (entry.position === 1 || entry.position === 2) {
        base.position = entry.position;
      }
      return base;
    }

    return base;
  });
};

exports.createLeague = async (req, res) => {
  try {
    let { name, year, season, sport, tournament, shared, editionFormat, branches } = req.body;

    if (!season && year) {
      season = String(year);
    }
    if (!year && season) {
      const m = String(season).match(/(\d{4})(?:\s*[–-]\s*(\d{2,4}))?/);
      if (m) {
        year = m[2] ? (m[2].length === 4 ? Number(m[2]) : Number(m[1].slice(0, 2) + m[2])) : Number(m[1]);
      } else {
        year = parseInt(season, 10);
      }
    }

    if (!name || !year || !sport || !tournament) {
      return res.status(400).json({
        success: false,
        message: "Name, season/year, sport and tournament are required",
      });
    }

    // check league logo
    let leagueImageUrl = req.body.leagueImageUrl || req.body.imageUrl || "";
    const leagueFile = req.files?.image;
    if (leagueFile) {
      const leagueUpload = await cloudinary.uploader.upload(
        leagueFile.tempFilePath,
        { folder: "leagues" }
      );
      leagueImageUrl = leagueUpload.secure_url;
    }

    // If no logo uploaded, fallback to tournament logo
    if (!leagueImageUrl) {
      const TournamentModel = require("../models/Tournament");
      const tourDoc = await TournamentModel.findById(tournament);
      if (tourDoc && tourDoc.imageUrl) {
        leagueImageUrl = tourDoc.imageUrl;
      } else {
        leagueImageUrl = "https://placehold.co/200x200/121826/ffffff?text=Trophy";
      }
    }

    // handle teams from req.body (optional - can be empty)
    const { teams, error: teamsErr } = parseTeamsFromBody(req.body);
    if (teamsErr) {
      return res.status(400).json({
        success: false,
        message: teamsErr,
      });
    }

    const cleanFormat = normalizeEditionFormat(editionFormat);
    const cleanBranches = cleanFormat === "standard" ? [] : parseBranches(branches);
    const cleanTeams = sanitizeTeamsForFormat(teams, cleanFormat);

    // save league
    const league = await League.create({
      name,
      year: Number(year),
      season: season || String(year),
      sport,
      tournament,
      leagueImageUrl,
      teams: cleanTeams,
      shared: shared === "true" || shared === true,
      editionFormat: cleanFormat,
      branches: cleanBranches,
    });

    return res.status(201).json({
      success: true,
      message: "League created successfully",
      data: league,
    });
  } catch (error) {
    console.error("CREATE LEAGUE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "League cannot be created. Please try again.",
    });
  }
};

exports.getLeague = async (req, res) => {
  try {
    const { sport, tournament } = req.query;
    const filter = {};
    if (sport) filter.sport = sport;
    if (tournament) filter.tournament = tournament;

    const leagues = await League.find(filter)
      .populate("teams.team")
      .populate("sport")
      .populate("tournament")
      .sort({ year: -1 });

    res.status(200).json({
      success: true,
      data: leagues,
      message: "All leagues data fetched in order of year",
    });
  } catch (err) {
    console.error("GET LEAGUE ERROR:", err);
    res.status(500).json({
      success: false,
      error: err.message,
      message: "Server error",
    });
  }
};

exports.deleteLeague = async (req, res) => {
  try {
    const { name, _id } = req.body;
    if (!_id && !name) {
      return res.status(400).json({
        success: false,
        message: "League ID or name is required",
      });
    }

    const query = _id ? { _id } : { name };
    const deletedLeague = await League.findOneAndDelete(query);

    if (!deletedLeague) {
      return res.status(404).json({
        success: false,
        message: "League not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `League '${name}' deleted successfully`,
    });
  } catch (error) {
    console.error("DELETE LEAGUE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting League",
    });
  }
};

exports.updateLeague = async (req, res) => {
  try {
    let { _id, name, year, season, sport, tournament, shared, editionFormat, branches } = req.body;

    if (!season && year) {
      season = String(year);
    }
    if (!year && season) {
      const m = String(season).match(/(\d{4})(?:\s*[–-]\s*(\d{2,4}))?/);
      if (m) {
        year = m[2] ? (m[2].length === 4 ? Number(m[2]) : Number(m[1].slice(0, 2) + m[2])) : Number(m[1]);
      } else {
        year = parseInt(season, 10);
      }
    }

    if (!_id || !name || !year || !sport || !tournament) {
      return res.status(400).json({
        success: false,
        message: "League ID, name, season/year, sport and tournament are required for update",
      });
    }

    // Handle teams from req.body (optional - can be empty)
    const { teams, error: teamsErr } = parseTeamsFromBody(req.body);
    if (teamsErr) {
      return res.status(400).json({
        success: false,
        message: teamsErr,
      });
    }

    const cleanFormat = normalizeEditionFormat(editionFormat);
    const cleanBranches = cleanFormat === "standard" ? [] : parseBranches(branches);
    const cleanTeams = sanitizeTeamsForFormat(teams, cleanFormat);

    // Prepare update data
    const updateData = {
      name,
      year: Number(year),
      season: season || String(year),
      sport,
      tournament,
      teams: cleanTeams,
      shared: shared === "true" || shared === true,
      editionFormat: cleanFormat,
      branches: cleanBranches,
    };

    // Handle image upload if provided
    const leagueFile = req.files?.image;
    if (leagueFile) {
      const leagueUpload = await cloudinary.uploader.upload(
        leagueFile.tempFilePath,
        { folder: "leagues" }
      );
      updateData.leagueImageUrl = leagueUpload.secure_url;
    } else if (req.body.leagueImageUrl) {
      updateData.leagueImageUrl = req.body.leagueImageUrl;
    }

    const updatedLeague = await League.findByIdAndUpdate(
      _id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!updatedLeague) {
      return res.status(404).json({
        success: false,
        message: "League not found",
      });
    }

    return res.status(200).json({
      success: true,
      league: updatedLeague,
      message: "League updated successfully",
    });
  } catch (error) {
    console.error("UPDATE LEAGUE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "League cannot be updated. Please try again.",
    });
  }
};

exports.getLeagueByTeam = async (req, res) => {
  try {
    const { teamId } = req.query;
    if (!teamId) {
      return res.status(400).json({
        success: false,
        message: "Team ID is required",
      });
    }

    // Find all leagues where the team participated
    const leagues = await League.find({
      "teams.team": teamId
    })
      .populate("teams.team")
      .populate("sport")
      .populate("tournament")
      .sort({ year: 1 });

    res.status(200).json({
      success: true,
      data: leagues,
      message: "Leagues fetched successfully",
    });
  } catch (err) {
    console.error("GET LEAGUE BY TEAM ERROR:", err);
    res.status(500).json({
      success: false,
      error: err.message,
      message: "Server error",
    });
  }
};

exports.bulkUpdateTeamInLeagues = async (req, res) => {
  try {
    const { eraIds, updates } = req.body;

    if (!Array.isArray(eraIds) || eraIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Team era IDs are required",
      });
    }

    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one edition update is required",
      });
    }

    const eraSet = new Set(eraIds.map((id) => String(id)));
    const leagueIds = [...new Set(updates.map((u) => u.leagueId).filter(Boolean))];
    const leagueDocs = await League.find({ _id: { $in: leagueIds } }).lean();
    const leagueMap = new Map(leagueDocs.map((l) => [String(l._id), l]));

    const leagueBulkOps = [];
    const teamTournamentLinks = new Map();

    for (const upd of updates) {
      const league = leagueMap.get(String(upd.leagueId));
      if (!league) continue;

      const role = String(upd.role || "").trim();
      const eraId = upd.eraId ? String(upd.eraId) : "";
      const cleanBranch = upd.branch ? String(upd.branch).trim() : "";

      if (role !== "remove" && (!eraId || !eraSet.has(eraId))) {
        continue;
      }

      // Remove any existing slot held by any era of this team before applying the new assignment
      const nextTeams = (league.teams || [])
        .filter((entry) => !eraSet.has(String(entry.team)))
        .map((entry) => {
          const item = { team: entry.team };
          if (entry.position !== undefined && entry.position !== null) item.position = entry.position;
          if (entry.branch) item.branch = entry.branch;
          if (entry.branchPosition !== undefined && entry.branchPosition !== null) {
            item.branchPosition = entry.branchPosition;
          }
          return item;
        });

      const demoteOverallPosition = (pos) => {
        nextTeams.forEach((entry) => {
          if (entry.position === pos) delete entry.position;
        });
      };

      const demoteBranchWinner = (branchName, alsoClearOverall) => {
        nextTeams.forEach((entry) => {
          if (entry.branch === branchName && entry.branchPosition === 1) {
            delete entry.branch;
            delete entry.branchPosition;
            if (alsoClearOverall) delete entry.position;
          }
        });
      };

      const isConfFinal = league.editionFormat === "conference_final";
      const isSplit = league.editionFormat === "split_leagues";

      if (role === "participant") {
        nextTeams.push({ team: eraId });
      } else if (role === "winner") {
        demoteOverallPosition(1);
        if (isConfFinal && cleanBranch) {
          demoteOverallPosition(2);
          demoteBranchWinner(cleanBranch, true);
          nextTeams.forEach((entry) => {
            if (entry.branch && entry.branch !== cleanBranch && entry.branchPosition === 1) {
              entry.position = 2;
            }
          });
        } else if (cleanBranch) {
          demoteBranchWinner(cleanBranch, false);
        }
        const entry = { team: eraId, position: 1 };
        if (cleanBranch) {
          entry.branch = cleanBranch;
          entry.branchPosition = 1;
        }
        nextTeams.push(entry);
      } else if (role === "runnerUp") {
        if (isConfFinal || isSplit) {
          continue;
        }
        demoteOverallPosition(2);
        nextTeams.push({ team: eraId, position: 2 });
      } else if (role === "branchWinner") {
        const targetBranch = cleanBranch || league.branches?.[0] || "";
        if (!targetBranch) continue;
        demoteBranchWinner(targetBranch, isSplit || isConfFinal);
        const entry = { team: eraId, branch: targetBranch, branchPosition: 1 };
        if (isSplit) {
          entry.position = 1;
        } else if (isConfFinal) {
          const hasOtherOverallWinner = nextTeams.some(
            (item) => item.position === 1 && item.branch !== targetBranch
          );
          if (hasOtherOverallWinner) {
            demoteOverallPosition(2);
            entry.position = 2;
          }
        }
        nextTeams.push(entry);
      } else if (role !== "remove") {
        continue;
      }

      // If a conference_final edition no longer has an overall winner, clear any dangling runner-up position
      if (isConfFinal && !nextTeams.some((entry) => entry.position === 1)) {
        demoteOverallPosition(2);
      }

      if (role !== "remove" && league.tournament) {
        if (!teamTournamentLinks.has(eraId)) {
          teamTournamentLinks.set(eraId, new Set());
        }
        teamTournamentLinks.get(eraId).add(String(league.tournament));
      }

      leagueBulkOps.push({
        updateOne: {
          filter: { _id: league._id },
          update: { $set: { teams: nextTeams } },
        },
      });
    }

    if (leagueBulkOps.length > 0) {
      await League.bulkWrite(leagueBulkOps);
    }

    if (teamTournamentLinks.size > 0) {
      const teamBulkOps = Array.from(teamTournamentLinks.entries()).map(([tid, tourSet]) => ({
        updateOne: {
          filter: { _id: tid },
          update: { $addToSet: { tournaments: { $each: Array.from(tourSet) } } },
        },
      }));
      await Team.bulkWrite(teamBulkOps);
    }

    return res.status(200).json({
      success: true,
      updatedCount: leagueBulkOps.length,
      message: `Updated ${leagueBulkOps.length} ${leagueBulkOps.length === 1 ? "edition" : "editions"} successfully`,
    });
  } catch (err) {
    console.error("BULK UPDATE TEAM IN LEAGUES ERROR:", err);
    return res.status(500).json({
      success: false,
      error: err.message,
      message: "Failed to bulk update editions",
    });
  }
};