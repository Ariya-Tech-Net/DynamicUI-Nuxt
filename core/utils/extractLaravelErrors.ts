export function extractLaravelErrors(error: any): Record<string, string> {
    const result: Record<string, string> = {}
    const data = error?.response?._data || error?.response?.data || error
    if (data?.message)
    {
        result['general'] = data.message
    }
    if (data?.errors && typeof data.errors === 'object')
    {
        for (const [field, messages] of Object.entries(data.errors))
        {
            result[field] = Array.isArray(messages) ? messages[0] : String(messages)
        }
    }


    return result
}
