import type { TableFilter } from './useTableData'
import { useDynamicUi } from '../context'

/**
 * Downloads the Excel export for a resource.
 *
 * Issues a `GET` to the resource's export endpoint with the *current*
 * filter/sort query params (the same shape the `index` request uses) and
 * saves the returned `.xlsx` attachment.
 */
export function useTableExport() {
    const { http } = useDynamicUi()

    const downloadExport = async (url: string, filters: TableFilter, fileName?: string) => {
        if (!url || typeof window === 'undefined')
        {
            return
        }

        const blob = await http<Blob>(url, {
            method: 'GET',
            responseType: 'blob',
            query: {
                filters: JSON.stringify(filters.tableFilters),
                ...filters,
            },
        })

        const href = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = href
        link.download = fileName ?? `export-${new Date().toISOString().slice(0, 10)}.xlsx`
        document.body.appendChild(link)
        link.click()
        link.remove()
        URL.revokeObjectURL(href)
    }

    return { downloadExport }
}
