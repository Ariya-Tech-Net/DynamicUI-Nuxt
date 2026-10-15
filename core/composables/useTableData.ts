import {watch} from 'vue'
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
    // Display text for `value` when it's an id picked from a select (static or
    // table-backed) — lets PageTitle's filter chips show "Ahmed" instead of "1".
    // Frontend-only; the index endpoint only reads column/method/value (NUXT_INTEGRATION.md §4).
    valueLabel?: string | number | null

}

export interface TableFilter {
    per_page: number
    current_page: number
    sort_column: string
    sort_direction: 'asc' | 'desc'
    tableFilters: ColumnFilter[]
    // The header search box's term (§3.9). Optional so a host store's hand-built
    // filters object keeps type-checking.
    search?: string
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

/**
 * Refetch a table whenever its filters, sort or page change — the one line a
 * resource store's `init()` ends with, instead of hand-writing the watcher:
 *
 * ```ts
 * watchTableFilters(() => this.tableData!.filters, () => this.fetchDoctors())
 * ```
 *
 * Watches `filters` and NOT the whole `tableData`. A fetch writes `totalPages`
 * and `totalItems` back onto that same object, so a deep watch on all of it
 * retriggers itself into a loop — the mistake this helper exists to stop every
 * store from having to remember.
 *
 * Deliberately not scope-bound: stores outlive components, and `init()` is
 * expected to guard against running twice, so the watcher is created once and
 * lives as long as the store.
 *
 * @param getFilters reactive getter for the store's `tableData.filters`
 * @param fetch      the store's own list request
 */
export function watchTableFilters(
    getFilters: () => TableFilter | null | undefined,
    fetch: () => unknown,
): void {
    watch(
        getFilters,
        () => {
            fetch()
        },
        {deep: true},
    )
}
