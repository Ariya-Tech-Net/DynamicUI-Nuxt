import type {AllowedSearchMethod} from '../types/SearchableTable'

export interface TableData {
    totalPages: number  // Not Ref<number>
    totalItems: number  // Not Ref<number>
    filters: TableFilter // Not Ref<TableFilter>
}

export interface ColumnFilter {
    column: string;
    method: AllowedSearchMethod;
    value: string | number

}

export interface TableFilter {
    per_page: number
    current_page: number
    sort_column: string
    sort_direction: 'asc' | 'desc'
    tableFilters: ColumnFilter[]
}

export interface TableDataSeed {
    sortColumn?: string | null
    sortDirection?: 'asc' | 'desc'
    perPage?: number
}

/**
 * Seed the table's reactive state. Pass a `TableDataSeed` (sourced from the
 * `table_data` object's `defaultSort` / `perPage`, per NUXT_INTEGRATION.md §3/§4)
 * or a plain column name for the legacy call signature.
 */
export function useTableData(seed: string | TableDataSeed = 'created_at'): TableData {
    const totalPages = 1
    const totalItems = 1

    const normalized: TableDataSeed = typeof seed === 'string' ? {sortColumn: seed} : seed

    const filters: TableFilter = {
        per_page: normalized.perPage ?? 20,
        current_page: 1,
        sort_column: normalized.sortColumn ?? 'created_at',
        sort_direction: normalized.sortDirection ?? 'desc',
        tableFilters: [],
    }

    return {totalPages, totalItems, filters}
}
