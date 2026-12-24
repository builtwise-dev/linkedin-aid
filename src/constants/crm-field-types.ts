export interface CrmFieldTypeOption {
  title: string;
  value: string;
  icon: string;
  /** What the field holds, shown when choosing a type. */
  description?: string;
}

export const crmFieldTypeGroups: { title: string; types: CrmFieldTypeOption[] }[] = [
  {
    title: 'Text',
    types: [
      {
        title: 'Text',
        value: 'text',
        icon: 'mdi-format-text',
        description: 'A short line of text',
      },
      {
        title: 'Multiline text',
        value: 'multiline_text',
        icon: 'mdi-text-long',
        description: 'Notes or longer text',
      },
    ],
  },
  {
    title: 'Numbers and dates',
    types: [
      {
        title: 'Number',
        value: 'number',
        icon: 'mdi-pound',
        description: 'A whole or decimal number',
      },
      {
        title: 'Currency',
        value: 'currency',
        icon: 'mdi-cash-multiple',
        description: 'An amount of money',
      },
      {
        title: 'Date',
        value: 'date',
        icon: 'mdi-calendar-blank-outline',
        description: 'A calendar day',
      },
      {
        title: 'Date and time',
        value: 'date_time',
        icon: 'mdi-calendar-clock-outline',
        description: 'A day with a time',
      },
    ],
  },
  {
    title: 'Choices',
    types: [
      {
        title: 'Single select',
        value: 'single_select',
        icon: 'mdi-form-dropdown',
        description: 'One option from a list',
      },
      {
        title: 'Multi select',
        value: 'multi_select',
        icon: 'mdi-format-list-checks',
        description: 'Several options from a list',
      },
      {
        title: 'Checkbox',
        value: 'checkbox',
        icon: 'mdi-checkbox-marked-outline',
        description: 'Yes or no',
      },
      {
        title: 'Tags',
        value: 'tags',
        icon: 'mdi-tag-multiple-outline',
        description: 'Tags of this workspace',
      },
    ],
  },
  {
    title: 'Contact details',
    types: [
      {
        title: 'Email',
        value: 'email',
        icon: 'mdi-email-outline',
        description: 'One email address',
      },
      {
        title: 'Email addresses',
        value: 'email_addresses',
        icon: 'mdi-email-multiple-outline',
        description: 'A list of email addresses',
      },
      {
        title: 'Phone',
        value: 'phone',
        icon: 'mdi-phone-outline',
        description: 'One phone number',
      },
      {
        title: 'Phone numbers',
        value: 'phone_numbers',
        icon: 'mdi-card-account-phone-outline',
        description: 'A list of phone numbers',
      },
      {
        title: 'URL',
        value: 'url',
        icon: 'mdi-link-variant',
        description: 'A link to a web page',
      },
      {
        title: 'Location',
        value: 'location',
        icon: 'mdi-map-marker-outline',
        description: 'A city, region or address',
      },
    ],
  },
  {
    title: 'Links and media',
    types: [
      {
        title: 'Relationship',
        value: 'relationship',
        icon: 'mdi-vector-link',
        description: 'Records of another object',
      },
      {
        title: 'Workspace member',
        value: 'workspace_member',
        icon: 'mdi-account-outline',
        description: 'People in this workspace',
      },
      {
        title: 'Image',
        value: 'image',
        icon: 'mdi-image-outline',
        description: 'A picture',
      },
    ],
  },
];

export const crmFieldTypeOptions = crmFieldTypeGroups.flatMap((group) => group.types);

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
