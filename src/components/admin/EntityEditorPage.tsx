import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  validateEntity,
  type RelatedEntityTimeline,
} from "../../lib/validation/entitySchema";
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
type RelationType =
  | "succeeded_by"
  | "vassal_of"
  | "conquered_by"
  | "allied_with"
  | "rival_of";
type EditorTab = "basics" | "regions" | "reigns" | "relations" | "battles" | "sources";

interface RegionOption {
  id: number;
  title: string;
  slug: string;
}

interface EntityOption extends RelatedEntityTimeline {
  id: string;
  slug: string;
  name: string;
  type: EntityType;
}

interface ReignDraft {
  name: string;
  start_year: string;
  end_year: string;
  phase: string;
}

interface RelationDraft {
  type: RelationType;
  to_id: string;
  to_label: string;
  note: string;
}

interface KeyBattleDraft {
  battle_id: string;
  impact: string;
}

interface EntityDraft {
  slug: string;
  name: string;
  type: EntityType;
  status: PublishStatus;
  start_year: string;
  end_year: string;
  pinnacle_start: string;
  pinnacle_end: string;
  summary: string;
  significance: string;
  geopolitical_notes: string;
  selected_region_ids: number[];
  primary_region_id: number | null;
  sub_area: string;
  reigns: ReignDraft[];
  relations: RelationDraft[];
  preceded_by_labels: string[];
  battle_year: string;
  battle_context: string;
  battle_belligerents: string;
  battle_leaders: string;
  battle_outcome: string;
  battle_significance: string;
  key_battles: KeyBattleDraft[];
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
const relationTypes: RelationType[] = [
  "succeeded_by",
  "vassal_of",
  "conquered_by",
  "allied_with",
  "rival_of",
];
const tabs: Array<{ id: EditorTab; label: string }> = [
  { id: "basics", label: "Basics" },
  { id: "regions", label: "Regions" },
  { id: "reigns", label: "Reigns" },
  { id: "relations", label: "Relations" },
  { id: "battles", label: "Battles" },
  { id: "sources", label: "Sources" },
];

function emptyDraft(): EntityDraft {
  return {
    slug: "",
    name: "",
    type: "power",
    status: "draft",
    start_year: "",
    end_year: "",
    pinnacle_start: "",
    pinnacle_end: "",
    summary: "",
    significance: "",
    geopolitical_notes: "",
    selected_region_ids: [],
    primary_region_id: null,
    sub_area: "",
    reigns: [],
    relations: [],
    preceded_by_labels: [],
    battle_year: "",
    battle_context: "",
    battle_belligerents: "",
    battle_leaders: "",
    battle_outcome: "",
    battle_significance: "",
    key_battles: [],
  };
}

function optionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const number = Number(value);
  return Number.isInteger(number) ? number : undefined;
}

function textValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export default function EntityEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === "new";
  const [draft, setDraft] = useState<EntityDraft>(emptyDraft);
  const [regions, setRegions] = useState<RegionOption[]>([]);
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [activeTab, setActiveTab] = useState<EditorTab>("basics");
  const [isLoading, setIsLoading] = useState(!isNew);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    async function loadEditorData() {
      setIsLoading(true);
      setLoadError("");
      const [regionResult, entityResult] = await Promise.all([
        supabase.from("regions").select("id,title,slug").order("sort_order"),
        supabase
          .from("entities")
          .select("id,slug,name,type,start_year,end_year")
          .order("name"),
      ]);

      if (!active) return;
      if (regionResult.error || entityResult.error) {
        setLoadError(
          regionResult.error?.message
            ?? entityResult.error?.message
            ?? "Could not load editor data.",
        );
        setIsLoading(false);
        return;
      }

      const loadedRegions = (regionResult.data ?? []) as RegionOption[];
      const loadedEntities = (entityResult.data ?? []) as EntityOption[];
      setRegions(loadedRegions);
      setEntities(loadedEntities);

      if (isNew) {
        setDraft(emptyDraft());
        setIsLoading(false);
        return;
      }

      const entityResultById = await supabase
        .from("entities")
        .select("*")
        .eq("id", id!)
        .maybeSingle();
      if (!active) return;
      if (entityResultById.error || !entityResultById.data) {
        setLoadError(entityResultById.error?.message ?? "Entity was not found.");
        setIsLoading(false);
        return;
      }

      const entity = entityResultById.data;
      const [regionLinks, reignRows, relationRows, unresolvedPredecessors, battleRow, keyBattles] =
        await Promise.all([
          supabase
            .from("entity_regions")
            .select("region_id,is_primary,sub_area")
            .eq("entity_id", id!),
          supabase
            .from("reigns")
            .select("name,start_year,end_year,phase")
            .eq("entity_id", id!)
            .order("sort_order"),
          supabase
            .from("entity_relations")
            .select("to_id,to_label,type,note")
            .eq("from_id", id!),
          supabase
            .from("entity_relations")
            .select("from_label")
            .eq("to_id", id!)
            .is("from_id", null)
            .eq("type", "succeeded_by"),
          supabase.from("battles").select("*").eq("entity_id", id!).maybeSingle(),
          supabase
            .from("entity_battles")
            .select("battle_id,impact")
            .eq("entity_id", id!)
            .order("sort_order"),
        ]);

      if (!active) return;
      const childQueryError =
        regionLinks.error
        ?? reignRows.error
        ?? relationRows.error
        ?? unresolvedPredecessors.error
        ?? battleRow.error
        ?? keyBattles.error;
      if (childQueryError) {
        setLoadError(childQueryError.message);
        setIsLoading(false);
        return;
      }

      const links = regionLinks.data ?? [];
      const battle = battleRow.data;
      setDraft({
        slug: entity.slug,
        name: entity.name,
        type: entity.type as EntityType,
        status: entity.status as PublishStatus,
        start_year: entity.start_year?.toString() ?? "",
        end_year: entity.end_year?.toString() ?? "",
        pinnacle_start: entity.pinnacle_start?.toString() ?? "",
        pinnacle_end: entity.pinnacle_end?.toString() ?? "",
        summary: entity.summary,
        significance: entity.significance ?? "",
        geopolitical_notes: entity.geopolitical_notes ?? "",
        selected_region_ids: links.map((link) => link.region_id),
        primary_region_id: links.find((link) => link.is_primary)?.region_id
          ?? links[0]?.region_id
          ?? null,
        sub_area: links.find((link) => link.is_primary)?.sub_area ?? "",
        reigns: (reignRows.data ?? []).map((reign) => ({
          name: reign.name,
          start_year: reign.start_year.toString(),
          end_year: reign.end_year.toString(),
          phase: reign.phase,
        })),
        relations: (relationRows.data ?? []).map((relation) => ({
          type: relation.type as RelationType,
          to_id: relation.to_id ?? "",
          to_label: relation.to_label ?? "",
          note: relation.note ?? "",
        })),
        preceded_by_labels: (unresolvedPredecessors.data ?? [])
          .map((relation) => relation.from_label)
          .filter((label): label is string => Boolean(label)),
        battle_year: battle?.battle_year?.toString()
          ?? entity.start_year?.toString()
          ?? "",
        battle_context: battle?.context ?? "",
        battle_belligerents: battle?.belligerents ?? "",
        battle_leaders: battle?.leaders ?? "",
        battle_outcome: battle?.outcome ?? "",
        battle_significance: battle?.significance ?? "",
        key_battles: (keyBattles.data ?? []).map((keyBattle) => ({
          battle_id: keyBattle.battle_id,
          impact: keyBattle.impact,
        })),
      });
      setIsLoading(false);
    }

    void loadEditorData();
    return () => {
      active = false;
    };
  }, [id, isNew]);

  const battleEntities = useMemo(
    () => entities.filter((entity) => entity.type === "battle" && entity.id !== id),
    [entities, id],
  );

  function updateField<K extends keyof EntityDraft>(key: K, value: EntityDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function changeYearField(
    key: "start_year" | "end_year" | "pinnacle_start" | "pinnacle_end",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    updateField(key, event.target.value);
  }

  function toggleRegion(regionId: number, checked: boolean) {
    setDraft((current) => {
      const selected = checked
        ? [...new Set([...current.selected_region_ids, regionId])]
        : current.selected_region_ids.filter((id) => id !== regionId);
      return {
        ...current,
        selected_region_ids: selected,
        primary_region_id: checked
          ? current.primary_region_id ?? regionId
          : current.primary_region_id === regionId
            ? selected[0] ?? null
            : current.primary_region_id,
      };
    });
  }

  function buildPayload(status: PublishStatus) {
    const selectedRegions = draft.selected_region_ids
      .map((regionId) => regions.find((region) => region.id === regionId))
      .filter((region): region is RegionOption => Boolean(region))
      .map((region) => ({
        id: region.id,
        slug: region.slug,
        title: region.title,
        is_primary: region.id === draft.primary_region_id,
        sub_area: region.id === draft.primary_region_id ? draft.sub_area : null,
      }));
    const primaryRegion = regions.find(
      (region) => region.id === draft.primary_region_id,
    );
    const startYear = optionalNumber(draft.start_year);
    const endYear = optionalNumber(draft.end_year);

    return {
      ...(isNew ? {} : { id }),
      slug: draft.slug,
      name: draft.name,
      type: draft.type,
      status,
      start_year: startYear,
      end_year: endYear,
      pinnacle_start: optionalNumber(draft.pinnacle_start) ?? null,
      pinnacle_end: optionalNumber(draft.pinnacle_end) ?? null,
      summary: draft.summary,
      significance: draft.significance || null,
      geopolitical_notes: draft.geopolitical_notes || null,
      region: primaryRegion?.title,
      regions: selectedRegions,
      sub_area: draft.sub_area || null,
      reigns: draft.reigns.map((reign) => ({
        name: reign.name,
        start_year: optionalNumber(reign.start_year),
        end_year: optionalNumber(reign.end_year),
        phase: reign.phase,
      })),
      relations: draft.relations.map((relation) => ({
        type: relation.type,
        to_id: relation.to_id || null,
        to_label: relation.to_id ? null : relation.to_label || null,
        note: relation.note || null,
      })),
      preceded_by_labels: draft.preceded_by_labels,
      ...(draft.type === "battle"
        ? {
            battle: {
              battle_year: optionalNumber(draft.battle_year) ?? startYear,
              context: draft.battle_context || null,
              belligerents: draft.battle_belligerents || null,
              leaders: draft.battle_leaders || null,
              outcome: draft.battle_outcome || null,
              significance: draft.battle_significance || null,
            },
          }
        : {}),
      key_battles: draft.key_battles.map((battle, index) => ({
        battle_id: battle.battle_id,
        impact: battle.impact,
        sort_order: index,
      })),
    };
  }

  async function save(status: PublishStatus) {
    setSaveError("");
    setSaveMessage("");
    const payload = buildPayload(status);
    const result = validateEntity(payload, entities);
    setValidationErrors(result.errors);
    setValidationWarnings(result.warnings);
    if (result.errors.length) {
      setActiveTab("basics");
      return;
    }

    setIsSaving(true);
    const { data, error } = await supabase.rpc("save_entity", {
      p_entity: payload,
    });
    setIsSaving(false);
    if (error) {
      setSaveError(error.message);
      return;
    }
    if (typeof data !== "string") {
      setSaveError("The save completed without returning an entity ID.");
      return;
    }

    setSaveMessage("Saved. A revision was recorded.");
    navigate(`/admin/entities/${data}`, { replace: true });
  }

  function updateReign(index: number, field: keyof ReignDraft, value: string) {
    setDraft((current) => ({
      ...current,
      reigns: current.reigns.map((reign, row) =>
        row === index ? { ...reign, [field]: value } : reign,
      ),
    }));
  }

  function updateRelation(index: number, field: keyof RelationDraft, value: string) {
    setDraft((current) => ({
      ...current,
      relations: current.relations.map((relation, row) =>
        row === index ? { ...relation, [field]: value } : relation,
      ),
    }));
  }

  function updateKeyBattle(index: number, field: keyof KeyBattleDraft, value: string) {
    setDraft((current) => ({
      ...current,
      key_battles: current.key_battles.map((battle, row) =>
        row === index ? { ...battle, [field]: value } : battle,
      ),
    }));
  }

  if (isLoading) {
    return <div className="admin-empty-state">Loading entity…</div>;
  }

  if (loadError) {
    return (
      <section className="admin-page">
        <p className="admin-alert admin-alert-error">{loadError}</p>
        <Link className="admin-back-link" to="/admin">Back to entities</Link>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <Link className="admin-back-link" to="/admin">
            <ArrowLeft size={16} aria-hidden="true" />
            All entities
          </Link>
          <p className="admin-eyebrow">{isNew ? "Create record" : "Edit record"}</p>
          <h1>{isNew ? "New entity" : draft.name || "Edit entity"}</h1>
        </div>
        <span className={`admin-status admin-status-${draft.status}`}>
          {draft.status.replace("_", " ")}
        </span>
      </div>

      <nav className="admin-tabs" aria-label="Entity editor sections">
        {tabs.map((tab) => (
          <button
            aria-current={activeTab === tab.id ? "page" : undefined}
            className={activeTab === tab.id ? "admin-tab admin-tab-active" : "admin-tab"}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            type="button"
          >
            {tab.label}
            {tab.id === "sources" && <span className="admin-tab-soon">later</span>}
          </button>
        ))}
      </nav>

      {saveError && <p className="admin-alert admin-alert-error">{saveError}</p>}
      {saveMessage && <p className="admin-alert admin-alert-success">{saveMessage}</p>}
      {validationErrors.length > 0 && (
        <div className="admin-alert admin-alert-error" role="alert">
          <strong>Fix these errors before saving:</strong>
          <ul>{validationErrors.map((error) => <li key={error}>{error}</li>)}</ul>
        </div>
      )}
      {validationWarnings.length > 0 && (
        <div className="admin-alert admin-alert-warning">
          <strong>Review these warnings:</strong>
          <ul>{validationWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </div>
      )}

      <div className="admin-editor-card">
        {activeTab === "basics" && (
          <div className="admin-form-grid">
            <label>
              Name
              <input
                onChange={(event) => updateField("name", event.target.value)}
                value={draft.name}
              />
            </label>
            <label>
              Slug
              <input
                onChange={(event) => updateField("slug", event.target.value)}
                placeholder="lowercase-hyphenated-slug"
                value={draft.slug}
              />
            </label>
            <label>
              Type
              <select
                onChange={(event) => updateField("type", event.target.value as EntityType)}
                value={draft.type}
              >
                {entityTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label>
              Start year
              <input
                inputMode="numeric"
                onChange={(event) => changeYearField("start_year", event)}
                type="number"
                value={draft.start_year}
              />
            </label>
            <label>
              End year
              <input
                inputMode="numeric"
                onChange={(event) => changeYearField("end_year", event)}
                type="number"
                value={draft.end_year}
              />
            </label>
            {draft.type === "power" && (
              <>
                <label>
                  Peak start year
                  <input
                    onChange={(event) => changeYearField("pinnacle_start", event)}
                    type="number"
                    value={draft.pinnacle_start}
                  />
                </label>
                <label>
                  Peak end year
                  <input
                    onChange={(event) => changeYearField("pinnacle_end", event)}
                    type="number"
                    value={draft.pinnacle_end}
                  />
                </label>
              </>
            )}
            <label className="admin-form-span">
              One-sentence summary
              <textarea
                onChange={(event) => updateField("summary", event.target.value)}
                rows={3}
                value={draft.summary}
              />
            </label>
            <label className="admin-form-span">
              Significance
              <textarea
                onChange={(event) => updateField("significance", event.target.value)}
                rows={3}
                value={draft.significance}
              />
            </label>
            <label className="admin-form-span">
              Geopolitical notes
              <textarea
                onChange={(event) => updateField("geopolitical_notes", event.target.value)}
                rows={3}
                value={draft.geopolitical_notes}
              />
            </label>
          </div>
        )}

        {activeTab === "regions" && (
          <div className="admin-tab-content">
            <p className="admin-muted">
              Choose one or more regions and mark a primary region. Published entities
              without a region can still be saved, but will show a validation warning.
            </p>
            <div className="admin-region-list">
              {regions.map((region) => {
                const selected = draft.selected_region_ids.includes(region.id);
                return (
                  <div className="admin-region-option" key={region.id}>
                    <label className="admin-checkbox-label">
                      <input
                        checked={selected}
                        onChange={(event) => toggleRegion(region.id, event.target.checked)}
                        type="checkbox"
                      />
                      <span>{region.title}</span>
                    </label>
                    <label className="admin-radio-label">
                      <input
                        checked={draft.primary_region_id === region.id}
                        disabled={!selected}
                        name="primary-region"
                        onChange={() => updateField("primary_region_id", region.id)}
                        type="radio"
                      />
                      Primary
                    </label>
                  </div>
                );
              })}
              {!regions.length && <p>No regions are available.</p>}
            </div>
            <label className="admin-form-narrow">
              Primary region sub-area
              <input
                onChange={(event) => updateField("sub_area", event.target.value)}
                value={draft.sub_area}
              />
            </label>
          </div>
        )}

        {activeTab === "reigns" && (
          <div className="admin-tab-content">
            <div className="admin-section-heading">
              <div>
                <h2>Reigns and leadership periods</h2>
                <p className="admin-muted">Overlaps and out-of-range dates are warnings.</p>
              </div>
              <button
                className="admin-button admin-button-secondary"
                onClick={() => updateField("reigns", [
                  ...draft.reigns,
                  { name: "", start_year: "", end_year: "", phase: "" },
                ])}
                type="button"
              >
                <Plus size={16} aria-hidden="true" /> Add reign
              </button>
            </div>
            {draft.reigns.map((reign, index) => (
              <div className="admin-repeating-row admin-reign-row" key={index}>
                <label>
                  Name
                  <input
                    onChange={(event) => updateReign(index, "name", event.target.value)}
                    value={reign.name}
                  />
                </label>
                <label>
                  Start
                  <input
                    onChange={(event) => updateReign(index, "start_year", event.target.value)}
                    type="number"
                    value={reign.start_year}
                  />
                </label>
                <label>
                  End
                  <input
                    onChange={(event) => updateReign(index, "end_year", event.target.value)}
                    type="number"
                    value={reign.end_year}
                  />
                </label>
                <label>
                  Phase
                  <input
                    onChange={(event) => updateReign(index, "phase", event.target.value)}
                    value={reign.phase}
                  />
                </label>
                <button
                  aria-label={`Remove reign ${index + 1}`}
                  className="admin-icon-button"
                  onClick={() => updateField(
                    "reigns",
                    draft.reigns.filter((_item, row) => row !== index),
                  )}
                  type="button"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            ))}
            {!draft.reigns.length && <p className="admin-empty-inline">No reigns added.</p>}
          </div>
        )}

        {activeTab === "relations" && (
          <div className="admin-tab-content">
            <div className="admin-section-heading">
              <div>
                <h2>Outgoing relations</h2>
                <p className="admin-muted">
                  Choose an archive entity or enter an unresolved target label.
                </p>
              </div>
              <button
                className="admin-button admin-button-secondary"
                onClick={() => updateField("relations", [
                  ...draft.relations,
                  { type: "succeeded_by", to_id: "", to_label: "", note: "" },
                ])}
                type="button"
              >
                <Plus size={16} aria-hidden="true" /> Add relation
              </button>
            </div>
            {draft.relations.map((relation, index) => (
              <div className="admin-repeating-row admin-relation-row" key={index}>
                <label>
                  Relation
                  <select
                    onChange={(event) => updateRelation(index, "type", event.target.value)}
                    value={relation.type}
                  >
                    {relationTypes.map((type) => (
                      <option key={type} value={type}>{type.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Archive target
                  <select
                    onChange={(event) => {
                      updateRelation(index, "to_id", event.target.value);
                      if (event.target.value) updateRelation(index, "to_label", "");
                    }}
                    value={relation.to_id}
                  >
                    <option value="">Unresolved target</option>
                    {entities
                      .filter((entity) => entity.id !== id)
                      .map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.name} ({entity.slug})
                        </option>
                      ))}
                  </select>
                </label>
                {!relation.to_id && (
                  <label>
                    Target label
                    <input
                      onChange={(event) => updateRelation(index, "to_label", event.target.value)}
                      value={relation.to_label}
                    />
                  </label>
                )}
                <label>
                  Note
                  <input
                    onChange={(event) => updateRelation(index, "note", event.target.value)}
                    value={relation.note}
                  />
                </label>
                <button
                  aria-label={`Remove relation ${index + 1}`}
                  className="admin-icon-button"
                  onClick={() => updateField(
                    "relations",
                    draft.relations.filter((_item, row) => row !== index),
                  )}
                  type="button"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            ))}
            {!draft.relations.length && <p className="admin-empty-inline">No outgoing relations.</p>}

            <div className="admin-subsection">
              <h2>Unresolved predecessors</h2>
              <p className="admin-muted">
                Resolved predecessor links are retained by the database when this entity is saved.
              </p>
              {draft.preceded_by_labels.map((label, index) => (
                <div className="admin-inline-row" key={index}>
                  <input
                    aria-label={`Unresolved predecessor ${index + 1}`}
                    onChange={(event) => updateField(
                      "preceded_by_labels",
                      draft.preceded_by_labels.map((value, row) =>
                        row === index ? event.target.value : value,
                      ),
                    )}
                    value={label}
                  />
                  <button
                    aria-label={`Remove predecessor ${index + 1}`}
                    className="admin-icon-button"
                    onClick={() => updateField(
                      "preceded_by_labels",
                      draft.preceded_by_labels.filter((_value, row) => row !== index),
                    )}
                    type="button"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              ))}
              <button
                className="admin-button admin-button-secondary"
                onClick={() => updateField(
                  "preceded_by_labels",
                  [...draft.preceded_by_labels, ""],
                )}
                type="button"
              >
                <Plus size={16} aria-hidden="true" /> Add unresolved predecessor
              </button>
            </div>
          </div>
        )}

        {activeTab === "battles" && (
          <div className="admin-tab-content">
            {draft.type === "battle" ? (
              <div className="admin-form-grid">
                <label>
                  Battle year
                  <input
                    onChange={(event) => updateField("battle_year", event.target.value)}
                    type="number"
                    value={draft.battle_year}
                  />
                </label>
                <label className="admin-form-span">
                  Context
                  <textarea
                    onChange={(event) => updateField("battle_context", event.target.value)}
                    rows={3}
                    value={draft.battle_context}
                  />
                </label>
                <label>
                  Belligerents
                  <textarea
                    onChange={(event) => updateField("battle_belligerents", event.target.value)}
                    rows={3}
                    value={draft.battle_belligerents}
                  />
                </label>
                <label>
                  Leaders
                  <textarea
                    onChange={(event) => updateField("battle_leaders", event.target.value)}
                    rows={3}
                    value={draft.battle_leaders}
                  />
                </label>
                <label>
                  Outcome
                  <textarea
                    onChange={(event) => updateField("battle_outcome", event.target.value)}
                    rows={3}
                    value={draft.battle_outcome}
                  />
                </label>
                <label>
                  Battle significance
                  <textarea
                    onChange={(event) => updateField("battle_significance", event.target.value)}
                    rows={3}
                    value={draft.battle_significance}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="admin-section-heading">
                  <div>
                    <h2>Key battles</h2>
                    <p className="admin-muted">
                      Link existing battle entities and describe their impact here.
                    </p>
                  </div>
                  <button
                    className="admin-button admin-button-secondary"
                    onClick={() => updateField("key_battles", [
                      ...draft.key_battles,
                      { battle_id: "", impact: "" },
                    ])}
                    type="button"
                  >
                    <Plus size={16} aria-hidden="true" /> Add key battle
                  </button>
                </div>
                {draft.key_battles.map((battle, index) => (
                  <div className="admin-repeating-row admin-key-battle-row" key={index}>
                    <label>
                      Battle entity
                      <select
                        onChange={(event) => updateKeyBattle(index, "battle_id", event.target.value)}
                        value={battle.battle_id}
                      >
                        <option value="">Choose a battle</option>
                        {battleEntities.map((entity) => (
                          <option key={entity.id} value={entity.id}>{entity.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Impact
                      <input
                        onChange={(event) => updateKeyBattle(index, "impact", event.target.value)}
                        value={battle.impact}
                      />
                    </label>
                    <button
                      aria-label={`Remove key battle ${index + 1}`}
                      className="admin-icon-button"
                      onClick={() => updateField(
                        "key_battles",
                        draft.key_battles.filter((_item, row) => row !== index),
                      )}
                      type="button"
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {!draft.key_battles.length && (
                  <p className="admin-empty-inline">No key battles linked.</p>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "sources" && (
          <div className="admin-empty-state">
            <h2>Sources are not editable here yet</h2>
            <p>
              The current <code>save_entity</code> database function does not yet handle
              entity sources. Existing source links will be left unchanged.
            </p>
          </div>
        )}

        <footer className="admin-editor-footer">
          <div className="admin-status-actions">
            {statuses.map((status) => (
              <button
                className={
                  status === "published"
                    ? "admin-button admin-button-publish"
                    : "admin-button admin-button-secondary"
                }
                disabled={isSaving}
                key={status}
                onClick={() => void save(status)}
                type="button"
              >
                {status === "draft" ? <Save size={15} aria-hidden="true" /> : null}
                {status === "draft" ? "Save draft" : status.replace("_", " ")}
              </button>
            ))}
          </div>
          {isSaving && <span className="admin-muted">Saving changes…</span>}
        </footer>
      </div>
    </section>
  );
}
