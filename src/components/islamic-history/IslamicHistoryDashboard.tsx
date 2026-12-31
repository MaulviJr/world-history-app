// Receives live archive data from useEntities and passes it to archive views.
import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { DEFAULT_YEAR, MAX_YEAR, MIN_YEAR } from "../../config/timeline";
import { useEntities } from "../../hooks/useEntities";
import { formatSnapshotDate } from "../../lib/formatSnapshotDate";
import { useAiChronicle } from "../../hooks/useAiChronicle";
import { useHistoricalQa } from "../../hooks/useHistoricalQa";
import { usePlayback } from "../../hooks/usePlayback";
import { useSelectedEntity } from "../../hooks/useSelectedEntity";
import { useYearControl } from "../../hooks/useYearControl";
import { parseYear } from "../../lib/urlState";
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
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const latestSearchParams = useRef(searchParams);
  latestSearchParams.current = searchParams;
  const latestLocationState = useRef(location.state);
  latestLocationState.current = location.state;
  const lastObservedYearParam = useRef(searchParams.get("year"));
  const yearWriteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingYearWrite = useRef<number | null>(null);
  const {
    powers,
    personalities,
    battles,
    regions,
    isLoading,
    isError,
    refreshFailed,
    source,
    generatedAt,
    error,
    refetch,
  } = useEntities();
  const hasArchiveData =
    powers.length > 0 ||
    personalities.length > 0 ||
    battles.length > 0 ||
    regions.length > 0;
  const formattedGeneratedAt = formatSnapshotDate(generatedAt);
  const initialYear = parseYear(searchParams.get("year"), MIN_YEAR, MAX_YEAR) ?? DEFAULT_YEAR;
  const { yearCE, yearInput, setYearCE, setYearInput, setYear } = useYearControl(initialYear);
  const [rangeStart, setRangeStart] = useState(MIN_YEAR);
  const [rangeEnd, setRangeEnd] = useState(MAX_YEAR);
  const playback = usePlayback(yearCE, setYearCE, rangeEnd);
  const [selectedEntity, setSelectedEntity] = useSelectedEntity({
    powers,
    personalities,
    battles,
    isLoading,
    isError,
    currentYear: yearCE,
  });
  const [archiveMode, setArchiveMode] = useState<ArchiveMode>(null);
  const [archiveSearch, setArchiveSearch] = useState("");
  const [archiveRegion, setArchiveRegion] = useState("All");
  const [qaOpen, setQaOpen] = useState(false);
  const qa = useHistoricalQa();
  const chronicle = useAiChronicle();

  // The overlay covers the controls, and the year must not change under the reader.
  useEffect(() => {
    if (
      (selectedEntity !== null || archiveMode !== null) &&
      playback.isPlaying
    ) {
      playback.setIsPlaying(false);
    }
  }, [
    archiveMode,
    playback.isPlaying,
    playback.setIsPlaying,
    selectedEntity,
  ]);

  useEffect(() => {
    const yearParam = searchParams.get("year");
    if (yearParam === lastObservedYearParam.current) return;

    lastObservedYearParam.current = yearParam;
    if (pendingYearWrite.current !== null) {
      const nextYear =
        parseYear(yearParam, MIN_YEAR, MAX_YEAR) ?? DEFAULT_YEAR;
      if (nextYear === pendingYearWrite.current) {
        pendingYearWrite.current = null;
        return;
      }
      if (yearWriteTimer.current !== null) {
        clearTimeout(yearWriteTimer.current);
        yearWriteTimer.current = null;
      }
      pendingYearWrite.current = null;
      setYear(nextYear);
      return;
    }

    setYear(parseYear(yearParam, MIN_YEAR, MAX_YEAR) ?? DEFAULT_YEAR);
  }, [searchParams]);

  useEffect(() => {
    if (yearWriteTimer.current !== null) {
      clearTimeout(yearWriteTimer.current);
      yearWriteTimer.current = null;
      pendingYearWrite.current = null;
    }
    if (playback.isPlaying) return;

    const urlYear =
      parseYear(latestSearchParams.current.get("year"), MIN_YEAR, MAX_YEAR) ??
      DEFAULT_YEAR;
    if (urlYear === yearCE) return;

    pendingYearWrite.current = yearCE;
    yearWriteTimer.current = setTimeout(() => {
      yearWriteTimer.current = null;
      const next = new URLSearchParams(latestSearchParams.current);
      const latestUrlYear =
        parseYear(latestSearchParams.current.get("year"), MIN_YEAR, MAX_YEAR) ??
        DEFAULT_YEAR;
      if (latestUrlYear === yearCE) {
        pendingYearWrite.current = null;
        return;
      }
      next.set("year", String(yearCE));
      setSearchParams(next, {
        replace: true,
        state: latestLocationState.current,
      });
    }, 300); // Safari throttles history.replaceState, so avoid writing on every slider tick.

    return () => {
      if (yearWriteTimer.current !== null) {
        clearTimeout(yearWriteTimer.current);
        yearWriteTimer.current = null;
        pendingYearWrite.current = null;
      }
    };
  }, [yearCE, playback.isPlaying, setSearchParams]);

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
        {source === "snapshot" ? (
          <p className="text-xs text-sky-700" role="status">
            Showing an offline copy
            {formattedGeneratedAt ? ` from ${formattedGeneratedAt}` : ""}
          </p>
        ) : refreshFailed && (
          <p className="text-xs text-amber-700" role="status">
            Showing a saved copy
          </p>
        )}
        {isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            <p>{error instanceof Error ? error.message : "The archive could not be loaded."}</p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-2 rounded-lg bg-red-700 px-3 py-1.5 text-white hover:bg-red-800"
            >
              Try again
            </button>
          </div>
        ) : isLoading && !hasArchiveData ? (
          <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500" role="status">
            Loading the archive...
          </p>
        ) : (
          <>
            <TimelineControls yearCE={yearCE} setYearInput={setYearInput} {...playback} rangeStart={rangeStart} rangeEnd={rangeEnd} setRangeStart={setRangeStart} setRangeEnd={setRangeEnd} setYearCE={setYear} />
            <LifespanChart powers={powers} yearCE={yearCE} rangeStart={rangeStart} rangeEnd={rangeEnd} setYearCE={setYearCE} setYearInput={setYearInput} setIsPlaying={playback.setIsPlaying} setSelectedEntity={setSelectedEntity} />
            <ArchiveButtons battles={battles} onOpenExplorer={setArchiveMode} />
            <RegionGrid
              powers={powers}
              personalities={personalities}
              battles={battles}
              regions={regions}
              yearCE={yearCE}
              setSelectedEntity={setSelectedEntity}
            />
          </>
        )}
      </main>
      <EntityDetailModal selectedEntity={selectedEntity} setSelectedEntity={setSelectedEntity} aiChronicle={chronicle.aiChronicle} aiLoading={chronicle.aiLoading} generateAiChronicle={chronicle.generate} resetAiChronicle={chronicle.reset} />
      <ArchiveExplorerModal
        battles={battles}
        personalities={personalities}
        regions={regions}
        archiveMode={archiveMode}
        setArchiveMode={setArchiveMode}
        archiveSearch={archiveSearch}
        setArchiveSearch={setArchiveSearch}
        archiveRegion={archiveRegion}
        setArchiveRegion={setArchiveRegion}
        setSelectedEntity={setSelectedEntity}
      />
      <QaChatWidget qaOpen={qaOpen} setQaOpen={setQaOpen} {...qa} />
    </div>
  );
}



