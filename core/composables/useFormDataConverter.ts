export const useFormDataConverter = () => {
    /**
     * Converts flat bracket notation to nested object structure
     * Example: { "name_translations[ar]": "value" } => { name_translations: { ar: "value" } }
     */
    const convertToNested = (flatData: Record<string, any>): Record<string, any> => {
        const result: Record<string, any> = {}

        for (const [key, value] of Object.entries(flatData)) {
            // Check if key contains bracket notation
            const bracketMatch = key.match(/^([^\[]+)\[([^\]]+)\]$/)

            if (bracketMatch) {
                const [, parentKey, childKey] = bracketMatch

                // Initialize parent as object if it doesn't exist
                if (!result[parentKey]) {
                    result[parentKey] = {}
                }

                // Set the nested value
                result[parentKey][childKey] = value
            } else {
                // Regular key, just copy it
                result[key] = value
            }
        }

        return result
    }

    /**
     * Converts nested object to flat bracket notation
     * Example: { name_translations: { ar: "value" } } => { "name_translations[ar]": "value" }
     */
    const convertToFlat = (nestedData: Record<string, any>): Record<string, any> => {
        const result: Record<string, any> = {}

        for (const [key, value] of Object.entries(nestedData)) {
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                // If value is an object, flatten it
                for (const [childKey, childValue] of Object.entries(value)) {
                    result[`${key}[${childKey}]`] = childValue
                }
            } else {
                // Regular value, just copy it
                result[key] = value
            }
        }

        return result
    }

    /**
     * Deep converts all bracket notations in nested structures
     */
    const convertToNestedDeep = (flatData: Record<string, any>): Record<string, any> => {
        const result: Record<string, any> = {}

        for (const [key, value] of Object.entries(flatData)) {
            // Match patterns like: field[key1][key2]
            const parts = key.split(/[\[\]]+/).filter(Boolean)

            if (parts.length === 1) {
                // No brackets, simple key
                result[key] = value
            } else {
                // Has brackets, create nested structure
                let current = result

                for (let i = 0; i < parts.length - 1; i++) {
                    const part = parts[i]
                    if (!current[part]) {
                        current[part] = {}
                    }
                    current = current[part]
                }

                current[parts[parts.length - 1]] = value
            }
        }

        return result
    }

    /**
     * Returns true when the payload contains a File/Blob anywhere (deeply),
     * i.e. the request must be sent as `multipart/form-data` rather than JSON.
     */
    const containsFile = (data: any): boolean => {
        const check = (value: any): boolean => {
            if (value instanceof File || value instanceof Blob) {
                return true
            }
            if (Array.isArray(value)) {
                return value.some(check)
            }
            if (value && typeof value === 'object') {
                return Object.values(value).some(check)
            }
            return false
        }
        return Object.values(data ?? {}).some(check)
    }

    /**
     * Builds a `FormData` from a (possibly nested) object so file uploads are
     * sent as real multipart files. Nested objects/arrays use Laravel's bracket
     * notation (`parent[child]`, `list[0]`), booleans become `1`/`0`, and
     * null/undefined values are skipped.
     */
    const toFormData = (data: Record<string, any>): FormData => {
        const formData = new FormData()

        const append = (key: string, value: any) => {
            if (value === null || value === undefined) {
                return
            }
            if (value instanceof File || value instanceof Blob) {
                formData.append(key, value)
            } else if (value instanceof Date) {
                formData.append(key, value.toISOString())
            } else if (Array.isArray(value)) {
                value.forEach((item, index) => append(`${key}[${index}]`, item))
            } else if (typeof value === 'object') {
                Object.entries(value).forEach(([childKey, childValue]) =>
                    append(`${key}[${childKey}]`, childValue)
                )
            } else if (typeof value === 'boolean') {
                formData.append(key, value ? '1' : '0')
            } else {
                formData.append(key, String(value))
            }
        }

        Object.entries(data ?? {}).forEach(([key, value]) => append(key, value))
        return formData
    }

    return {
        convertToNested,
        convertToFlat,
        convertToNestedDeep,
        containsFile,
        toFormData
    }
}
