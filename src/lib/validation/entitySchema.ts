import { z } from "zod";

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const entityTypes = [
  "power",
  "ruler",
  "prophet",
  "sufi",
  "jurist",
  "hadith",
  "battle",
] as const;
const publishStatuses = ["draft", "in_review", "published", "archived"] as const;
const relationTypes = [
  "succeeded_by",
  "vassal_of",
  "conquered_by",
  "allied_with",
  "rival_of",
] as const;

const yearField = z.number().int();

const regionSchema = z.union([
  z.string().trim().min(1),
  z.object({
    id: z.union([z.string(), z.number()]).optional(),
    slug: z.string().optional(),
    title: z.string().optional(),
    name: z.string().optional(),
    is_primary: z.boolean().optional(),
    sub_area: z.string().nullable().optional(),
  }).passthrough(),
]);

const reignSchema = z.object({
  name: z.string().optional(),
  start_year: yearField.optional(),
  end_year: yearField.optional(),
  start: yearField.optional(),
  end: yearField.optional(),
  phase: z.string().optional(),
}).passthrough();

const relationSchema = z.object({
  type: z.enum(relationTypes),
  from_id: z.string().nullable().optional(),
  from_label: z.string().nullable().optional(),
  to_id: z.string().nullable().optional(),
  to_label: z.string().nullable().optional(),
}).passthrough();

const keyBattleSchema = z.object({
  battle_id: z.string().optional(),
  id: z.string().optional(),
  slug: z.string().optional(),
  name: z.string().optional(),
  year: yearField.optional(),
  battle_year: yearField.optional(),
  impact: z.string().optional(),
}).passthrough();

const entityFieldsSchema = z.object({
  id: z.string().optional(),
  slug: z.string(),
  name: z.string(),
  type: z.enum(entityTypes),
  status: z.enum(publishStatuses).optional().default("draft"),
  start_year: yearField.optional(),
  end_year: yearField.optional(),
  start: yearField.optional(),
  end: yearField.optional(),
  pinnacle_start: yearField.nullable().optional(),
  pinnacle_end: yearField.nullable().optional(),
  pinnacleStart: yearField.nullable().optional(),
  pinnacleEnd: yearField.nullable().optional(),
  summary: z.string().optional(),
  desc: z.string().optional(),
  region: z.string().optional(),
  regions: z.array(regionSchema).optional(),
  reigns: z.array(reignSchema).optional(),
  rulers: z.array(reignSchema).optional(),
  relations: z.array(relationSchema).optional(),
  key_battles: z.array(keyBattleSchema).optional(),
  precededBy: z.string().optional(),
  supersededBy: z.string().optional(),
});

type EntityFields = z.infer<typeof entityFieldsSchema>;

interface ValidationIssue {
  path: string;
  message: string;
}

export interface RelatedEntityTimeline {
  id?: string;
  slug?: string;
  name?: string;
  start_year?: number;
  end_year?: number;
  start?: number;
  end?: number;
}

export interface EntityValidationResult {
  errors: string[];
  warnings: string[];
}

function yearValue(
  snakeCase: number | null | undefined,
  camelCase: number | null | undefined,
): number | undefined {
  return snakeCase ?? camelCase ?? undefined;
}

function startYear(entity: EntityFields): number | undefined {
  return yearValue(entity.start_year, entity.start);
}

function endYear(entity: EntityFields): number | undefined {
  return yearValue(entity.end_year, entity.end);
}

function pinnacleStart(entity: EntityFields): number | undefined {
  return yearValue(entity.pinnacle_start, entity.pinnacleStart);
}

function pinnacleEnd(entity: EntityFields): number | undefined {
  return yearValue(entity.pinnacle_end, entity.pinnacleEnd);
}

function collectSemanticIssues(entity: EntityFields): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const start = startYear(entity);
  const end = endYear(entity);
  const peakStart = pinnacleStart(entity);
  const peakEnd = pinnacleEnd(entity);
  const summary = entity.summary ?? entity.desc;

  if (!slugPattern.test(entity.slug)) {
    issues.push({
      path: "slug",
      message: "Slug must use lowercase letters, numbers, and single hyphens.",
    });
  }
  if (!entity.name.trim()) {
    issues.push({ path: "name", message: "Name is required." });
  }
  if (start === undefined) {
    issues.push({ path: "start_year", message: "Start year is required." });
  }
  if (end === undefined) {
    issues.push({ path: "end_year", message: "End year is required." });
  }
  if (start !== undefined && end !== undefined && start > end) {
    issues.push({
      path: "start_year",
      message: "Start year must not be after end year.",
    });
  }

  if (!summary?.trim()) {
    issues.push({
      path: "summary",
      message: "A one-sentence summary is required.",
    });
  } else if (
    (summary.trim().match(/[.!?](?:["')\]]*)?(?=\s|$)/g) ?? []).length > 1
  ) {
    issues.push({
      path: "summary",
      message: "Summary must be one sentence.",
    });
  }

  const hasPeakStart = peakStart !== undefined;
  const hasPeakEnd = peakEnd !== undefined;
  if (hasPeakStart !== hasPeakEnd) {
    issues.push({
      path: "pinnacle_start",
      message: "Peak years must be set together or not at all.",
    });
  }

  if (
    entity.type === "power"
    && entity.status === "published"
    && (!hasPeakStart || !hasPeakEnd)
  ) {
    issues.push({
      path: "pinnacle_start",
      message: "Published powers require both peak years.",
    });
  }

  if (hasPeakStart && hasPeakEnd && start !== undefined && end !== undefined) {
    if (start > peakStart || peakStart > peakEnd || peakEnd > end) {
      issues.push({
        path: "pinnacle_start",
        message: "Peak years must satisfy start_year <= pinnacle_start <= pinnacle_end <= end_year.",
      });
    }
  }

  for (const [index, reign] of (entity.reigns ?? entity.rulers ?? []).entries()) {
    const years = periodYears(reign);
    if (!reign.name?.trim()) {
      issues.push({
        path: `reigns.${index}.name`,
        message: "Reign name is required.",
      });
    }
    if (years.start === undefined || years.end === undefined) {
      issues.push({
        path: `reigns.${index}`,
        message: "Reign start and end years are required.",
      });
    } else if (years.start > years.end) {
      issues.push({
        path: `reigns.${index}`,
        message: "Reign start year must not be after its end year.",
      });
    }
    if (!reign.phase?.trim()) {
      issues.push({
        path: `reigns.${index}.phase`,
        message: "Reign phase is required.",
      });
    }
  }

  for (const [index, relation] of (entity.relations ?? []).entries()) {
    if (!relation.to_id?.trim() && !relation.to_label?.trim()) {
      issues.push({
        path: `relations.${index}`,
        message: "Choose an existing target or enter a target label.",
      });
    }
  }

  for (const [index, battle] of (entity.key_battles ?? []).entries()) {
    const hasBattleReference = Boolean(
      battle.battle_id?.trim()
      || battle.id?.trim()
      || battle.slug?.trim()
      || (battle.name?.trim()
        && (battle.year !== undefined || battle.battle_year !== undefined)),
    );
    if (!hasBattleReference) {
      issues.push({
        path: `key_battles.${index}`,
        message: "Choose an existing battle entity.",
      });
    }
    if (!battle.impact?.trim()) {
      issues.push({
        path: `key_battles.${index}.impact`,
        message: "Key battle impact is required.",
      });
    }
  }

  return issues;
}

export const entitySchema = entityFieldsSchema.superRefine((entity, context) => {
  for (const issue of collectSemanticIssues(entity)) {
    context.addIssue({
      code: "custom",
      path: issue.path ? [issue.path] : [],
      message: issue.message,
    });
  }
});

function formatIssue(issue: z.ZodIssue): string {
  const path = issue.path.join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

function periodYears(period: z.infer<typeof reignSchema>) {
  return {
    start: period.start_year ?? period.start,
    end: period.end_year ?? period.end,
  };
}

function hasRegion(entity: EntityFields): boolean {
  if (entity.region?.trim()) return true;
  return (entity.regions ?? []).some((region) => {
    if (typeof region === "string") return Boolean(region.trim());
    return Boolean(
      (typeof region.id === "number" && Number.isFinite(region.id))
      || (typeof region.id === "string" && region.id.trim())
      || region.slug?.trim()
      || region.title?.trim()
      || region.name?.trim(),
    );
  });
}

function relatedEntity(
  id: string | null | undefined,
  label: string | null | undefined,
  candidates: readonly RelatedEntityTimeline[],
): RelatedEntityTimeline | undefined {
  if (id) {
    const byId = candidates.find(
      (candidate) => candidate.id === id || candidate.slug === id,
    );
    if (byId) return byId;
  }

  if (label) {
    return candidates.find(
      (candidate) => candidate.name === label || candidate.slug === label,
    );
  }
  return undefined;
}

function relatedStart(entity: RelatedEntityTimeline): number | undefined {
  return entity.start_year ?? entity.start;
}

function relatedEnd(entity: RelatedEntityTimeline): number | undefined {
  return entity.end_year ?? entity.end;
}

function isCurrentEntity(
  id: string | null | undefined,
  label: string | null | undefined,
  entity: EntityFields,
): boolean {
  return Boolean(
    (id && (id === entity.id || id === entity.slug))
    || (label && (label === entity.name || label === entity.slug)),
  );
}

function successionWarning(
  predecessorEnd: number | undefined,
  successorStart: number | undefined,
): boolean {
  return predecessorEnd !== undefined
    && successorStart !== undefined
    && predecessorEnd - successorStart > 20;
}

function collectWarnings(
  entity: EntityFields,
  relatedEntities: readonly RelatedEntityTimeline[],
): string[] {
  const warnings: string[] = [];
  const start = startYear(entity);
  const end = endYear(entity);

  if (entity.status === "published" && !hasRegion(entity)) {
    warnings.push("Published entities should have at least one region.");
  }

  const reigns = entity.reigns ?? entity.rulers ?? [];
  const datedReigns = reigns.map((reign, index) => {
    const years = periodYears(reign);
    if (
      start !== undefined
      && end !== undefined
      && years.start !== undefined
      && years.end !== undefined
      && (years.start < start || years.end > end)
    ) {
      warnings.push(
        `${reign.name?.trim() || `Reign ${index + 1}`} falls outside the entity lifespan.`,
      );
    }
    return { index, name: reign.name?.trim(), ...years };
  });

  for (let left = 0; left < datedReigns.length; left += 1) {
    const first = datedReigns[left];
    if (first.start === undefined || first.end === undefined || first.start > first.end) {
      continue;
    }

    for (let right = left + 1; right < datedReigns.length; right += 1) {
      const second = datedReigns[right];
      if (second.start === undefined || second.end === undefined || second.start > second.end) {
        continue;
      }

      const overlapYears = Math.min(first.end, second.end)
        - Math.max(first.start, second.start)
        + 1;
      if (overlapYears > 1) {
        warnings.push(
          `${first.name || `Reign ${first.index + 1}`} and ${second.name || `Reign ${second.index + 1}`} overlap by more than one year.`,
        );
      }
    }
  }

  for (const relation of entity.relations ?? []) {
    if (relation.type !== "succeeded_by") continue;

    const currentIsPredecessor = isCurrentEntity(
      relation.from_id,
      relation.from_label,
      entity,
    ) || (!relation.from_id && !relation.from_label && !isCurrentEntity(
      relation.to_id,
      relation.to_label,
      entity,
    ));
    const currentIsSuccessor = isCurrentEntity(
      relation.to_id,
      relation.to_label,
      entity,
    );

    if (currentIsPredecessor && !currentIsSuccessor) {
      const successor = relatedEntity(
        relation.to_id,
        relation.to_label,
        relatedEntities,
      );
      const successorYear = successor ? relatedStart(successor) : undefined;
      if (successionWarning(end, successorYear)) {
        warnings.push(
          `Successor ${successor?.name ?? relation.to_label ?? relation.to_id} started more than 20 years before this entity ended.`,
        );
      }
    } else if (currentIsSuccessor) {
      const predecessor = relatedEntity(
        relation.from_id,
        relation.from_label,
        relatedEntities,
      );
      const predecessorYear = predecessor ? relatedEnd(predecessor) : undefined;
      if (successionWarning(predecessorYear, start)) {
        warnings.push(
          `Predecessor ${predecessor?.name ?? relation.from_label ?? relation.from_id} ended more than 20 years after this entity started.`,
        );
      }
    }
  }

  for (const predecessor of relatedEntities) {
    if (
      entity.supersededBy
      && (predecessor.name === entity.supersededBy || predecessor.slug === entity.supersededBy)
      && successionWarning(end, relatedStart(predecessor))
    ) {
      warnings.push(
        `Successor ${predecessor.name ?? predecessor.slug} started more than 20 years before this entity ended.`,
      );
    }

    if (
      entity.precededBy
      && (predecessor.name === entity.precededBy || predecessor.slug === entity.precededBy)
      && successionWarning(relatedEnd(predecessor), start)
    ) {
      warnings.push(
        `Predecessor ${predecessor.name ?? predecessor.slug} ended more than 20 years after this entity started.`,
      );
    }
  }

  return warnings;
}

export function validateEntity(
  input: unknown,
  relatedEntities: readonly RelatedEntityTimeline[] = [],
): EntityValidationResult {
  const parsed = entityFieldsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      errors: parsed.error.issues.map(formatIssue),
      warnings: [],
    };
  }

  return {
    errors: collectSemanticIssues(parsed.data).map(
      (issue) => `${issue.path}: ${issue.message}`,
    ),
    warnings: collectWarnings(parsed.data, relatedEntities),
  };
}
