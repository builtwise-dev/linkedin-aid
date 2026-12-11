export interface CrmTagColor {
  name: string;
  value: string;
}

export const crmTagColors: CrmTagColor[] = [
  { name: 'Slate', value: '#64748B' },
  { name: 'Blue', value: '#2563EB' },
  { name: 'Teal', value: '#0F766E' },
  { name: 'Green', value: '#15803D' },
  { name: 'Lime', value: '#65A30D' },
  { name: 'Amber', value: '#D97706' },
  { name: 'Orange', value: '#EA580C' },
  { name: 'Red', value: '#DC2626' },
  { name: 'Rose', value: '#BE123C' },
  { name: 'Pink', value: '#DB2777' },
  { name: 'Purple', value: '#9333EA' },
  { name: 'Indigo', value: '#6D28D9' },
  { name: 'Gray', value: '#475569' },
  { name: 'Cyan', value: '#0891B2' },
  { name: 'Brown', value: '#7C5C37' },
  { name: 'Dark slate', value: '#334155' },
];

export const defaultCrmTagColor = crmTagColors[0].value;
