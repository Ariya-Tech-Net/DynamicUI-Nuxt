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
  // One line under the option's name when the select is drawn as cards (§2.2).
  description?: string;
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
    | "orderable_list" // drag-sortable list → submits [{id, index}] (NUXT_INTEGRATION.md §2.6)
    | "rating" // star rating → submits a number (NUXT_INTEGRATION.md §2.7)
    | "tags" // free-text chips → submits string[] (NUXT_INTEGRATION.md §2.8)
    | "list" // a list of single values → submits an array of scalars (NUXT_INTEGRATION.md §2.14)
    | "range" // slider → submits a number (NUXT_INTEGRATION.md §2.9)
    | "signature" // signature pad → submits a base64 PNG data URL (NUXT_INTEGRATION.md §2.10)
    | "phone" // international phone input → submits E.164 (NUXT_INTEGRATION.md §2.11)
    | "emoji" // emoji picker → submits the glyph itself (NUXT_INTEGRATION.md §2.12)
    | "custom" // host-rendered component via the #custom slot (NUXT_INTEGRATION.md §2.13)
    | "hidden"; // not rendered; its value is carried through and submitted
  value?:
    | string // also the signature: a `data:` URL when freshly signed, else the stored URL
    | number // rating, range
    | boolean
    | { lat: number; lng: number }
    | string[] // tags
    | OrderableListItem[]
    | OrderedItem[]
    | null;
  placeholder?: string;
  required?: boolean;
  multiple?: boolean;
  allowedValues?: IAllowedValuesSelectInput;
  // How a single-choice static select is drawn (§2.2). Absent = "dropdown"; "cards"
  // lays every option out as a card; "ui-theme" adds a preview of each UI theme.
  display?: "dropdown" | "cards" | "ui-theme";
  colSpan?: number;
  label?: string;
  error?: string;
  helper?: string; // one line of guidance under the field; an error replaces it
  // Fixed text inside the box before / after the value — "IQD", "kg", "https://".
  // Display only: the value submits without it (§2.1).
  prefix?: string;
  suffix?: string;
  // Dictation (`->voice()`): `true`, or the spoken languages to offer. Text/textarea only.
  voice?: boolean | { languages?: string[] };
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
  // Orderable list (type: "orderable_list", NUXT_INTEGRATION.md §2.6): the items to
  // sort. The field submits the ORDER, not the items — see OrderedItem.
  items?: OrderableListItem[];

  // Rating (type: "rating", §2.7) — `max` stars; `allowHalf` permits 4.5.
  max?: number;
  allowHalf?: boolean;

  // Tags (type: "tags", §2.8) — `suggestions` are autocomplete hints, NOT a constraint.
  suggestions?: string[];
  maxTags?: number | null;
  maxLength?: number; // shared with `list` — max characters per item/row

  // List (type: "list", §2.14) — `features[]`. `itemType` picks the row control.
  itemType?: "string" | "number" | "email" | "url" | "textAria";
  maxItems?: number | null;
  minItems?: number;
  addLabel?: string;

  // Range (type: "range", §2.9) — `step` is shared with the number input above.
  min?: number;
  unit?: string;

  // Signature (type: "signature", §2.10).
  penColor?: string;
  height?: number;

  // Color (type: "color", §2.17) — default true; a "Clear" control sets the value to null.
  allowClear?: boolean;

  // Phone (type: "phone", §2.11). The country list is server-managed, but the
  // component ALSO strips its excluded codes itself — the schema is a convenience,
  // the component is the guarantee.
  defaultCountry?: string;      // ISO-2 the picker opens on, e.g. "SY"
  onlyCountries?: string[];     // restrict the list; empty ⇒ every country
  preferredCountries?: string[];// pinned to the top
  ignoredCountries?: string[];  // removed from the list

  // Emoji (type: "emoji", §2.12) — `multiple` allows a short sequence rather than one
  // glyph. NOTE: `multiple` is shared with the select field above; that is intentional,
  // both mean "more than one".

  // Custom (type: "custom", §2.13) — a host-rendered field. `component` is a free-form
  // tag the host switches on inside its #custom slot; `componentProps` is arbitrary data
  // the server attaches for it. Neither is interpreted by the library.
  component?: string;
  componentProps?: Record<string, any>;
}

/** One row of an `orderable_list` — what the backend sends. */
export interface OrderableListItem {
  id: string | number;
  label: string;
  /** Optional second line. */
  description?: string;
  /** Optional leading thumbnail. */
  image?: string;
}

/**
 * What an `orderable_list` SUBMITS: the id of each item and its 0-based position,
 * in the order the user arranged them. Sending the positions explicitly (rather
 * than relying on array order) means the payload survives any re-serialisation
 * between here and the database.
 */
export interface OrderedItem {
  id: string | number;
  index: number;
}

/**
 * One destination offered after a successful submit when `redirectTo` is a LIST
 * instead of a single URL (NUXT_INTEGRATION.md §2.15) — the user picks where to
 * go next, or stays on the page.
 */
export interface IRedirectOption {
  name: string; // button label
  url: string; // where the button goes
  icon?: string; // Lucide name or image URL (§6.0); OMITTED when not set
}

/** A form's post-submit destination: one URL, or a list to choose from (§2.15). */
export type RedirectTarget = string | IRedirectOption[];

/**
 * A button beside the form's submit that sends the CURRENT values to `url` and fills
 * the form with what comes back — nothing is saved (NUXT_INTEGRATION.md §2.18). The
 * typical server behind it is a translator: fill the Arabic, press "Translate", get
 * the English and Kurdish fields filled in.
 */
export interface IFormFillAction {
  label: string; // button text
  url: string; // the endpoint the values are sent to
  icon?: string; // Lucide name or image URL (§6.0); OMITTED when not set
  method?: "POST" | "PUT" | "PATCH"; // OMITTED = POST
}

/** A "Delete" button on an edit form (§2.19). */
export interface IFormDeleteAction {
  url: string; // the DELETE endpoint
  label?: string; // OMITTED ⇒ "Delete"
  redirectTo?: string; // where to go after; OMITTED ⇒ the form's own redirectTo, else back
}

export interface IDynamicFormData {
  submitLink: string;
  formTitle: string;
  cancelButtonTitle: string;
  actionButtonTitle: string;
  formMethod: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  redirectTo: RedirectTarget;
  // A form backdrop: a hex colour or an image URL (§2.16). Validated before it
  // reaches the style attribute; anything else is ignored.
  background?: string;
  // "Fill from the server" buttons beside the submit (§2.18); OMITTED when none.
  fillActions?: IFormFillAction[];
  // "Delete" on an edit form (§2.19); OMITTED when none.
  deleteAction?: IFormDeleteAction;
  inputs: IDynamicFormInput[];
  /** A conventional bag for extra server data, kept off the root. */
  meta?: Record<string, any>;
  /**
   * Anything else the backend attaches. The payload is whatever the server sends,
   * and portals bolt on domain-specific keys the library knows nothing about —
   * read by the HOST alongside the standard fields. `any` rather than `unknown`
   * so the read is usable without a cast at every hop; the declared keys above
   * keep their real types.
   */
  [key: string]: any;
}

/**
 * The destination LIST of a `redirectTo`, or null when it is a plain URL (or an
 * empty/unusable list — the caller then navigates as before).
 *
 * Entries are filtered, not trusted: the payload is JSON a client can put
 * anything into, so an option without a usable string `url`/`name` is dropped
 * rather than rendered into a button that navigates somewhere undefined.
 */
/**
 * The form's fill actions, filtered like redirect options: the payload is JSON a
 * client can put anything into, so an entry without a usable string `label`/`url`
 * is dropped rather than rendered into a button that posts to `undefined`.
 */
export function fillActions(form: IDynamicFormData | null | undefined): IFormFillAction[] {
  const list = form?.fillActions;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (a): a is IFormFillAction =>
      !!a &&
      typeof a === "object" &&
      typeof a.label === "string" &&
      a.label !== "" &&
      typeof a.url === "string" &&
      a.url !== "",
  );
}

export function redirectOptions(
  to: RedirectTarget | null | undefined,
): IRedirectOption[] | null {
  if (!Array.isArray(to)) return null;
  const options = to.filter(
    (o): o is IRedirectOption =>
      !!o &&
      typeof o === "object" &&
      typeof (o as IRedirectOption).url === "string" &&
      (o as IRedirectOption).url !== "" &&
      typeof (o as IRedirectOption).name === "string" &&
      (o as IRedirectOption).name !== "",
  );
  return options.length > 0 ? options : null;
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
  // Show the batch "Save all" button above the tabs (§7). Server-controlled and
  // ON by default — only an explicit `false` hides it, so an older backend that
  // doesn't send the key still gets the button.
  saveAll?: boolean;
  // A backdrop for the whole tabbed page (§2.16); each tab's form may carry its own.
  background?: string;
  tabs: IFormTab[];
  /** A conventional bag for extra server data, kept off the root. */
  meta?: Record<string, any>;
  /**
   * Anything else the backend attaches. The payload is whatever the server sends,
   * and portals bolt on domain-specific keys the library knows nothing about —
   * read by the HOST alongside the standard fields. `any` rather than `unknown`
   * so the read is usable without a cast at every hop; the declared keys above
   * keep their real types.
   */
  [key: string]: any;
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
  /** 0-100 while a file-carrying submit is uploading; null otherwise. */
  uploadProgress: number | null;
}

export function isContainer(element: DynamicFormElement): element is IDynamicFormContainer {
  return 'type' in element && element.type === 'container'
}

/**
 * The form's delete action (§2.19), or null. Checked like fill actions: an entry
 * without a usable string `url` is dropped rather than rendered into a button that
 * sends DELETE to `undefined`.
 */
export function formDeleteAction(form: IDynamicFormData | null | undefined): IFormDeleteAction | null {
  const a = form?.deleteAction;
  if (!a || typeof a !== "object" || typeof a.url !== "string" || a.url === "") return null;
  return {
    url: a.url,
    ...(typeof a.label === "string" && a.label !== "" ? { label: a.label } : {}),
    ...(typeof a.redirectTo === "string" && a.redirectTo !== "" ? { redirectTo: a.redirectTo } : {}),
  };
}
