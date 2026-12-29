const mongoose = require("mongoose")

const teamSchema = new mongoose.Schema({
    position: {
        type: Number,
        required: false,
    },
    branch: {
        type: String,
        required: false,
        trim: true,
    },
    branchPosition: {
        type: Number,
        required: false,
    },
    team: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "team",
        required: true,
    },
});

const leagueSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        year: {
            type: Number,
            required: true,
        },
        sport: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "sport",
            required: true,
        },
        tournament: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "tournament",
            required: true,
        },
        leagueImageUrl: {
            type: String,
            required: true,
            trim: true,
        },
        season: {
            type: String,
            trim: true,
        },
        shared: {
            type: Boolean,
            default: false,
        },
        editionFormat: {
            type: String,
            enum: ["standard", "split_leagues", "conference_final"],
            default: "standard",
        },
        branches: [
            {
                type: String,
                trim: true,
            },
        ],
        teams: [teamSchema],
    },
    { timestamps: true }
);

module.exports = mongoose.model("League", leagueSchema);