import type { CrmTagChoice } from '@/types/crm/data';

/** A field as object settings show and edit it. */
export interface FieldDefinition {
  id: string;
  key: string;
  label: string;
  type: string;
  kind: string;
  unique: boolean;
  required: boolean;
  options?: string | null;
  relationCardinality?: string | null;
  relatedObjectKey?: string | null;
  defaultCurrencyCode?: string | null;
  defaultValue?: string | null;
  /** What fills the field; members can edit it when `manual` is among them. */
  dataSources: string[];
  multiple: boolean;
  hasPrimary: boolean;
  tagGroupId?: string | null;
  defaultTagIds: string[];
}

export interface ObjectDefinition {
  id: string;
  key: string;
  label: string;
  pluralLabel: string;
  kind: string;
  description?: string | null;
  fields: FieldDefinition[];
}

/** One row of the options editor. The id stays the same while the label is typed. */
export interface FieldOptionRow {
  id: string;
  label: string;
  /** What records store for a saved option; new options get theirs when saving. */
  value?: string;
}

export interface FieldFormValues {
  name: string;
  type: string;
  required: boolean;
  unique: boolean;
  options: FieldOptionRow[];
  relatedObjectKey: string;
  relationCardinality: string;
  currencyCode: string;
  multiple: boolean;
  hasPrimary: boolean;
  tagGroupId: string;
  /** Take tags outside the group off records; they keep them otherwise. */
  removeTagsOutsideGroup: boolean;
  /** Default of the types that hold one plain value, as its input shows it. */
  defaultValue: string;
  /** Ids of the default options of a select field. */
  defaultOptionIds: string[];
  defaultTags: CrmTagChoice[];
}

export interface FieldFormErrors {
  name?: string;
  options?: string;
  /** Errors of single options, by row id. */
  optionLabels: Record<string, string>;
  relatedObjectKey?: string;
  defaultValue?: string;
}
