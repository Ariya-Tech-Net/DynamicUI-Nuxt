export interface SelectInputOption {
  text: string;
  value: string | number;
  value_translations?: Record<string, string>;
  // An option is pre-selected when `value === selectedValue` (NUXT_INTEGRATION.md §2.2).
  selectedValue?: string | number | null;
  // One line under the option's name when the select is drawn as cards (§2.2).
  description?: string;
  values?: {id: string; value: string; value_translations?: Record<string, string>}[];
}
