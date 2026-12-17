import type { CrmTagChoice } from '@/types/crm/data';

export interface CrmTagChoiceConflict {
  name: string;
  /** The group of the existing tag, or null when it has none. */
  groupId: string | null;
}

export function sameTagName(left: string, right: string): boolean {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

/**
 * Tag names are unique in a workspace, so a new name can't be created when a
 * tag with that name already exists outside the field's group.
 */
export function tagChoiceConflicts(
  choices: CrmTagChoice[],
  tags: { name: string; groupId?: string | null }[],
): CrmTagChoiceConflict[] {
  return choices.flatMap((choice) => {
    if (!('name' in choice)) return [];

    const existing = tags.find((tag) => sameTagName(tag.name, choice.name));
    return existing ? [{ name: choice.name, groupId: existing.groupId ?? null }] : [];
  });
}
