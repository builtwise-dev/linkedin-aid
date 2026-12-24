import { fieldOptions } from '@/composables/crm/crmViewQuery';
import { toLocalDateTime } from '@/helpers/date-helper';
import { getExternalHref } from '@/helpers/url-helpers';
import type {
  FieldDefinition,
  FieldFormErrors,
  FieldFormValues,
  FieldOptionRow,
  ObjectDefinition,
} from '@/types/crm/object-settings';

// The limits and formats below follow the API, so mistakes show before saving.

const MAX_NAME_LENGTH = 100;
const MAX_KEY_LENGTH = 64;
const MAX_OPTION_LENGTH = 100;
const MAX_SERIALIZED_LENGTH = 5000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DECIMAL = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;
const PHONE = /^\+?[\d\s().-]+((x|ext\.?)\s*\d+)?$/i;

const MAX_DEFAULT_LENGTH: Record<string, number> = {
  text: 1000,
  multiline_text: MAX_SERIALIZED_LENGTH,
  location: 300,
  phone: 50,
  email: 320,
  url: 2048,
};

const LIST_TYPES = ['email_addresses', 'phone_numbers'];

const TYPES_WITHOUT_DEFAULT = ['relationship', 'image', ...LIST_TYPES];

const UNIQUE_TYPES = [
  'text',
  'number',
  'email',
  'phone',
  'url',
  'date',
  'date_time',
  ...LIST_TYPES,
];

export const isSelectType = (type: string) => type === 'single_select' || type === 'multi_select';

export const isContactListType = (type: string) => LIST_TYPES.includes(type);

const supportsDefault = (type: string) => !TYPES_WITHOUT_DEFAULT.includes(type);

export const supportsUnique = (type: string) => UNIQUE_TYPES.includes(type);

/** Records can't share a unique value, so a unique field has no default. */
export const hasDefault = ({ type, unique }: Pick<FieldFormValues, 'type' | 'unique'>) =>
  supportsDefault(type) && !unique;

/** An unchecked checkbox is a value too, so requiring one has no meaning. */
export const supportsRequired = (type: string) => type !== 'checkbox';

/** Predefined fields are fixed, except for the group and default tags of a tags field. */
export const canEditField = (field: FieldDefinition) =>
  field.kind === 'custom' || field.type === 'tags';

export function createOptionRow(label = ''): FieldOptionRow {
  return { id: crypto.randomUUID(), label };
}

/** A key as the API writes it: lowercase Latin letters, digits and underscores. */
function toKey(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

/** `base`, or `base_2`, `base_3` and so on when it is used. */
function uniqueKey(base: string, used: Set<string>) {
  let key = base;
  for (let index = 2; used.has(key); index += 1) key = `${base}_${index}`;
  return key;
}

const comparable = (text: string) => text.trim().toLocaleLowerCase();

const filledOptions = (form: FieldFormValues) => form.options.filter((row) => row.label.trim());

export function emptyFieldForm(): FieldFormValues {
  return {
    name: '',
    type: 'text',
    dataSource: 'manual',
    required: false,
    unique: false,
    options: [createOptionRow()],
    relatedObjectKey: '',
    relationCardinality: 'many_to_one',
    currencyCode: 'USD',
    multiple: false,
    hasPrimary: true,
    tagGroupId: '',
    removeTagsOutsideGroup: false,
    defaultValue: '',
    defaultOptionIds: [],
    defaultTags: [],
  };
}

function defaultOptionValues(field: FieldDefinition): string[] {
  if (!field.defaultValue) return [];
  if (field.type !== 'multi_select') return [field.defaultValue];

  try {
    const values = JSON.parse(field.defaultValue) as unknown;
    return Array.isArray(values) ? values.map(String) : [];
  } catch {
    return [];
  }
}

export function fieldFormFrom(field: FieldDefinition): FieldFormValues {
  const isSelect = isSelectType(field.type);

  return {
    ...emptyFieldForm(),
    name: field.label,
    type: field.type,
    dataSource: field.dataSource,
    required: field.required,
    unique: field.unique,
    // Values identify saved options, so the default can refer to them by row id.
    options: fieldOptions(field).map(({ title, value }) => ({ id: value, label: title, value })),
    relatedObjectKey: field.relatedObjectKey ?? '',
    relationCardinality: field.relationCardinality ?? '',
    currencyCode: field.defaultCurrencyCode ?? '',
    multiple: field.multiple,
    hasPrimary: field.hasPrimary,
    tagGroupId: field.tagGroupId ?? '',
    defaultValue: isSelect
      ? ''
      : field.type === 'date_time'
        ? toLocalDateTime(field.defaultValue)
        : (field.defaultValue ?? ''),
    defaultOptionIds: isSelect ? defaultOptionValues(field) : [],
    defaultTags: field.defaultTagIds.map((id) => ({ id })),
  };
}

function validateName(name: string, fields: FieldDefinition[]) {
  if (!name.trim()) return 'Enter a field name.';
  if (name.trim().length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;

  return fields.some((field) => comparable(field.label) === comparable(name))
    ? 'This object already has a field with this name.'
    : undefined;
}

function validateOptionLabels(options: FieldOptionRow[]) {
  const errors: Record<string, string> = {};
  const seen = new Set<string>();

  for (const { id, label } of options) {
    const name = comparable(label);
    if (!name) continue;

    if (seen.has(name)) errors[id] = 'This option is already in the list.';
    else if (label.trim().length > MAX_OPTION_LENGTH) {
      errors[id] = `Use at most ${MAX_OPTION_LENGTH} characters.`;
    }

    seen.add(name);
  }

  return errors;
}

function validateDefault(type: string, value: string) {
  const text = value.trim();
  if (!text) return undefined;

  const maxLength = MAX_DEFAULT_LENGTH[type];
  if (maxLength && text.length > maxLength) return `Use at most ${maxLength} characters.`;

  switch (type) {
    case 'number':
    case 'currency':
      return DECIMAL.test(text) && Number.isFinite(Number(text))
        ? undefined
        : 'Enter a number, such as 1500 or 99.95.';
    case 'email':
      return EMAIL.test(text) ? undefined : 'Enter a valid email address.';
    case 'phone':
      return PHONE.test(text) && text.replace(/\D/g, '').length >= 5
        ? undefined
        : 'Enter a valid phone number.';
    case 'url':
      return getExternalHref(text)
        ? undefined
        : 'Enter a web address, such as https://example.com.';
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))
        ? undefined
        : 'Enter a valid date.';
    case 'date_time':
      return Number.isNaN(Date.parse(text)) ? 'Enter a valid date and time.' : undefined;
    default:
      return undefined;
  }
}

/** Errors of the form; `otherFields` are the object's fields besides the edited one. */
export function validateFieldForm(
  form: FieldFormValues,
  otherFields: FieldDefinition[],
): FieldFormErrors {
  const errors: FieldFormErrors = {
    name: validateName(form.name, otherFields),
    optionLabels: {},
  };

  if (hasDefault(form) && !isSelectType(form.type) && form.type !== 'tags') {
    errors.defaultValue = validateDefault(form.type, form.defaultValue);
  }

  if (form.type === 'relationship' && !form.relatedObjectKey) {
    errors.relatedObjectKey = 'Choose the object to link to.';
  }

  if (isSelectType(form.type)) {
    errors.optionLabels = validateOptionLabels(form.options);

    if (!filledOptions(form).length) errors.options = 'Add at least one option.';
    else if (JSON.stringify(serializeOptions(form)).length > MAX_SERIALIZED_LENGTH) {
      errors.options = 'The list is too long. Remove some options or shorten their names.';
    }
  }

  return errors;
}

export function hasFieldErrors({ optionLabels, ...errors }: FieldFormErrors) {
  return Object.values(errors).some(Boolean) || Object.keys(optionLabels).length > 0;
}

/**
 * Options with their stored values. Saved options keep theirs when renamed, so records stay
 * linked to them; new ones get a value from the label, such as `in_progress` for “In progress”.
 */
function serializeOptions(form: FieldFormValues) {
  const rows = filledOptions(form);
  const used = new Set(rows.flatMap((row) => row.value ?? []));

  return rows.map((row) => {
    const label = row.label.trim();
    if (row.value) return { label, value: row.value };

    const value = uniqueKey(toKey(label) || label, used);
    used.add(value);

    return { label, value };
  });
}

/** The default as the API stores it. */
function serializeDefault(form: FieldFormValues) {
  if (!hasDefault(form)) return null;
  if (form.type === 'tags') {
    return form.defaultTags.length ? JSON.stringify(form.defaultTags) : null;
  }

  if (isSelectType(form.type)) {
    const options = serializeOptions(form);
    const values = filledOptions(form).flatMap((row, index) =>
      form.defaultOptionIds.includes(row.id) ? [options[index].value] : [],
    );
    if (!values.length) return null;
    return form.type === 'multi_select' ? JSON.stringify(values) : values[0];
  }

  const text = form.defaultValue.trim();
  if (!text) return null;
  if (form.type === 'url') return getExternalHref(text);
  if (form.type === 'date_time') return new Date(text).toISOString();
  return text;
}

/** The settings that can also change after a field is created. */
function toEditableInput(form: FieldFormValues) {
  return {
    label: form.name.trim(),
    unique: form.unique,
    required: form.required,
    options: isSelectType(form.type) ? JSON.stringify(serializeOptions(form)) : null,
    // Left out for types without a default, so an older one isn't cleared unasked.
    defaultValue: supportsDefault(form.type) ? serializeDefault(form) : undefined,
  };
}

/** The API input of an edited field; of predefined ones, only tag settings can change. */
export function toUpdateFieldInput(form: FieldFormValues, field: FieldDefinition) {
  return {
    fieldId: field.id,
    ...(field.kind === 'system' ? { defaultValue: serializeDefault(form) } : toEditableInput(form)),
    ...(field.type === 'tags' && {
      tagGroupId: form.tagGroupId || null,
      removeTagsOutsideGroup: Boolean(form.tagGroupId) && form.removeTagsOutsideGroup,
    }),
  };
}

/** A free key for a new field. Renamed fields keep their key, so the name alone may be taken. */
function newFieldKey(name: string, fields: FieldDefinition[]) {
  // Names without Latin letters or digits still need a key; the slice leaves room for a suffix.
  const base = toKey(toKey(name).slice(0, MAX_KEY_LENGTH - 4)) || 'field';
  return uniqueKey(base, new Set(fields.map((field) => field.key)));
}

/** The API input of a new field, with only the settings that its type has. */
export function toCreateFieldInput(form: FieldFormValues, object: ObjectDefinition) {
  const { type } = form;
  const isRelationship = type === 'relationship';
  const isContactList = isContactListType(type);

  return {
    ...toEditableInput(form),
    objectId: object.id,
    key: newFieldKey(form.name, object.fields),
    type,
    relationCardinality: isRelationship ? form.relationCardinality : null,
    relatedObjectKey: isRelationship ? form.relatedObjectKey : null,
    defaultCurrencyCode: type === 'currency' ? form.currencyCode : null,
    dataSource: form.dataSource,
    multiple: isContactList || (type === 'workspace_member' && form.multiple),
    hasPrimary: isContactList && form.hasPrimary,
    tagGroupId: type === 'tags' ? form.tagGroupId || null : null,
  };
}
