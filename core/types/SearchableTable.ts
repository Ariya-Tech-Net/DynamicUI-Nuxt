import type {SelectInputOption} from './IDynamicForm'

interface AllowedTableValues {
    type: 'table';
    search_url: string;
}

interface AllowedStaticValues {
    type: 'static';
    options: SelectInputOption[];
}

export type AllowedValues = AllowedTableValues | AllowedStaticValues;

export type AllowedSearchMethod =
    | 'equals'
    | 'higher_or_equal_than'
    | 'lower_or_equal_than'
    | 'contains'
    | 'starts_with'
    | 'ends_with';

type ColumnType = 'string' | 'number' | 'select' | 'date' | 'image' | 'boolean';
type ColumnDisplayType =
    | 'string'
    | 'link'
    | 'badge'
    | 'boolean'  // a Yes/No pill
    | 'toggle'   // a switch — same underlying boolean, rendered as a control
    | 'rating'   // filled stars out of `max` (3 of 5 ⇒ 3 gold, 2 gray)
    | 'image'    // a thumbnail; click to view full size, or to replace it when editable
    | 'number'
    | 'color'
    | 'date'
    | 'actions';

// Badge colours arrive as hex pairs (see doc/NUXT_INTEGRATION.md §3.1.1).
export interface BadgePair {
    background_color: string;
    text_color: string;
}

/**
 * Where a column lands when the SAME `table_data` is rendered as cards instead of
 * rows (NUXT_INTEGRATION.md §3.4). A cards view is not a second schema — it is the
 * table's columns re-slotted, so filters/sorting/pagination/export/actions all keep
 * working untouched and a page can toggle table ⇄ cards with no backend change.
 *
 * A column with no `card_slot` still shows on the card as a labelled `body` field
 * (unless `show_in_table` is false), so an existing table renders as cards with
 * zero backend edits — declaring slots just makes it look intentional.
 */
export type CardSlot = 'title' | 'subtitle' | 'image' | 'badge' | 'body' | 'footer' | 'hidden';

export interface TableColumn {
    search_key: string;
    display_key: string;
    display_name: string;
    display_type: ColumnDisplayType;
    type: ColumnType;
    searchable: boolean;
    sortable: boolean;
    show_in_table: boolean;
    has_action: boolean;
    image_key: string;
    // Most characters a text/link cell shows before "…" (full text in its tooltip).
    // Absent ⇒ 50 (DEFAULT_MAX_CHARS); 0 ⇒ never cut.
    max_chars?: number;
    // The `image_key` thumbnail beside the value is an upload target (§3.6): clicking
    // it POSTs `{ id, column: image_key, value: <file> }` to `editableUrl`. Separate
    // from `editable`, which is the VALUE's editor.
    image_editable?: boolean;
    allowedSearchMethods: AllowedSearchMethod[];
    allowed_values?: AllowedValues;

    // Per the JSON contract this key is `linkAddress`. Every `:field` token is
    // replaced with that row's value (`:id` → row id, `:patient_id` → row.patient_id),
    // so a cell can link to a related entity (NUXT_INTEGRATION.md §3.1).
    // `link_address` is kept as a legacy fallback for the previous payload shape.
    linkAddress?: string | null;
    link_address?: string | null;

    // Badge columns (display_type "badge"): `badge` is the default colour pair;
    // `badge_colors` optionally overrides it per cell value (e.g. status colours).
    badge?: BadgePair;
    badge_colors?: Record<string, BadgePair>;

    // Cards view only — which slot of the card this column renders into (§3.4).
    // Absent ⇒ it falls through to the card body as a labelled field.
    card_slot?: CardSlot;

    // display_type "rating" — how many stars in total (default 5).
    max?: number;

    // `->onlineStatus($key)`: a presence dot beside the value (on the avatar's corner
    // when `image_key` is set), read from `row[status_key]` — online/away/busy/offline
    // or a boolean (§3.1). `status_labels` is value → label for its tooltip.
    status_key?: string;
    status_labels?: Record<string, string>;

    // Inline editing (§3.5): this cell can be edited in place. The EDITOR is chosen
    // from `type` (select ⇒ dropdown from allowed_values, date ⇒ date picker, …),
    // which is exactly what `type` already means for the filter UI — so an editable
    // column needs no extra metadata beyond this flag.
    //
    // The one editor picked from `display_type` instead is the image one (§3.6): an
    // image column keeps a `string` type so it keeps an ordinary filter control, and
    // `display_type: "image"` is already what makes the cell render as a thumbnail.
    editable?: boolean;
}

export interface DefaultSort {
    column: string | null;
    direction: 'asc' | 'desc';
}

/**
 * The columns of a card, grouped by slot. `body`/`footer` keep schema order; the
 * single-valued slots take the FIRST column that claims them.
 */
export interface CardSlots {
    title?: TableColumn;
    subtitle?: TableColumn;
    image?: TableColumn;
    badge?: TableColumn;
    body: TableColumn[];
    footer: TableColumn[];
    actions?: TableColumn;
}

// The `table_data` object returned by `indexTableData` (see NUXT_INTEGRATION.md §3).
export interface DynamicTable {
    columns: TableColumn[];
    defaultSort: DefaultSort;
    perPage: number;
    // "All" in the rows-per-page select (§3.8), capped at this many rows. Absent or
    // null ⇒ not offered — the endpoint would reject `per_page: 0`.
    showAllLimit?: number | null;
    // A search box in the page header (§3.9), sent as `search`. Only when the backend
    // opted in — an endpoint without it would silently ignore the term.
    quickSearch?: boolean;
    searchable: boolean;
    enableExport: boolean;
    exportUrl?: string | null;
    // The backend offers this resource as cards too (§3.4) — a page may show a
    // table ⇄ cards toggle. Cards render from these same columns regardless.
    enableCards?: boolean;
    // The page header's create button, driven by the schema: the backend already
    // knows whether this resource can be created and where. `createUrl` navigates;
    // with only a title, the button emits `addButtonClicked` for the host to handle.
    createUrl?: string | null;
    createButtonTitle?: string | null;

    // Inline cell editing (§3.5). `editable` turns it on for the table; a column
    // opts in with its own `editable`. `editableUrl` is where a committed cell POSTs
    // `{ id, column, value }`.
    editable?: boolean;
    editableUrl?: string | null;
}

export interface ITableColumns {
    columns: TableColumn[] | Record<string, TableColumn>
    defaultSort: DefaultSort
    perPage: number
    showAllLimit?: number | null
    quickSearch?: boolean
    searchable: boolean
    enableExport: boolean
    exportUrl?: string | null
    enableCards: boolean
    createUrl?: string | null
    createButtonTitle?: string | null
    editable: boolean
    editableUrl?: string | null
    getHeaderColumns: (hasActions?: boolean) => TableColumn[]
    getCardSlots: () => CardSlots
}

export class TableColumns implements ITableColumns {
    public columns: TableColumn[] | Record<string, TableColumn> = [];
    public defaultSort: DefaultSort = { column: null, direction: 'desc' };
    public perPage = 20;
    public showAllLimit: number | null = null;
    public quickSearch = false;
    public searchable = false;
    public enableExport = false;
    public exportUrl: string | null = null;
    public enableCards = false;
    public createUrl: string | null = null;
    public createButtonTitle: string | null = null;
    public editable = false;
    public editableUrl: string | null = null;

    /**
     * Accepts the new `table_data` object ({ columns, defaultSort, perPage, ... })
     * or the legacy bare columns payload (array or keyed map) for backward compatibility.
     */
    constructor(data: DynamicTable | TableColumn[] | Record<string, TableColumn>) {
        if (!data || typeof data !== "object")
        {
            console.warn("TableColumns constructor expected an object, got:", data);
            return;
        }

        // New contract: `table_data` is an object exposing `columns` + meta.
        if (!Array.isArray(data) && 'columns' in data && data.columns)
        {
            const table = data as DynamicTable;
            this.columns = table.columns ?? [];
            this.defaultSort = table.defaultSort ?? this.defaultSort;
            this.perPage = table.perPage ?? this.perPage;
            // A positive integer or nothing: this decides whether the paginator offers
            // a value the endpoint must accept, so a malformed one means "not offered".
            const limit = Number(table.showAllLimit);
            this.showAllLimit = Number.isInteger(limit) && limit > 0 ? limit : null;
            this.quickSearch = table.quickSearch === true;
            this.searchable = table.searchable ?? this.searchable;
            this.enableExport = table.enableExport ?? this.enableExport;
            this.exportUrl = table.exportUrl ?? this.exportUrl;
            this.enableCards = table.enableCards ?? this.enableCards;
            this.createUrl = table.createUrl ?? this.createUrl;
            this.createButtonTitle = table.createButtonTitle ?? this.createButtonTitle;
            this.editable = table.editable ?? this.editable;
            this.editableUrl = table.editableUrl ?? this.editableUrl;
        }
        else
        {
            // Legacy shape: payload is the bare columns (array or keyed map).
            this.columns = data as TableColumn[] | Record<string, TableColumn>;
        }
    }

    getHeaderColumns(): TableColumn[] {
        return Object.values(this.columns).filter(column => column.show_in_table);
    }

    /**
     * Group the columns into card slots (§3.4). Columns that declare no `card_slot`
     * fall through to the body, so a table with no card metadata at all still
     * renders as sensible cards — the first text column becomes the title.
     */
    getCardSlots(): CardSlots {
        const slots: CardSlots = { body: [], footer: [] };
        const unslotted: TableColumn[] = [];

        for (const column of Object.values(this.columns))
        {
            // An explicit `card_slot` wins over the has_action shortcut below.
            //
            // The two stopped being mutually exclusive once a PRIMARY column could be
            // a link to its own show page (§3.3.2): such a column carries has_action
            // AND is usually the card's title. Checking the flag first swallowed it
            // into the actions slot, so a card annotated `cardTitle()` silently lost
            // its heading and showed a bare link where the title belonged.
            if (column.has_action && !column.card_slot)
            {
                slots.actions ??= column;
                continue;
            }
            // Hidden from the TABLE is not hidden from the CARD when the column names
            // a card slot: `->hideFromTable()->cardImage()` is how a server gives the
            // card a hero picture the table shows only as the name's avatar. Skipping
            // every hidden column dropped that picture, and the cards came up blank.
            if (column.card_slot === 'hidden' || (!column.show_in_table && !column.card_slot))
            {
                continue;
            }

            switch (column.card_slot)
            {
                case 'title':    slots.title ??= column; break;
                case 'subtitle': slots.subtitle ??= column; break;
                case 'image':    slots.image ??= column; break;
                case 'badge':    slots.badge ??= column; break;
                case 'footer':   slots.footer.push(column); break;
                case 'body':     slots.body.push(column); break;
                default:         unslotted.push(column); break;
            }
        }

        // No explicit title: promote the first unslotted column so an un-annotated
        // table still produces a card with a heading rather than a bag of fields.
        if (!slots.title && unslotted.length)
        {
            slots.title = unslotted.shift();
        }
        slots.body.push(...unslotted);

        return slots;
    }
}

export interface ColumnAction {
    link: string,
    emitName?: string,        // present ⇒ emit this event instead of navigating
    iconName?: string,        // Lucide icon name
    label?: string,
    tailwindClasses?: string, // colour class, chosen for a LIGHT panel
    // Same enum, for dark mode. Optional: without it the light colour applies in
    // both, which is wrong for the dark end of the scale (`text-gray-900` is
    // near-black on near-black). The `dark:` prefix is added by actionClasses().
    darkTailwindClasses?: string,
    // Hover text for an icon-only action. Optional: the common row buttons (Eye,
    // Pencil, Trash…) are named by the frontend; send this for anything else.
    tooltip?: string,
    // Call `link` with this method instead of navigating (§3.3.4): the cell sends the
    // request, shows the API's message and asks its table to re-fetch. Absent/GET ⇒ a link.
    method?: "POST" | "PUT" | "PATCH" | "DELETE",
}

/**
 * The `emitName` a cell sends up after a `method` action succeeded (§3.3.4), so the
 * table that holds it re-fetches. Library-internal: BaseTable and DynamicCardGrid
 * consume it, and it never reaches a host.
 */
export const ROW_ACTION_DONE = "duiRowActionDone";