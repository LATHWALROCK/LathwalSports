  const mongoose = require("mongoose");

const tournamentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "sport",
      required: true,
    },
    type: {
      type: String,
      enum: ["International", "League"],
      required: true,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    hasBranches: {
      type: Boolean,
      default: false,
    },
    branchPresets: [
      {
        label: { type: String, trim: true },
        branches: [{ type: String, trim: true }],
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("tournament", tournamentSchema);
