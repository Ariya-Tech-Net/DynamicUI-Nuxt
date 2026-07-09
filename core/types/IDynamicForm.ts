// A cascading-select dependency: this select watches `input`'s value and sends
// it under `param` when calling `search_url` (NUXT_INTEGRATION.md §2.2).
export interface ISelectDependency {
  input: string; // id/name of the field this select watches
  param: string; // query-param key to send that field's value under
}

export interface IAllowedValuesSelectInput {
  type: "table" | "static";
  options?: SelectInputOption[] | null;
  search_url?: string;
  // Present (non-empty) ⇒ cascading select whose options depend on other inputs.
  depends_on?: ISelectDependency[] | null;
}

export interface SelectInputOption {
  value: string | number;
  text?: string;
  value_translations?: Record<string, string>;
  // An option is pre-selected when `value === selectedValue` (NUXT_INTEGRATION.md §2.2).
  selectedValue?: string | number | null;
}

export interface IDynamicFormInput {
  id: string;
  name: string;
  type:
    | "string"
    | "number"
    | "email"
    | "password"
    | "tel"
    | "url"
    | "textarea"
    | "textEditor"
    | "select"
    | "multi-select"
    | "file"
    | "color"
    | "boolean"
    | "date"
    | "image"
    | "datetime-local" // date + time picker (NUXT_INTEGRATION.md §2)
    | "time" // clock picker, HH:MM, no date
    | "map" // single map widget → submits latField/lngField (NUXT_INTEGRATION.md §2.3)
    | "hidden"; // not rendered; its value is carried through and submitted
  value?: string | number | boolean | { lat: number; lng: number } | null;
  placeholder?: string;
  required?: boolean;
  multiple?: boolean;
  allowedValues?: IAllowedValuesSelectInput;
  colSpan?: number;
  label?: string;
  error?: string;
  helper?: string;
  disabled?: boolean;
  readonly?: boolean;
  step?: string | number;
  rows?: number;
  // Map field (type: "map", NUXT_INTEGRATION.md §2.3): one map widget that writes
  // back two scalar form keys instead of its own `name`.
  latField?: string; // form key to submit the chosen latitude under
  lngField?: string; // form key to submit the chosen longitude under
  zoom?: number; // initial map zoom
  defaultCenter?: { lat: number; lng: number }; // center when there's no marker yet
}

export interface IDynamicFormData {
  submitLink: string;
  formTitle: string;
  cancelButtonTitle: string;
  actionButtonTitle: string;
  formMethod: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  redirectTo:string
  inputs: IDynamicFormInput[];
}
export interface IDynamicFormContainer {
  type: 'container'
  name: string
  label?: string
  description?: string
  collapsible?: boolean
  defaultExpanded?: boolean
  repeatable?: boolean // NEW: Allow adding multiple groups of inputs
  groupLabel?: string // NEW: Label for each repeated group (e.g., "Email", "Phone")
  inputs: IDynamicFormInput[]
}

export interface IDynamicFormResponse {
  data: IDynamicFormData;
}

// A tabbed form (NUXT_INTEGRATION.md §7): several INDEPENDENT DynamicForms shown
// as tabs, returned under the same `data` key as a plain form. Each tab's `form`
// is a standalone DynamicForm submitted on its own (its own submitLink/method).
export interface IFormTab {
  key: string;
  label: string;
  icon?: string; // Lucide icon name
  count?: number; // small count badge on the tab header
  form: IDynamicFormData;
}

export interface ITabbedForm {
  title: string;
  subtitle?: string;
  icon?: string; // Lucide icon name
  tabs: IFormTab[];
}

export interface ITabbedFormResponse {
  data: ITabbedForm;
}

// A `…/form` endpoint returns either a DynamicForm or a TabbedForm under `data`;
// detect the tabbed shape via `data.tabs` (§7).
export function isTabbedForm(
  data: IDynamicFormData | ITabbedForm,
): data is ITabbedForm {
  return Array.isArray((data as ITabbedForm).tabs);
}

// Type guard to check if element is an input
export function isInput(element: DynamicFormElement): element is IDynamicFormInput {
  return !isContainer(element)
}

export type DynamicFormElement = IDynamicFormInput | IDynamicFormContainer

export interface IDynamicFormState {
  formData: Record<string, any>;
  errors: Record<string, string>;
  isLoading: boolean;
  isSubmitting: boolean;
}

export function isContainer(element: DynamicFormElement): element is IDynamicFormContainer {
  return 'type' in element && element.type === 'container'
}
