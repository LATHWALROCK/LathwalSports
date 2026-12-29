import React, { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { SportsProvider } from "./context/SportsContext";
import Topbar from "./components/Topbar";
import ScrollToTop from "./components/ScrollToTop";
import TitlesDrawer from "./components/TitlesDrawer";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import CompetitionDetail from "./pages/CompetitionDetail";
import TeamDetail from "./pages/TeamDetail";
import Teams from "./pages/Teams";
import Explore from "./pages/Explore";

import AddEditionModal from "./components/modals/AddEditionModal";
import CreateSportModal from "./components/modals/CreateSportModal";
import CreateTournamentModal from "./components/modals/CreateTournamentModal";
import CreateTeamModal from "./components/modals/CreateTeamModal";
import DeleteEditionModal from "./components/modals/DeleteEditionModal";
import DeleteTournamentModal from "./components/modals/DeleteTournamentModal";
import DeleteTeamModal from "./components/modals/DeleteTeamModal";

import "./App.css";

function AppContent() {
  const [titlesOpen, setTitlesOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col bg-[#0f0f13] text-[#e2e2e8] selection:bg-[#7c3aed]/35 selection:text-white">
      <ScrollToTop />
      <Topbar onOpenTitles={() => setTitlesOpen(true)} />

      <main className="main-content flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tournaments" element={<Dashboard />} />
          <Route path="/competition/:id" element={<CompetitionDetail />} />
          <Route path="/c/:id" element={<CompetitionDetail />} />
          <Route path="/team/:id" element={<TeamDetail />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/leagues" element={<Navigate to="/explore" replace />} />
          <Route path="/all-teams" element={<Navigate to="/teams" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="border-t border-[var(--border)] bg-[#0f0f13] mt-auto">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between text-xs text-[var(--text-muted)] gap-2 text-center sm:text-left">
          <span>Champions Tracker · Roll of Honour &amp; Crest Archive</span>
          <span>Logos and trademarks belong to their respective owners.</span>
        </div>
      </footer>

      {/* Slide-Over Studio Drawer (2/3 screen width) */}
      <TitlesDrawer isOpen={titlesOpen} onClose={() => setTitlesOpen(false)} />

      {/* Centered Studio Modals */}
      <AddEditionModal />
      <CreateSportModal />
      <CreateTournamentModal />
      <CreateTeamModal />
      <DeleteEditionModal />
      <DeleteTournamentModal />
      <DeleteTeamModal />
    </div>
  );
}

export default function App() {
  return (
    <SportsProvider>
      <AppContent />
    </SportsProvider>
  );
}
