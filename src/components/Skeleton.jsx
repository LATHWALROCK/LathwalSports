import React from "react";

/**
 * First-Load Skeleton mirroring StatsPanel + 1:1 square cards-grid (MD Section 5C)
 * Produces zero layout shift once API data arrives.
 */
export default function Skeleton({ count = 12 }) {
  return (
    <div aria-busy="true" aria-label="Loading competitions and champions">
      <div className="stats-panel">
        <div className="stat-lead-group">
          <div className="sk-block h-[96px] min-w-[148px] flex-1" />
          <div className="sk-block h-[96px] min-w-[148px] flex-1" />
        </div>
        <div className="sk-block h-[96px] w-full" />
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="sk-block w-[42px] h-[42px] rounded-[11px]" />
          <div className="space-y-2">
            <div className="sk-block w-48 h-5 rounded-md" />
            <div className="sk-block w-24 h-3 rounded-md" />
          </div>
        </div>
        <div className="cards-grid">
          {Array.from({ length: count }).map((_, idx) => (
            <div key={idx} className="sk-card" />
          ))}
        </div>
      </div>
    </div>
  );
}
