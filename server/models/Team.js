const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    teamIdentifier: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      required: false,
      default: "",
    },
    isCurrent: {
      type: Boolean,
      default: true,
    },
    sport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "sport",
      required: true,
    },
    type: {
      type: String,
      enum: ["National", "League"],
      required: true,
    },
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "tournament",
      required: false,
    },
    tournaments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "tournament",
      },
    ],
    groupIdentifier: {
      type: String,
      required: false,
      trim: true,
      index: true,
    },
    groupName: {
      type: String,
      required: false,
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("team", teamSchema);