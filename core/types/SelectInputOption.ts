export interface SelectInputOption {
  text: string;
  value: string | number;
  value_translations?: Record<string, string>;
  // An option is pre-selected when `value === selectedValue` (NUXT_INTEGRATION.md §2.2).
  selectedValue?: string | number | null;
  values?: {id: string; value: string; value_translations?: Record<string, string>}[];
}
