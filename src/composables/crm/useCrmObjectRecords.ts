import { computed, type Ref } from 'vue';
import { gql, type DocumentNode } from '@apollo/client';
import { useQuery } from '@vue/apollo-composable';
import definitionsSource from '@/graphql/operations/crm-object-definitions.graphql?raw';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmTagGroups, useCrmTags } from '@/composables/crm/useCrmTags';
import type { CrmFieldValue, CrmTag, CrmTagGroup, CrmTagsFieldValue } from '@/types/crm/data';
import {
  fieldKind,
  formatFieldValue,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import { useCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

export interface CrmFieldDefinition {
  id: string;
  key: string;
  label: string;
  type: string;
  kind?: string | null;
  required?: boolean | null;
  options?: string | null;
  tagGroupId?: string | null;
}

interface CrmObjectDefinitionsResult {
  crmObjectDefinitions: Array<{
    id: string;
    key: string;
    defaultLayout?: string | null;
    defaultGroupBy?: string | null;
    fields: CrmFieldDefinition[];
  }>;
}

/** A record of a standard object, with the values of its custom and tags fields. */
export interface CrmObjectRecord {
  id: string;
  customFieldValues?: CrmFieldValue[];
  tagValues?: CrmTagsFieldValue[];
}

const definitionsDocument = gql(definitionsSource) as DocumentNode;

// Custom field types the API can store; mirrors `isCustomFieldTypeSupported`.
const CUSTOM_VALUE_TYPES = new Set([
  'text',
  'multiline_text',
  'location',
  'phone',
  'email',
  'url',
  'urn',
  'single_select',
  'number',
  'currency',
  'checkbox',
  'date',
  'date_time',
  'multi_select',
  'email_addresses',
  'phone_numbers',
]);

const LIST_TYPES = new Set(['multi_select', 'email_addresses', 'phone_numbers']);

/** Reads a custom value from the column that matches the field's type. */
function customFieldValue(value: CrmFieldValue, type: string | undefined): unknown {
  switch (type) {
    case 'number':
    case 'currency':
      return value.numberValue ?? null;
    case 'checkbox':
      return value.booleanValue ?? null;
    case 'date':
      // Dates are stored at midnight UTC; keep only the calendar day.
      return value.dateValue?.slice(0, 10) ?? null;
    case 'date_time':
      return value.dateValue ?? null;
    case 'multi_select':
    case 'email_addresses':
    case 'phone_numbers':
      return value.listValue;
    default:
      return value.textValue ?? null;
  }
}

/** Builds the custom value row the API would store for `value`, keyed by the field's type. */
function customValueFor(field: CrmFieldDefinition, value: unknown): CrmFieldValue {
  // Apollo needs the type name to write the row into its cache.
  const row: CrmFieldValue & { __typename: string } = {
    __typename: 'CrmFieldValueRecord',
    fieldId: field.id,
    fieldKey: field.key,
    textValue: null,
    numberValue: null,
    booleanValue: null,
    dateValue: null,
    listValue: [],
  };

  if (value === null || value === undefined || value === '') return row;

  switch (field.type) {
    case 'number':
    case 'currency':
      return { ...row, numberValue: Number(value) };
    case 'checkbox':
      return { ...row, booleanValue: Boolean(value) };
    case 'date':
    case 'date_time':
      return { ...row, dateValue: String(value) };
    default:
      return LIST_TYPES.has(field.type)
        ? { ...row, listValue: Array.isArray(value) ? value.map(String) : [] }
        : { ...row, textValue: String(value) };
  }
}

/** Calendar day of a date the API returns at midnight UTC. */
export function calendarDay(value?: string | null) {
  return value ? value.slice(0, 10) : null;
}

interface TagContext {
  tags: CrmTag[];
  groups: CrmTagGroup[];
}

export interface CrmObjectRecordsOptions<T extends CrmObjectRecord> {
  /** Key of the object definition, such as `people` or `companies`. */
  objectKey: string;
  records: Ref<T[]>;
  recordsLoading: Ref<boolean>;
  recordsError: Ref<Error | null | undefined>;
  refetchRecords: () => unknown;
  /**
   * Standard fields stored in their own column that can be edited from a
   * view. Mirrors the API's column map for the object.
   */
  editableKeys: Set<string>;
  /** Standard fields that always hold a value, so they cannot be cleared. */
  requiredKeys?: string[];
  /** View field keys whose record property has a different name. */
  properties?: Record<string, keyof T & string>;
  /** Maps a record onto the keys of its object definition's standard fields. */
  toRecord: (record: T) => CrmViewRecord;
  /** Adjusts a view field, such as giving it options that depend on the record set. */
  adjustField?: (field: CrmViewField) => CrmViewField;
  /** Name of the record in messages. */
  recordName: (record: T) => string;
  /**
   * Saves `value` (JSON-encoded, `null` clears) and resolves once the server
   * answered. `optimistic` is the record as the server will return it.
   */
  saveField: (
    recordId: string,
    fieldKey: string,
    value: string | null,
    optimistic?: T,
  ) => Promise<unknown>;
  /**
   * The record as the API will return it after a standard field changed,
   * when the generic copy of the value onto its property is not enough.
   */
  optimisticStandardRecord?: (record: T, fieldKey: string, value: unknown) => T | undefined;
}

/**
 * Loads the definition of a standard object and maps its records onto view
 * records with their custom and tags field values, so `CrmObjectViews` can
 * show, filter and edit them. People, Companies and Deals all use it.
 */
export function useCrmObjectRecords<T extends CrmObjectRecord>(
  options: CrmObjectRecordsOptions<T>,
) {
  const { workspaceId } = useCrmWorkspaceRoute();
  const { notifyError, notifySuccess, errorText } = useSnackbar();

  // The definitions change rarely, so cached ones render at once while a fresh copy loads.
  const definitionsQuery = useQuery<CrmObjectDefinitionsResult, { workspaceId: string }>(
    definitionsDocument,
    {
      variables: computed(() => ({ workspaceId: workspaceId.value ?? '' })),
      fetchPolicy: 'cache-and-network',
      enabled: computed(() => Boolean(workspaceId.value)),
    },
  );

  const definition = computed(() =>
    definitionsQuery.result.value?.crmObjectDefinitions.find(
      (item) => item.key === options.objectKey,
    ),
  );

  const objectId = computed(() => definition.value?.id ?? '');
  const objectFields = computed(() => definition.value?.fields ?? []);

  // The API decides how the object's default view lays out records.
  const defaultLayout = computed<'table' | 'board'>(() =>
    definition.value?.defaultLayout === 'board' ? 'board' : 'table',
  );
  const defaultGroupBy = computed(() => definition.value?.defaultGroupBy ?? '');

  // Records are typed and shown through their fields, so the list waits for both.
  const fieldsReady = computed(() => Boolean(definitionsQuery.result.value));

  const loading = computed(
    () => options.recordsLoading.value || (!fieldsReady.value && !definitionsQuery.error.value),
  );

  const error = computed(() => options.recordsError.value ?? definitionsQuery.error.value ?? null);

  function retry() {
    if (options.recordsError.value) void options.refetchRecords();
    if (definitionsQuery.error.value) void definitionsQuery.refetch();
  }

  const hasTagsFields = computed(() => objectFields.value.some((field) => field.type === 'tags'));
  const tagsQuery = useCrmTags({ enabled: hasTagsFields });
  const tagGroupsQuery = useCrmTagGroups({ enabled: hasTagsFields });

  function isEditable(field: CrmFieldDefinition) {
    if (options.editableKeys.has(field.key) || field.type === 'tags') return true;
    return field.kind === 'custom' && CUSTOM_VALUE_TYPES.has(field.type);
  }

  function toViewField(field: CrmFieldDefinition, tagContext?: TagContext): CrmViewField {
    const isTags = field.type === 'tags';

    const viewField: CrmViewField = {
      id: field.id,
      key: field.key,
      label: field.label,
      type: field.type,
      options: field.options,
      readonly: !isEditable(field),
      required: Boolean(options.requiredKeys?.includes(field.key)) || Boolean(field.required),
      ...(isTags && {
        tagGroupId: field.tagGroupId ?? null,
        tagGroupName:
          tagContext?.groups.find((group) => group.id === field.tagGroupId)?.name ?? null,
        tags: tagContext?.tags ?? [],
      }),
    };

    return options.adjustField?.(viewField) ?? viewField;
  }

  const viewFields = computed(() =>
    objectFields.value.map((field) =>
      toViewField(field, { tags: tagsQuery.records.value, groups: tagGroupsQuery.records.value }),
    ),
  );

  const viewRecords = computed(() => {
    if (!fieldsReady.value) return [];

    const fieldTypes = new Map(objectFields.value.map((field) => [field.key, field.type]));
    const tagNames = new Map(tagsQuery.records.value.map((tag) => [tag.id, tag.name]));

    return options.records.value.map((record) => {
      const customValues = Object.fromEntries(
        (record.customFieldValues ?? []).map((value) => [
          value.fieldKey,
          customFieldValue(value, fieldTypes.get(value.fieldKey)),
        ]),
      );
      // Tag names are unique in a workspace, so views search, sort and filter by them.
      const tagValues = Object.fromEntries(
        (record.tagValues ?? []).map((value) => [
          value.fieldKey,
          value.tagIds.flatMap((tagId) => tagNames.get(tagId) ?? []),
        ]),
      );

      return {
        // Custom field keys never match standard ones: field keys are unique per object.
        ...customValues,
        ...record,
        ...tagValues,
        recordId: record.id,
        ...options.toRecord(record),
      } as CrmViewRecord;
    });
  });

  /**
   * The record as the API will return it after `field` is set to `value`, so
   * views show the change before the server answers. The server's reply replaces it.
   */
  function optimisticRecord(record: T, field: CrmFieldDefinition, value: unknown): T | undefined {
    if (field.kind === 'custom') {
      const others = (record.customFieldValues ?? []).filter((item) => item.fieldKey !== field.key);
      return { ...record, customFieldValues: [...others, customValueFor(field, value)] };
    }

    if (options.optimisticStandardRecord) {
      const adjusted = options.optimisticStandardRecord(record, field.key, value);
      if (adjusted) return adjusted;
    }

    const property = (options.properties?.[field.key] ?? field.key) as keyof T;
    const isList = Array.isArray(record[property]);

    return { ...record, [property]: value ?? (isList ? [] : null) };
  }

  const run = async (action: () => Promise<unknown>, failure: string, success?: string) => {
    try {
      await action();
      if (success) notifySuccess(success);
    } catch (caught) {
      notifyError(errorText(caught, failure));
    }
  };

  function updateSuccessText(record: T, field: CrmFieldDefinition, value: unknown) {
    const name = options.recordName(record);
    const viewField = toViewField(field);

    if (fieldKind(viewField) === 'select' && value !== null && value !== undefined) {
      return `${name} moved to ${formatFieldValue(value, viewField)}.`;
    }

    return `${field.label} updated for ${name}.`;
  }

  // Each mutation returns the whole record, so Apollo's cache updates every view in place:
  // no refetch, and the optimistic copy is rolled back on its own if the save fails.
  function updateField(recordId: string, fieldKey: string, value: unknown) {
    const field = objectFields.value.find((item) => item.key === fieldKey);
    const record = options.records.value.find((item) => item.id === recordId);
    if (!field || !record) return Promise.resolve();

    const encoded = value === undefined || value === null ? null : JSON.stringify(value);
    const failure = `Could not update ${field.label.toLocaleLowerCase()}.`;

    // A tags value can create tags, so it waits for the server and then
    // reloads the tags to show their names and counts.
    if (field.type === 'tags') {
      return run(
        async () => {
          await options.saveField(recordId, fieldKey, encoded);
          await tagsQuery.refetch();
        },
        failure,
        `${field.label} updated for ${options.recordName(record)}.`,
      );
    }

    return run(
      () => options.saveField(recordId, fieldKey, encoded, optimisticRecord(record, field, value)),
      failure,
      updateSuccessText(record, field, value),
    );
  }

  return {
    workspaceId,
    objectId,
    objectFields,
    defaultLayout,
    defaultGroupBy,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
  };
}
