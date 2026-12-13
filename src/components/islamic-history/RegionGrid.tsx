import { REGIONS } from '../../data/historicalData';
import type { Entity } from '../../types/history';
import RegionCard from './RegionCard';

type Props = { yearCE: number; setSelectedEntity: (entity: Entity) => void };

export default function RegionGrid({ yearCE, setSelectedEntity }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {REGIONS.map((reg) => <RegionCard key={reg.title} reg={reg} yearCE={yearCE} setSelectedEntity={setSelectedEntity} />)}
    </div>
  );
}
