export interface CrmFieldTypeOption {
  title: string;
  value: string;
  icon: string;
}

export const crmFieldTypeOptions: CrmFieldTypeOption[] = [
  { title: 'Text', value: 'text', icon: 'mdi-format-text' },
  { title: 'Multiline text', value: 'multiline_text', icon: 'mdi-text-long' },
  { title: 'Number', value: 'number', icon: 'mdi-pound' },
  { title: 'Currency', value: 'currency', icon: 'mdi-cash-multiple' },
  { title: 'Email', value: 'email', icon: 'mdi-email-outline' },
  { title: 'Email addresses', value: 'email_addresses', icon: 'mdi-email-multiple-outline' },
  { title: 'Phone', value: 'phone', icon: 'mdi-phone-outline' },
  { title: 'Phone numbers', value: 'phone_numbers', icon: 'mdi-card-account-phone-outline' },
  { title: 'URL', value: 'url', icon: 'mdi-link-variant' },
  { title: 'Image', value: 'image', icon: 'mdi-image-outline' },
  { title: 'Date', value: 'date', icon: 'mdi-calendar-blank-outline' },
  { title: 'Date and time', value: 'date_time', icon: 'mdi-calendar-clock-outline' },
  { title: 'Single select', value: 'single_select', icon: 'mdi-form-dropdown' },
  { title: 'Multi select', value: 'multi_select', icon: 'mdi-format-list-checks' },
  { title: 'Location', value: 'location', icon: 'mdi-map-marker-outline' },
  { title: 'Checkbox', value: 'checkbox', icon: 'mdi-checkbox-marked-outline' },
  { title: 'Relationship', value: 'relationship', icon: 'mdi-vector-link' },
  { title: 'Workspace member', value: 'workspace_member', icon: 'mdi-account-outline' },
  { title: 'Tags', value: 'tags', icon: 'mdi-tag-multiple-outline' },
];

const fallbackIcon = 'mdi-help-circle-outline';

export function getCrmFieldTypeOption(type: string): CrmFieldTypeOption {
  return (
    crmFieldTypeOptions.find((option) => option.value === type) ?? {
      title: type.replaceAll('_', ' '),
      value: type,
      icon: fallbackIcon,
    }
  );
}
