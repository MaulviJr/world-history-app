# Historical data migration mapping

## Scope and source

This inventory covers the static collections and related exported types in:

- `src/data/historicalData.ts`
- `src/types/history.ts`

The proposed destinations refer to the Stage 1 Supabase schema. The source file has three collections: powers, personalities, and standalone battles.

## Field mapping

| Source field | Proposed destination | Notes |
|---|---|---|
| `HistoricalEntityType` | `entities.type` / `entity_type` enum | Values found: `power`, `ruler`, `prophet`, `sufi`, `jurist`, `hadith`, `battle`. |
| `Entity` | `entities` plus applicable child tables | Type alias; not a stored field. |
| `Power` | `Empire` / `entities` | Type alias; not a stored field. |
| Entity `id` | `entities.slug` | Preserve source IDs as slugs; the database UUID is generated separately. |
| Entity `name` | `entities.name` | Applies to powers, personalities, and standalone battles. |
| Entity `type` | `entities.type` | Standalone battle records omit their optional discriminator; infer `battle` from the source collection. |
| Entity `start` / `end` | `entities.start_year` / `entities.end_year` | For a single-year entity, use the same value for both. |
| Entity `desc` | `entities.summary` | Present on powers and personalities. Standalone battles omit `desc`; see the proposed fallback below. |
| Entity `significance` | `entities.significance` | Optional entity-level significance. For standalone battles, also map to `battles.significance`. |
| Entity `geopoliticalNotes` | `entities.geopolitical_notes` | Optional. |
| Entity `region` | `entity_regions.region_id` | Resolve region text to `regions`; mark the matching association `is_primary = true`. |
| Entity `regions[]` | One `entity_regions` row per value | Mark the row matching `region` as primary; de-duplicate repeated region values. |
| Entity `subArea` | `entity_regions.sub_area` | Suggested on the primary-region association to avoid repeating an entity-level sub-area across all regions. |
| Entity `precededBy` | Incoming `succeeded_by` row in `entity_relations` | For entity E preceded by X, store X → E. Resolve X to `from_id`; retain its label in `from_label` as a deletion-safe fallback. |
| Entity `supersededBy` | Outgoing `succeeded_by` row in `entity_relations` | For entity E superseded by Y, store E → Y. Resolve Y to `to_id`; retain its label in `to_label` as a deletion-safe fallback. |
| Entity `pinnacleStart` / `pinnacleEnd` | `entities.pinnacle_start` / `entities.pinnacle_end` | Nullable; validate that values are ordered and within the entity lifespan. |
| `Ruler.name` | `reigns.name` | Belongs to the power that contains the reign record. |
| `Ruler.start` / `Ruler.end` | `reigns.start_year` / `reigns.end_year` | No overlap or parent-lifespan constraints; those are future admin UI warnings only. |
| `Ruler.phase` | `reigns.phase` | Preserve source text. |
| Ruler array position | `reigns.sort_order` | Use the original array order. |
| `KeyBattle.name` | `entities.name` for a battle entity | Merge with a matching standalone battle by normalized name and year when possible. |
| `KeyBattle.year` | `entities.start_year`, `entities.end_year`, and `battles.battle_year` | A key battle is a single-year entity. |
| `KeyBattle.impact` | `entity_battles.impact` | Store the power-to-battle reference, preserving its original array position in `sort_order`. |
| `Battle.type` | `entities.type` | Optional in the type and absent from the standalone battle records; infer `battle`. |
| `Battle.year` | `battles.battle_year`, and `entities.start_year` / `end_year` | Standalone battles are single-year entities. |
| `Battle.start` / `Battle.end` | `entities.start_year` / `end_year`, if provided | Optional in the type; absent from current standalone battle records. |
| `Battle.region` / `Battle.subArea` | `entity_regions` | Resolve region as above; `subArea` is optional and absent from current standalone battle records. |
| `Battle.desc` | `entities.summary`, if present | Optional in the type and absent from current standalone battle records. |
| `Battle.context` | `battles.context` | Also proposed as the fallback for `entities.summary` when no `desc` exists. |
| `Battle.outcome` | `battles.outcome` | Present on all standalone battle records. |
| `Battle.significance` | `battles.significance` and `entities.significance` | Preserve the standalone battle's significance. |
| `Battle.belligerents` | `battles.belligerents` | Preserve as source free text; do not parse into participant rows. |
| `Battle.leaders` | `battles.leaders` | Preserve as source free text; do not parse into participant rows. |
| `Battle.precededBy` / `supersededBy` / `geopoliticalNotes` / `keyBattles` / `rulers` | No current standalone-battle values found | If populated later, map relations, notes, or child data to their corresponding tables rather than adding entity columns. |
| `Personality.year` | `entities.start_year` and `end_year` | Type supports a single year, but no current personality record uses it. If present, set both entity years to that value. |
| `Personality.rulers` / `keyBattles` | No current personality values found | Optional in the type, but unused by current personality records. |
| `Region.title` | `regions.title` | Source field in the `REGIONS` list. |
| `Region.desc` | `regions.description` | Source field in the `REGIONS` list. |
| `ERAS[].label` / `ERAS[].year` | `eras.label` / `eras.year` | Assign `sort_order` by source array position. |
| `MIN_YEAR` / `MAX_YEAR` | Not persisted | Timeline/UI bounds, not entity records. |
| `AiChronicle.originAndRise` | `ai_chronicles.content.originAndRise` | Type-only field; no static chronicle records found in the source collections. |
| `AiChronicle.territorialDynamics` | `ai_chronicles.content.territorialDynamics` | Type-only field; no static chronicle records found. |
| `AiChronicle.peakMilestones` | `ai_chronicles.content.peakMilestones` | Type-only field; no static chronicle records found. |
| `AiChronicle.declineAndLegacy` | `ai_chronicles.content.declineAndLegacy` | Type-only field; no static chronicle records found. |
| `QaMessage.role` | `chat_messages.role` | Type-only field; the `QaMessage` shape has no `session_id`, and no static message records were found. |
| `QaMessage.text` | `chat_messages.content` | Same limitation: no static chat session or message records are present. |
| Database-generated fields (`uuid`, status, timestamps, profile/revision metadata) | Generated/defaulted by the database | No corresponding values exist in the static source. Seed source entities as `published`; unmatched nested key-battle entities are `draft`. |

### Approved mapping decisions

1. `battles` includes free-text `belligerents` and `leaders`. Keep `battle_participants` in the schema, but leave it unpopulated by the seed.
2. Add `entity_battles(entity_id, battle_id, impact, sort_order)` with a composite primary key. Populate it from nested `keyBattles`, preserving source array order.
3. Keep `entity_relations` directional with `type = 'succeeded_by'`. For `precededBy X` on E, store X → E; for `supersededBy Y` on E, store E → Y. Retain source labels even for resolved endpoints so `ON DELETE SET NULL` preserves a valid endpoint. Both endpoint IDs are nullable, and each edge must have a label or ID at both ends plus at least one resolved endpoint ID. Add a unique index over the edge endpoints and relation type to deduplicate identical edges.
4. Merge nested key battles with standalone battle records by normalized name and year. Create unmatched nested references as battle entities with status `draft` and summary `Imported from a key battle reference; details pending.` The seed report must distinguish matched and unmatched references.
5. Name the ruler-period table `reigns` and use `reigns.*` references in later stages. Do not add overlap or parent-lifespan constraints; these are future admin UI warnings only.
6. Preserve current IDs and names for now. Review the suggested slug changes below; do not rename source IDs without explicit confirmation. New slugs must be hyphen-case.
7. Before seeding, scan `historicalData.ts` for text containing `Ã` or `Ä`, list and review those strings. The future seed script must abort while any remain. No source text is changed by the Stage 1 migration.

Battle records have no `desc`; use their `context` as the required `entities.summary` while preserving it in `battles.context`. Store an entity's `subArea` on its primary `entity_regions` row.

## Mojibake review

These are all source lines found containing `Ã` or `Ä`; suggested corrections are proposals only:

| Current text | Proposed corrected text |
|---|---|
| `KÃ¶se DaÄŸ` | `Köse Dağ` |
| `BaltacÄ± Mehmet Pasha` | `Baltacı Mehmet Pasha` |

Review/correct these in the source data before seeding. The seed script is expected to fail fast if it detects either marker (`Ã` or `Ä`) anywhere in the historical data.

## Source ID slug migration

All source IDs now use hyphen-case. The following manual names were applied as
approved; all other changed IDs replace underscores with hyphens.

| Previous ID | Current slug |
|---|---|
| `byzantine_early` | `byzantine` |
| `pala_empire` | `pala-empire` |
| `asturias_castile` | `castile` |
| `maratha_empire` | `maratha-empire` |
| `british_empire` | `british-east-india-company` |
| `sindh_umayyad_abbasid` | `sindh-umayyad-abbasid` |
| `habbarid_sindh` | `habbarid-sindh` |
| `cordoba_emirate` | `cordoba-emirate` |
| `rum_seljuq` | `rum-seljuq` |
| `crusader_states` | `crusader-states` |
| `nasrid_granada` | `nasrid-granada` |
| `hafsid_dynasty` | `hafsid-dynasty` |
| `mongol_ilkhanate` | `mongol-ilkhanate` |
| `delhi_sultanate` | `delhi-sultanate` |
| `mamluk_egypt` | `mamluk-egypt` |
| `prophet_muhammad` | `prophet-muhammad` |
| `abu_bakr` | `abu-bakr` |
| `umar_farooq` | `umar-farooq` |
| `ali_ibn_abi_talib` | `ali-ibn-abi-talib` |
| `musa_bin_nusayr` | `musa-bin-nusayr` |
| `tariq_ibn_ziyad` | `tariq-ibn-ziyad` |
| `qutayba_bin_muslim` | `qutayba-bin-muslim` |
| `muhammad_bin_qasim` | `muhammad-bin-qasim` |
| `abdullah_shah_ghazi` | `abdullah-shah-ghazi` |
| `abdul_malik` | `abdul-malik` |
| `umar_b_abdul_aziz` | `umar-b-abdul-aziz` |
| `harun_ur_rashid` | `harun-ur-rashid` |
| `abu_hanifa` | `abu-hanifa` |
| `malik_ibn_anas` | `malik-ibn-anas` |
| `mahmud_ghazni` | `mahmud-ghazni` |
| `tughril_beg` | `tughril-beg` |
| `bahauddin_zikriya` | `bahauddin-zikriya` |
| `fariduddin_ganj_shakkar` | `fariduddin-ganj-shakkar` |
| `amir_temur` | `amir-temur` |
| `siraj_ud_daulah` | `siraj-ud-daulah` |
| `tipu_sultan` | `tipu-sultan` |
| `qadsiyia` | `battle-of-qadsiyyah` |
| `conquest_alandalus` | `conquest-alandalus` |
| `conquest_sindh` | `conquest-sindh` |
| `tarain_1` | `tarain-1` |
| `tarain_2` | `tarain-2` |
| `baghdad_sack` | `baghdad-sack` |
| `ayn_jalut` | `ayn-jalut` |
| `panipat_1` | `panipat-1` |
| `panipat_2` | `panipat-2` |
| `three_kings` | `three-kings` |
| `mohacs_2` | `second-battle-of-mohacs` |
| `panipat_3` | `panipat-3` |

## Distinct entity types and region values

### Entity types

| Type | Count |
|---|---:|
| `power` | 35 |
| `ruler` | 19 |
| `prophet` | 1 |
| `sufi` | 4 |
| `jurist` | 3 |
| `hadith` | 1 |
| `battle` | 34 |
| **Total standalone collection records** | **97** |

### Region values

The following six distinct region strings occur in the data and match the six `REGIONS` entries:

- Al-Andalus & Maghreb
- Egypt & Africa
- Arab Heartland
- Anatolia & Balkans
- Persia & Central Asia
- South & SE Asia

## Collection counts

| Collection / nested record | Count |
|---|---:|
| `HISTORICAL_DATA` powers | 35 |
| `PERSONALITIES_DATA` personalities | 28 |
| `BATTLES_DATA` standalone battles | 34 |
| **Standalone records total** | **97** |
| Embedded ruler records across powers | 154 |
| Nested `keyBattles` references across powers | 49 |
| `ERAS` entries | 7 |
| `REGIONS` entries | 6 |

## Data oddities and validation notes

- **No duplicate IDs found** among the 97 standalone collection records in the inspected source.
- **No required dates appear missing:** all powers and personalities have `start` and `end`; all standalone battles have `year`. No personality record uses its optional single `year` field.
- **The app range starts after some source records.** `MIN_YEAR` is 570, but powers include start years 224 (Sasanian) and 330 (Byzantine). `MAX_YEAR` is 1950; the latest current entity end is 1947.
- **Nested and standalone battle records overlap intentionally.** For example, Yarmuk and Qadsiyyah appear under powers as well as in the standalone battle collection. A battle may also be referenced by multiple powers, with different impacts. The 49 nested references are not 49 additional standalone battle entities.
- **Some source identifiers were manually aligned with their approved slugs**, including `british-east-india-company`, `battle-of-qadsiyyah`, `byzantine`, `castile`, and `second-battle-of-mohacs`.
- **Some text has apparent encoding artifacts**, including `KÃ¶se DaÄŸ` and `BaltacÄ± Mehmet Pasha`.
- **Ruler dates can cross parent boundaries or overlap at transitions.** For example, the Umayyad ruler Mu'awiyah starts in 660 while the associated power starts in 661. Keep the requested overlap-permitting ruler design; do not impose a parent-lifespan or overlap constraint without further review.
- **Validation still needed:** run automated checks for start/end ordering and pinnacle bounds during the seed phase. This inventory does not substitute for those checks.
