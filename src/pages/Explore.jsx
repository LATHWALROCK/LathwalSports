import React, { useState, useMemo } from "react";
import { useSports } from "../context/SportsContext";
import Logo from "../components/Logo";
import Picklist from "../components/Picklist";
import Skeleton from "../components/Skeleton";
import EditionQuickModal from "../components/EditionQuickModal";
import { extractEditionYear, hashTitle, posterTitleScale } from "../utils/helpers";
import { Compass, Trophy, X } from "lucide-react";

export default function Explore() {
  const { sports, tournaments, leagues, loading } = useSports();

  const [selectedSport, setSelectedSport] = useState("all");
  const [selectedKind, setSelectedKind] = useState("all");
  const [selectedTournament, setSelectedTournament] = useState("all");
  const [selectedYear, setSelectedYear] = useState("all");
  const [limit, setLimit] = useState(48);
  const [inspectedEdition, setInspectedEdition] = useState(null);

  const filteredTournaments = useMemo(
    () =>
      tournaments
        .filter((t) => selectedSport === "all" || (t.sport?._id || t.sport) === selectedSport)
        .sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [tournaments, selectedSport]
  );

  const availableYears = useMemo(() => {
    const yearSet = new Set();
    leagues.forEach((l) => {
      const tour = l.tournament;
      if (!tour) return;

      const tourSportId = tour.sport?._id || tour.sport;
      if (selectedSport !== "all" && tourSportId !== selectedSport) return;

      const isLeague = tour.type === "League";
      if (selectedKind === "tournament" && isLeague) return;
      if (selectedKind === "league" && !isLeague) return;

      if (selectedTournament !== "all" && tour._id !== selectedTournament) return;

      const y = extractEditionYear(l);
      if (y > 0) yearSet.add(y);
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [leagues, selectedSport, selectedKind, selectedTournament]);

  const filteredEditions = useMemo(() => {
    return leagues
      .filter((l) => {
        const tour = l.tournament;
        if (!tour) return false;

        const tourSportId = tour.sport?._id || tour.sport;
        if (selectedSport !== "all" && tourSportId !== selectedSport) return false;

        const isLeague = tour.type === "League";
        if (selectedKind === "tournament" && isLeague) return false;
        if (selectedKind === "league" && !isLeague) return false;

        if (selectedTournament !== "all" && tour._id !== selectedTournament) return false;

        if (selectedYear !== "all" && extractEditionYear(l) !== Number(selectedYear)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const diff = extractEditionYear(b) - extractEditionYear(a);
        if (diff !== 0) return diff;
        return String(a.tournament?.name || a.name || "").localeCompare(
          String(b.tournament?.name || b.name || "")
        );
      });
  }, [leagues, selectedSport, selectedKind, selectedTournament, selectedYear]);

  if (loading && leagues.length === 0) {
    return <Skeleton count={12} />;
  }

  const isFiltered =
    selectedSport !== "all" ||
    selectedKind !== "all" ||
    selectedTournament !== "all" ||
    selectedYear !== "all";

  const resetFilters = () => {
    setSelectedSport("all");
    setSelectedKind("all");
    setSelectedTournament("all");
    setSelectedYear("all");
    setLimit(48);
  };

  const displayedEditions = filteredEditions.slice(0, limit);

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <section
        className="space-y-4"
        style={{ "--theme-color": "#0891b2", "--theme-border": "rgba(8, 145, 178, 0.25)" }}
      >
        <div className="section-header-bar">
          <div className="section-header-left">
            <div className="section-icon-tile">
              <Compass size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="section-title">Explore Editions</h1>
              <span className="section-count tabular-nums">
                {filteredEditions.length}{" "}
                {filteredEditions.length === 1 ? "Edition" : "Editions"}
                {isFiltered ? " matching filters" : " recorded"}
              </span>
            </div>
          </div>

          {isFiltered && (
            <button
              type="button"
              className="btn-studio btn-ghost !h-8 !px-3 !text-xs"
              onClick={resetFilters}
            >
              <X size={13} />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="section-rule" />

        <div className="p-3 sm:p-4 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">

            <div className="form-group">
              <label htmlFor="explore-sport">Sport</label>
              <Picklist
                id="explore-sport"
                value={selectedSport}
                onChange={(val) => {
                  setSelectedSport(val);
                  setSelectedTournament("all");
                  setLimit(48);
                }}
                options={[
                  { value: "all", label: "All Sports" },
                  ...sports.map((s) => ({
                    value: s._id,
                    label: s.name,
                    logo: s.imageUrl,
                  })),
                ]}
              />
            </div>

            <div className="form-group">
              <label htmlFor="explore-kind">Format</label>
              <Picklist
                id="explore-kind"
                value={selectedKind}
                onChange={(val) => {
                  setSelectedKind(val);
                  setLimit(48);
                }}
                options={[
                  { value: "all", label: "All Formats" },
                  { value: "tournament", label: "International" },
                  { value: "league", label: "Club / Franchise League" },
                ]}
              />
            </div>

            <div className="form-group">
              <label htmlFor="explore-comp">Competition</label>
              <Picklist
                id="explore-comp"
                value={selectedTournament}
                onChange={(val) => {
                  setSelectedTournament(val);
                  setLimit(48);
                }}
                options={[
                  { value: "all", label: "All Competitions" },
                  ...filteredTournaments.map((t) => ({
                    value: t._id,
                    label: t.name,
                    sub: t.type === "League" ? "Club" : "International",
                    logo: t.imageUrl,
                  })),
                ]}
                searchable
              />
            </div>

            <div className="form-group">
              <label htmlFor="explore-year">Season / Year</label>
              <Picklist
                id="explore-year"
                value={selectedYear}
                onChange={(val) => {
                  setSelectedYear(val);
                  setLimit(48);
                }}
                columns={4}
                disableSearch
                hideInitials
                options={[
                  { value: "all", label: "All Years", fullWidth: true },
                  ...availableYears.map((y) => ({
                    value: String(y),
                    label: String(y),
                  })),
                ]}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Pure 1:1 Logo Tiles with Bottom-Left Winner Crest */}
      {displayedEditions.length > 0 ? (
        <div className="cards-grid">
          {displayedEditions.map((edition) => {
            const tour = edition.tournament;
            const winSlots = (edition.teams || []).filter(
              (t) =>
                (t.position === 1 || (edition.shared && t.position === 2)) &&
                t.team &&
                typeof t.team === "object"
            );
            const logoUrl = edition.leagueImageUrl || tour?.imageUrl;
            const posterIdx = hashTitle(tour?.name || edition.name);
            const seasonLabel = edition.season || edition.year;
            const winnerSummary = winSlots
              .map((s) => (s.branch && edition.editionFormat === "split_leagues" ? `${s.branch}: ${s.team.name}` : s.team.name))
              .join(" · ");
            const titleText = `${seasonLabel} ${tour?.name || edition.name}${
              winnerSummary ? ` · ${winnerSummary}` : ""
            }`;

            return (
              <button
                key={edition._id}
                type="button"
                className="game-card"
                onClick={() => setInspectedEdition(edition)}
                title={titleText}
                aria-label={titleText}
              >
                <div
                  className={`game-card-stage ${
                    logoUrl ? "" : `is-fallback poster-${posterIdx}`
                  }`}
                >
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={tour?.name || edition.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span
                      className="game-card-poster-title"
                      style={{ fontSize: posterTitleScale(tour?.name || edition.name) }}
                    >
                      {tour?.name || edition.name}
                    </span>
                  )}
                </div>

                {winSlots.length > 0 && (
                  <div className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 z-10 pointer-events-none flex items-center gap-1">
                    {winSlots.slice(0, 2).map((s) => (
                      <Logo
                        key={s.team._id}
                        url={s.team.imageUrl}
                        label={s.team.name}
                        size="compact"
                        className="!border-2 !border-[#0f0f13] !shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                      />
                    ))}
                  </div>
                )}

                {seasonLabel && (
                  <span className="absolute bottom-1.5 right-2 sm:bottom-2 sm:right-2.5 z-10 pointer-events-none text-[13px] sm:text-[15px] font-extrabold tracking-tight text-white/[0.85] leading-none tabular-nums [text-shadow:0_2px_10px_rgba(0,0,0,0.75),0_1px_3px_rgba(0,0,0,0.95)]">
                    {seasonLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="p-10 text-center rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
          <Trophy size={32} className="mx-auto mb-3 text-[var(--text-muted)]" />
          <h3 className="text-base font-bold text-[var(--text)]">No editions match your filters</h3>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Try choosing a different sport, format, competition, or clearing filters.
          </p>
          {isFiltered && (
            <button
              type="button"
              className="btn-studio btn-ghost mt-4"
              onClick={resetFilters}
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Load More Pagination */}
      {filteredEditions.length > displayedEditions.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            className="btn-studio btn-ghost"
            onClick={() => setLimit((prev) => prev + 48)}
          >
            Show More ({filteredEditions.length - displayedEditions.length} remaining)
          </button>
        </div>
      )}

      {/* Edition Quick Showcase Modal */}
      <EditionQuickModal
        edition={inspectedEdition}
        onClose={() => setInspectedEdition(null)}
      />
    </div>
  );
}
