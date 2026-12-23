// Receives the archive collections and regions from the dashboard.
import type { Region } from "../../data/historicalData";
import type { Battle, Entity, Personality, Power } from "../../types/history";
import RegionCard from './RegionCard';

type Props = {
  powers: Power[];
  personalities: Personality[];
  battles: Battle[];
  regions: Region[];
  yearCE: number;
  setSelectedEntity: (entity: Entity) => void;
};

export default function RegionGrid({
  powers,
  personalities,
  battles,
  regions,
  yearCE,
  setSelectedEntity,
}: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {regions.map((reg) => (
        <RegionCard
          key={reg.title}
          reg={reg}
          powers={powers}
          personalities={personalities}
          battles={battles}
          yearCE={yearCE}
          setSelectedEntity={setSelectedEntity}
        />
      ))}
    </div>
  );
}
