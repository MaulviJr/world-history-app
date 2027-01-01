import { useEffect, useMemo, useState } from "react";
import { FilePlus2, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../../utils/supabase";

type EntityType =
  | "power"
  | "ruler"
  | "prophet"
  | "sufi"
  | "jurist"
  | "hadith"
  | "battle";
type PublishStatus = "draft" | "in_review" | "published" | "archived";

interface RegionLink {
  region_id: number;
  is_primary: boolean;
  regions: { title: string } | { title: string }[] | null;
}

interface EntityRow {
  id: string;
  slug: string;
  name: string;
  type: EntityType;
  status: PublishStatus;
  start_year: number | null;
  end_year: number | null;
  entity_regions: RegionLink[];
}

interface RegionOption {
  id: number;
  title: string;
}

const entityTypes: EntityType[] = [
  "power",
  "ruler",
  "prophet",
  "sufi",
  "jurist",
  "hadith",
  "battle",
];
const statuses: PublishStatus[] = ["draft", "in_review", "published", "archived"];

export default function EntityListPage() {
  const [entities, setEntities] = useState<EntityRow[]>([]);
  const [regions, setRegions] = useState<RegionOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [regionFilter, setRegionFilter] = useState("");

  useEffect(() => {
    let active = true;

    async function loadData() {
      setIsLoading(true);
      setError("");
      const [entityResult, regionResult] = await Promise.all([
        supabase
          .from("entities")
          .select(
            "id,slug,name,type,status,start_year,end_year,entity_regions(region_id,is_primary,regions(title))",
          )
          .order("name"),
        supabase.from("regions").select("id,title").order("sort_order"),
      ]);

      if (!active) return;
      if (entityResult.error || regionResult.error) {
        setError(
          entityResult.error?.message
            ?? regionResult.error?.message
            ?? "Could not load the archive.",
        );
      } else {
        setEntities((entityResult.data ?? []) as EntityRow[]);
        setRegions((regionResult.data ?? []) as RegionOption[]);
      }
      setIsLoading(false);
    }

    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const filteredEntities = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return entities.filter((entity) => {
      if (
        normalizedSearch
        && !entity.name.toLocaleLowerCase().includes(normalizedSearch)
        && !entity.slug.toLocaleLowerCase().includes(normalizedSearch)
      ) {
        return false;
      }
      if (typeFilter && entity.type !== typeFilter) return false;
      if (statusFilter && entity.status !== statusFilter) return false;
      if (
        regionFilter
        && !entity.entity_regions.some(
          (region) => String(region.region_id) === regionFilter,
        )
      ) {
        return false;
      }
      return true;
    });
  }, [entities, regionFilter, search, statusFilter, typeFilter]);

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">Archive management</p>
          <h1>Entities</h1>
          <p className="admin-muted">
            Find and edit historical records. Changes are saved with a revision.
          </p>
        </div>
        <Link className="admin-button admin-button-primary" to="/admin/entities/new">
          <FilePlus2 size={17} aria-hidden="true" />
          New entity
        </Link>
      </div>

      <div className="admin-filter-bar">
        <label className="admin-search-field">
          <Search size={17} aria-hidden="true" />
          <span className="admin-sr-only">Search entities</span>
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name or slug"
            value={search}
          />
        </label>
        <label>
          <span className="admin-sr-only">Filter by type</span>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="">All types</option>
            {entityTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="admin-sr-only">Filter by region</span>
          <select value={regionFilter} onChange={(event) => setRegionFilter(event.target.value)}>
            <option value="">All regions</option>
            {regions.map((region) => (
              <option key={region.id} value={region.id}>{region.title}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="admin-sr-only">Filter by status</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>{status.replace("_", " ")}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="admin-alert admin-alert-error">{error}</p>}
      {isLoading ? (
        <div className="admin-empty-state">Loading entities…</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Years</th>
                <th>Regions</th>
                <th>Status</th>
                <th><span className="admin-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {filteredEntities.map((entity) => (
                <tr key={entity.id}>
                  <td>
                    <Link className="admin-entity-name" to={`/admin/entities/${entity.id}`}>
                      {entity.name}
                    </Link>
                    <span className="admin-entity-slug">{entity.slug}</span>
                  </td>
                  <td className="admin-capitalize">{entity.type}</td>
                  <td>{entity.start_year ?? "—"}–{entity.end_year ?? "—"}</td>
                  <td>
                    {entity.entity_regions
                      .flatMap((region) =>
                        Array.isArray(region.regions)
                          ? region.regions.map((linkedRegion) => linkedRegion.title)
                          : region.regions?.title ?? [],
                      )
                      .join(", ") || "—"}
                  </td>
                  <td>
                    <span className={`admin-status admin-status-${entity.status}`}>
                      {entity.status.replace("_", " ")}
                    </span>
                  </td>
                  <td>
                    <Link
                      className="admin-button admin-button-small admin-button-secondary"
                      to={`/admin/entities/${entity.id}`}
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
              {!filteredEntities.length && (
                <tr>
                  <td className="admin-table-empty" colSpan={6}>
                    No entities match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="admin-result-count">
        Showing {filteredEntities.length} of {entities.length} entities
      </p>
    </section>
  );
}
