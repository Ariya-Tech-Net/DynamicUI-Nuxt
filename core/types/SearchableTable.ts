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

type ColumnType = 'string' | 'number' | 'select' | 'date';
type ColumnDisplayType = 'string' | 'link' | 'badge' | 'boolean' | 'number' | 'color' | 'date' | 'actions';

// Badge colours arrive as hex pairs (see doc/NUXT_INTEGRATION.md §3.1.1).
export interface BadgePair {
    background_color: string;
    text_color: string;
}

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
}

export interface DefaultSort {
    column: string | null;
    direction: 'asc' | 'desc';
}

// The `table_data` object returned by `indexTableData` (see NUXT_INTEGRATION.md §3).
export interface DynamicTable {
    columns: TableColumn[];
    defaultSort: DefaultSort;
    perPage: number;
    searchable: boolean;
    enableExport: boolean;
}

export interface ITableColumns {
    columns: TableColumn[] | Record<string, TableColumn>
    defaultSort: DefaultSort
    perPage: number
    searchable: boolean
    enableExport: boolean
    getHeaderColumns: (hasActions?: boolean) => TableColumn[]
}

export class TableColumns implements ITableColumns {
    public columns: TableColumn[] | Record<string, TableColumn> = [];
    public defaultSort: DefaultSort = { column: null, direction: 'desc' };
    public perPage = 20;
    public searchable = false;
    public enableExport = false;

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
            this.searchable = table.searchable ?? this.searchable;
            this.enableExport = table.enableExport ?? this.enableExport;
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
}

export interface ColumnAction {
    link: string,
    emitName?: string,        // present ⇒ emit this event instead of navigating
    iconName?: string,        // Lucide icon name
    label?: string,
    tailwindClasses?: string, // colour class
}