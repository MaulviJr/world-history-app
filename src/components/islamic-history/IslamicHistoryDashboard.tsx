import { useState } from "react";
import { MAX_YEAR, MIN_YEAR } from "../../data/historicalData";
import { useAiChronicle } from "../../hooks/useAiChronicle";
import { useHistoricalQa } from "../../hooks/useHistoricalQa";
import { usePlayback } from "../../hooks/usePlayback";
import { useYearControl } from "../../hooks/useYearControl";
import type { Entity } from "../../types/history";
import ArchiveButtons from "./ArchiveButtons";
import ArchiveExplorerModal from "./ArchiveExplorerModal";
import DashboardHeader from "./DashboardHeader";
import EntityDetailModal from "./EntityDetailModal";
import LifespanChart from "./LifespanChart";
import QaChatWidget from "./QaChatWidget";
import RegionGrid from "./RegionGrid";
import TimelineControls from "./TimelineControls";

type ArchiveMode = "battle" | "ruler" | null;

export default function IslamicHistoryDashboard() {
  const { yearCE, yearInput, setYearCE, setYearInput, setYear } = useYearControl();
  const [rangeStart, setRangeStart] = useState(MIN_YEAR);
  const [rangeEnd, setRangeEnd] = useState(MAX_YEAR);
  const playback = usePlayback(yearCE, setYearCE, rangeEnd);
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);
  const [archiveMode, setArchiveMode] = useState<ArchiveMode>(null);
  const [archiveSearch, setArchiveSearch] = useState("");
  const [archiveRegion, setArchiveRegion] = useState("All");
  const [qaOpen, setQaOpen] = useState(false);
  const qa = useHistoricalQa();
  const chronicle = useAiChronicle();

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-gray-800 font-sans pb-16">
      <DashboardHeader
        yearCE={yearCE}
        yearInput={yearInput}
        setYearInput={setYearInput}
        setYearCE={setYear}
        setIsPlaying={playback.setIsPlaying}
      />
      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        <TimelineControls yearCE={yearCE} setYearInput={setYearInput} {...playback} rangeStart={rangeStart} rangeEnd={rangeEnd} setRangeStart={setRangeStart} setRangeEnd={setRangeEnd} setYearCE={setYear} />
        <LifespanChart yearCE={yearCE} rangeStart={rangeStart} rangeEnd={rangeEnd} setYearCE={setYearCE} setYearInput={setYearInput} setIsPlaying={playback.setIsPlaying} setSelectedEntity={setSelectedEntity} />
        <ArchiveButtons onOpenExplorer={setArchiveMode} />
        <RegionGrid yearCE={yearCE} setSelectedEntity={setSelectedEntity} />
      </main>
      <EntityDetailModal selectedEntity={selectedEntity} setSelectedEntity={setSelectedEntity} aiChronicle={chronicle.aiChronicle} aiLoading={chronicle.aiLoading} generateAiChronicle={chronicle.generate} resetAiChronicle={chronicle.reset} />
      <ArchiveExplorerModal archiveMode={archiveMode} setArchiveMode={setArchiveMode} archiveSearch={archiveSearch} setArchiveSearch={setArchiveSearch} archiveRegion={archiveRegion} setArchiveRegion={setArchiveRegion} setSelectedEntity={setSelectedEntity} />
      <QaChatWidget qaOpen={qaOpen} setQaOpen={setQaOpen} {...qa} />
    </div>
  );
}



