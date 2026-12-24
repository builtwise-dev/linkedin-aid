import { computed, type Ref } from 'vue';
import { useSnackbar } from '@/composables/useSnackbar';
import { useCrmTagGroups, useCrmTags } from '@/composables/crm/useCrmTags';
import type { CrmFieldValue, CrmTag, CrmTagGroup, CrmTagsFieldValue } from '@/types/crm/data';
import {
  fieldKind,
  formatFieldValue,
  MANUAL_FIELDS,
  type CrmViewField,
  type CrmViewRecord,
} from '@/composables/crm/crmViewQuery';
import {
  useCrmObjectDefinition,
  type CrmFieldDefinition,
} from '@/composables/crm/useCrmObjectDefinition';
import { useCrmWorkspaceMembers } from '@/composables/crm/useCrmWorkspaceMembers';

/** A record of a standard object, with the values of its custom and tags fields. */
export interface CrmObjectRecord {
  id: string;
  /** Properties edited by hand; only objects that LinkedIn saves fill have them. */
  manualProperties?: string[];
  customFieldValues?: CrmFieldValue[];
  tagValues?: CrmTagsFieldValue[];
}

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

/** The record property that holds a field's value. */
function propertyOf(field: CrmFieldDefinition) {
  return field.recordProperty ?? field.key;
}

/** Reads a standard value from its property, in the shape views use for the field's type. */
function propertyValue(value: unknown, type: string): unknown {
  if (value === null || value === undefined || value === '') return null;

  switch (type) {
    case 'currency':
    case 'number':
      // Decimal amounts arrive as text.
      return Number(value);
    case 'date':
      // Dates are stored at midnight UTC; keep only the calendar day.
      return String(value).slice(0, 10);
    default:
      return value;
  }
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
  /** Values the record has no property for, such as names of linked records, by field key. */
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
  /** Drops a manual edit in favor of the LinkedIn value; resolves to what changed. */
  resetField?: (recordId: string, fieldKey: string) => Promise<Partial<T> | undefined>;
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
  const {
    workspaceId,
    query: definitionsQuery,
    definition,
  } = useCrmObjectDefinition(options.objectKey);
  const { notifyError, notifySuccess, errorText } = useSnackbar();

  const objectId = computed(() => definition.value?.id ?? '');
  const recordLabel = computed(() => definition.value?.label ?? '');
  const objectFields = computed(() => definition.value?.fields ?? []);

  // The API decides what the object's default view shows and how.
  const defaultLayout = computed<'table' | 'board'>(() =>
    definition.value?.defaultLayout === 'board' ? 'board' : 'table',
  );
  const defaultGroupBy = computed(() => definition.value?.defaultGroupBy ?? '');
  const defaultVisibleFields = computed(() => definition.value?.defaultVisibleFields ?? []);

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

  // Owners are stored by ID, so member fields offer the workspace's members as options.
  const hasMemberFields = computed(() =>
    objectFields.value.some((field) => field.type === 'workspace_member' && field.editable),
  );
  const members = useCrmWorkspaceMembers(workspaceId, hasMemberFields);

  const memberOptions = computed(() =>
    JSON.stringify(
      members.value.map((member) => ({
        label: member.displayName || member.email,
        value: member.userId,
      })),
    ),
  );

  function toViewField(field: CrmFieldDefinition, tagContext?: TagContext): CrmViewField {
    const isTags = field.type === 'tags';

    const viewField: CrmViewField = {
      id: field.id,
      key: field.key,
      label: field.label,
      type: field.type,
      options: field.options,
      readonly: !field.editable,
      required: Boolean(field.required),
      relatedObjectKey: field.relatedObjectKey,
      ...(field.type === 'workspace_member' &&
        field.editable && { type: 'single_select', options: memberOptions.value }),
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

    const propertyFields = objectFields.value.filter((field) => field.recordProperty);

    return options.records.value.map((record) => {
      const propertyValues = Object.fromEntries(
        propertyFields.map((field) => [
          field.key,
          propertyValue(record[propertyOf(field) as keyof T], field.type),
        ]),
      );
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
        ...propertyValues,
        ...tagValues,
        recordId: record.id,
        [MANUAL_FIELDS]: propertyFields
          .filter((field) => record.manualProperties?.includes(propertyOf(field)))
          .map((field) => field.key),
        ...options.toRecord(record),
      } as CrmViewRecord;
    });
  });

  /**
   * The record as the API will return it after `field` is set to `value`, so
   * views show the change before the server answers. The server's reply replaces it.
   */
  function optimisticRecord(record: T, field: CrmFieldDefinition, value: unknown): T | undefined {
    if (field.storedAsValue) {
      const others = (record.customFieldValues ?? []).filter((item) => item.fieldKey !== field.key);
      return { ...record, customFieldValues: [...others, customValueFor(field, value)] };
    }

    if (options.optimisticStandardRecord) {
      const adjusted = options.optimisticStandardRecord(record, field.key, value);
      if (adjusted) return adjusted;
    }

    const property = propertyOf(field) as keyof T;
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

    // Statuses and stages always hold a value; other selects are plain choices.
    if (viewField.required && fieldKind(viewField) === 'select') {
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

  async function resetField(recordId: string, fieldKey: string) {
    const field = objectFields.value.find((item) => item.key === fieldKey);
    const record = options.records.value.find((item) => item.id === recordId);
    if (!field || !record || !options.resetField) return;

    const property = propertyOf(field) as keyof T;
    const before = JSON.stringify(record[property]);

    try {
      const updated = await options.resetField(recordId, fieldKey);
      const isRestored = JSON.stringify(updated?.[property]) !== before;

      notifySuccess(
        isRestored
          ? `${field.label} of ${options.recordName(record)} reset to LinkedIn.`
          : `${field.label} of ${options.recordName(record)} follows LinkedIn again from the next save.`,
      );
    } catch (caught) {
      notifyError(errorText(caught, `Could not reset ${field.label.toLocaleLowerCase()}.`));
    }
  }

  return {
    workspaceId,
    objectId,
    recordLabel,
    objectFields,
    defaultLayout,
    defaultGroupBy,
    defaultVisibleFields,
    viewFields,
    viewRecords,
    loading,
    error,
    retry,
    updateField,
    resetField,
  };
}
