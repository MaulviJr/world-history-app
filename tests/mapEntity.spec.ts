import { describe, expect, it } from "vitest";
import type { Database } from "../src/types/database";
import {
  DETAILS_PENDING,
  mapEntities,
  mapRegions,
} from "../src/lib/db/mapEntity";

type EntityFullRow = Database["public"]["Views"]["entities_full"]["Row"];

const buyid: EntityFullRow = {
  battle: null,
  battle_participants: [],
  created_at: null,
  end_year: 1062,
  geopolitical_notes:
    "Overthrown in Baghdad by the arriving Seljuk Turks under Tughril Beg in 1055.",
  id: "buyid-entity-id",
  key_battles: [
    {
      battle_id: "buyid-entry-battle-id",
      impact: "Ahmad ibn Buyeh reduces Abbasid caliph to figurehead",
      name: "Buyid Entry into Baghdad",
      slug: "buyid-entry-into-baghdad",
      year: 945,
    },
  ],
  name: "Buyid Dynasty",
  outgoing_relations: [
    {
      target_name: "Great Seljuq Empire",
      type: "succeeded_by",
    },
  ],
  pinnacle_end: 983,
  pinnacle_start: 945,
  preceded_by: [
    {
      name: "Ziyarid Dynasty & Abbasid Fragmentation",
      type: "succeeded_by",
    },
  ],
  regions: [
    {
      id: 5,
      is_primary: true,
      slug: "persia-central-asia",
      sub_area: "Iran and Iraq (Baghdad)",
      title: "Persia & Central Asia",
    },
    {
      id: 3,
      is_primary: false,
      slug: "arab-heartland",
      sub_area: null,
      title: "Arab Heartland",
    },
  ],
  reigns: [
    {
      end_year: 976,
      id: "buyid-reign-1",
      name: "Imad al-Dawla / Rukn al-Dawla",
      phase: "Rise / Expansion",
      sort_order: 0,
      start_year: 934,
    },
    {
      end_year: 983,
      id: "buyid-reign-2",
      name: "Adud al-Dawla",
      phase: "Zenith / Peak",
      sort_order: 1,
      start_year: 949,
    },
    {
      end_year: 1012,
      id: "buyid-reign-3",
      name: "Baha al-Dawla",
      phase: "Zenith / Peak",
      sort_order: 2,
      start_year: 988,
    },
    {
      end_year: 1062,
      id: "buyid-reign-4",
      name: "Abu Kalijar / Al-Malik al-Rahim",
      phase: "Decline / Fragmentation",
      sort_order: 3,
      start_year: 1025,
    },
  ],
  significance: null,
  slug: "buyid",
  start_year: 934,
  status: "published",
  summary:
    'Daylamite Shia dynasty that controlled Baghdad and the Abbasid caliphs as "Amir al-Umara" for over a century.',
  type: "power",
  updated_at: null,
};

const dandangan: EntityFullRow = {
  battle: {
    battle_year: 1040,
    belligerents: "Seljuk Turks vs. Ghaznavid Empire",
    context: "Contest for territorial supremacy in Khorasan.",
    leaders: "Tughril & Chaghri Beg vs. Mas'ud I",
    outcome: "Seljuk Victory",
    significance:
      "Collapse of Ghaznavid power in Khorasan and birth of the Seljuk Empire.",
  },
  battle_participants: [],
  created_at: null,
  end_year: 1040,
  geopolitical_notes: null,
  id: "dandangan-entity-id",
  key_battles: [],
  name: "Battle of Dandangan",
  outgoing_relations: [],
  pinnacle_end: null,
  pinnacle_start: null,
  preceded_by: [],
  regions: [
    {
      id: 5,
      is_primary: true,
      slug: "persia-central-asia",
      sub_area: null,
      title: "Persia & Central Asia",
    },
  ],
  reigns: [],
  significance:
    "Collapse of Ghaznavid power in Khorasan and birth of the Seljuk Empire.",
  slug: "dandangan",
  start_year: 1040,
  status: "published",
  summary: "Contest for territorial supremacy in Khorasan.",
  type: "battle",
  updated_at: null,
};

const peshawarStub: EntityFullRow = {
  battle: {
    battle_year: 1001,
    belligerents: null,
    context: null,
    leaders: null,
    outcome: null,
    significance: null,
  },
  battle_participants: [],
  created_at: null,
  end_year: 1001,
  geopolitical_notes: null,
  id: "battle-of-peshawar-entity-id",
  key_battles: [],
  name: "Battle of Peshawar",
  outgoing_relations: [],
  pinnacle_end: null,
  pinnacle_start: null,
  preceded_by: [],
  regions: [],
  reigns: [],
  significance: null,
  slug: "battle-of-peshawar",
  start_year: 1001,
  status: "published",
  summary: "Imported from a key battle reference; details pending.",
  type: "battle",
  updated_at: null,
};

describe("Supabase entity mapping", () => {
  it("maps the real power, seeded battle, and stub battle rows field by field", () => {
    const { collections, errors } = mapEntities([
      buyid,
      dandangan,
      peshawarStub,
    ]);

    expect(collections).toEqual({
      historicalData: [
        {
          id: "buyid",
          name: "Buyid Dynasty",
          type: "power",
          region: "Persia & Central Asia",
          regions: ["Persia & Central Asia", "Arab Heartland"],
          subArea: "Iran and Iraq (Baghdad)",
          start: 934,
          end: 1062,
          pinnacleStart: 945,
          pinnacleEnd: 983,
          desc: 'Daylamite Shia dynasty that controlled Baghdad and the Abbasid caliphs as "Amir al-Umara" for over a century.',
          precededBy: "Ziyarid Dynasty & Abbasid Fragmentation",
          supersededBy: "Great Seljuq Empire",
          geopoliticalNotes:
            "Overthrown in Baghdad by the arriving Seljuk Turks under Tughril Beg in 1055.",
          keyBattles: [
            {
              name: "Buyid Entry into Baghdad",
              year: 945,
              impact: "Ahmad ibn Buyeh reduces Abbasid caliph to figurehead",
            },
          ],
          rulers: [
            {
              name: "Imad al-Dawla / Rukn al-Dawla",
              start: 934,
              end: 976,
              phase: "Rise / Expansion",
            },
            {
              name: "Adud al-Dawla",
              start: 949,
              end: 983,
              phase: "Zenith / Peak",
            },
            {
              name: "Baha al-Dawla",
              start: 988,
              end: 1012,
              phase: "Zenith / Peak",
            },
            {
              name: "Abu Kalijar / Al-Malik al-Rahim",
              start: 1025,
              end: 1062,
              phase: "Decline / Fragmentation",
            },
          ],
        },
      ],
      personalitiesData: [],
      battlesData: [
        {
          id: "dandangan",
          name: "Battle of Dandangan",
          type: "battle",
          year: 1040,
          region: "Persia & Central Asia",
          start: 1040,
          end: 1040,
          context: "Contest for territorial supremacy in Khorasan.",
          belligerents: "Seljuk Turks vs. Ghaznavid Empire",
          leaders: "Tughril & Chaghri Beg vs. Mas'ud I",
          outcome: "Seljuk Victory",
          significance:
            "Collapse of Ghaznavid power in Khorasan and birth of the Seljuk Empire.",
        },
        {
          id: "battle-of-peshawar",
          name: "Battle of Peshawar",
          type: "battle",
          year: 1001,
          region: "Unassigned",
          start: 1001,
          end: 1001,
          context: "Imported from a key battle reference; details pending.",
          belligerents: DETAILS_PENDING,
          leaders: DETAILS_PENDING,
          outcome: DETAILS_PENDING,
          significance: DETAILS_PENDING,
        },
      ],
    });
    expect(errors).toEqual([
      'Warning: Battle entity battle-of-peshawar has no region; mapped as "Unassigned".',
    ]);
    expect(
      collections.battlesData.every(
        (battle) => !Object.prototype.hasOwnProperty.call(battle, "desc"),
      ),
    ).toBe(true);
  });

  it("continues mapping after a bad row and records its error", () => {
    const badBuyid = { ...buyid, start_year: null };
    const { collections, errors } = mapEntities([badBuyid, dandangan]);

    expect(collections.historicalData).toEqual([]);
    expect(collections.battlesData.map((battle) => battle.id)).toEqual([
      "dandangan",
    ]);
    expect(errors).toEqual([
      "Entity buyid is missing a valid start_year.",
    ]);
  });

  it("sorts relation labels alphabetically and removes duplicate text", () => {
    const rowWithRepeatedRelations = {
      ...buyid,
      preceded_by: [
        { name: "Ziyarid Dynasty", type: "succeeded_by" },
        { name: "Abbasid Fragmentation", type: "succeeded_by" },
        { name: "Ziyarid Dynasty", type: "succeeded_by" },
      ],
    };
    const { collections } = mapEntities([rowWithRepeatedRelations]);

    expect(collections.historicalData[0].precededBy).toBe(
      "Abbasid Fragmentation, Ziyarid Dynasty",
    );
  });

  it("maps regions in the caller-provided order", () => {
    expect(
      mapRegions([
        {
          description: null,
          id: 1,
          slug: "first",
          sort_order: 0,
          title: "First",
        },
        {
          description: "Secondary region",
          id: 2,
          slug: "second",
          sort_order: 1,
          title: "Second",
        },
      ]),
    ).toEqual([
      { title: "First", desc: "" },
      { title: "Second", desc: "Secondary region" },
    ]);
  });
});
