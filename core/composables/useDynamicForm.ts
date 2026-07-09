import {ref} from 'vue'
import type {IDynamicFormData, IDynamicFormState, ITabbedForm} from '../types/IDynamicForm'
import {extractLaravelErrors} from '../utils/extractLaravelErrors'
import {useInputValidator} from './useInputValidator'
import {useFormDataConverter} from './useFormDataConverter'
import {isContainer, isTabbedForm} from '../types/IDynamicForm'
import {useDynamicUi} from '../context'

export const useDynamicForm = () => {
    const {http, notify, navigate, tr} = useDynamicUi()
    const dynamicFormData = ref<IDynamicFormData | null>(null)
    // Set instead of `dynamicFormData` when a `…/form` endpoint returns a tabbed
    // form (several independent forms in tabs — NUXT_INTEGRATION.md §7).
    const tabbedFormData = ref<ITabbedForm | null>(null)
    const formState = ref<IDynamicFormState>({
        formData: {},
        errors: {},
        isLoading: true,
        isSubmitting: false,
    })

    const {convertToNestedDeep, containsFile, toFormData} = useFormDataConverter()

    // -----------------------------
    // Fetch dynamic form definition
    // -----------------------------
    const fetchFormConfig = async (url: string): Promise<IDynamicFormData | null> => {
        formState.value.isLoading = true

        try
        {
            const response = (await http(url)) as { data: IDynamicFormData | ITabbedForm }
            const data = response.data
            // A `…/form` endpoint may return a TabbedForm instead of a plain
            // DynamicForm — detect via `data.tabs` (§7). Each tab's form is then
            // rendered with its own useDynamicForm instance via setFormConfig().
            if (data && isTabbedForm(data))
            {
                tabbedFormData.value = data
                dynamicFormData.value = null
                return null
            }
            tabbedFormData.value = null
            dynamicFormData.value = data
            initializeFormData(data)
            return data
        }
        catch (error)
        {
            console.error('Error fetching form config:', error)
            formState.value.errors = extractLaravelErrors(error)
            console.log(formState.value.errors)
            return null
        }
        finally
        {
            formState.value.isLoading = false
        }
    }

    // Seed the form from an already-loaded DynamicForm (no HTTP). Used to render
    // each tab of a TabbedForm (§7) with its own independent form state.
    const setFormConfig = (formData: IDynamicFormData): IDynamicFormData => {
        tabbedFormData.value = null
        dynamicFormData.value = formData
        initializeFormData(formData)
        formState.value.isLoading = false
        return formData
    }

    // `redirect` defaults to true (navigate to redirectTo on success). Pass
    // `{ redirect: false }` when the form lives in a modal (e.g. a DynamicShow
    // action form) and the caller wants to close + refresh instead of navigating.
    const submitForm = async (opts: { redirect?: boolean } = {}) => {
        const { redirect = true } = opts
        const formData = dynamicFormData.value
        let payload = formState.value.formData

        if (!formData)
        {
            console.error('submitForm called before dynamic form was loaded')
            return null
        }

        if (Object.keys(validateForm()).length > 0)
        {
            console.log("validateForm()=>", validateForm())
            return
        }

        try
        {
            formState.value.isSubmitting = true

            // Image/file fields must only submit an actual File (new upload) or null
            // (explicit clear) — never a plain string. An untouched field still holds
            // its existing URL (seeded for the preview); sending that back would make
            // the backend store the URL string as the new value. So drop string-valued
            // image/file keys and let the backend keep the current file untouched.
            const imageFieldNames = new Set<string>()
            const collectImageNames = (inputs: any[]) => {
                inputs.forEach((el) => {
                    if (isContainer(el)) collectImageNames(el.inputs)
                    else if (el.type === 'image' || el.type === 'file') imageFieldNames.add(el.name)
                })
            }
            collectImageNames(formData.inputs)

            const cleaned: Record<string, any> = {}
            for (const [key, value] of Object.entries(payload))
            {
                // Bracket leaf ("rows[0][photo]" → "photo"); plain keys map to themselves.
                const leaf = key.replace(/\]$/, '').split(/[\[\]]+/).filter(Boolean).pop() ?? key
                if ((imageFieldNames.has(key) || imageFieldNames.has(leaf)) && typeof value === 'string')
                {
                    continue // untouched URL / empty string → omit, keep existing file
                }
                cleaned[key] = value
            }
            payload = cleaned

            // Convert flat bracket notation to nested object
            // Example: { "name_translations[ar]": "value" } => { name_translations: { ar: "value" } }
            payload = convertToNestedDeep(payload)

            let method = formData.formMethod
            let body: Record<string, any> | FormData = payload

            // When the form carries an uploaded image/file, it must be sent as
            // multipart/form-data (a JSON body silently drops File objects).
            if (containsFile(payload))
            {
                const multipart = toFormData(payload)
                // Laravel can't read PUT/PATCH multipart bodies, so spoof the
                // method and POST instead.
                if (method && method.toUpperCase() !== 'POST' && method.toUpperCase() !== 'GET')
                {
                    multipart.append('_method', method)
                    method = 'POST'
                }
                body = multipart
            }

            const response = await http(formData.submitLink, {
                method,
                body,
                contentType: containsFile(payload) ? 'multipart/form-data' : 'application/json',
            })

            if (redirect && dynamicFormData.value.redirectTo)
            {
                navigate(dynamicFormData.value.redirectTo)
            }
            notify.success(response?.message || tr('ui.saved', 'Saved successfully'))
            return response
        }
        catch (error)
        {
            console.error('Form submission error:', error)
            const errors = extractLaravelErrors(error)
            setErrors(errors)
            // Surface the failure as a toast too (not only inline field errors):
            // the API's message when present, otherwise a localized fallback.
            notify.error(errors.general || tr('ui.save_failed', 'Could not save. Please try again.'))
            throw error
        }
        finally
        {
            formState.value.isSubmitting = false
        }
    }

    // -----------------------------
    // Validate form
    // -----------------------------
    const validateForm = (formData?: IDynamicFormData, data: Record<string, any> = formState.value.formData): Record<string, string> => {
        const {isValidEmail, isValidUrl} = useInputValidator()
        const errors: Record<string, string> = {}

        // if no formData was passed, fall back to the latest fetched config
        const activeFormData = formData || dynamicFormData.value
        if (!activeFormData)
        {
            return errors
        }

        // Validate all inputs including those inside containers
        const validateInputs = (inputs: any[]) => {
            inputs.forEach((element) => {
                // Check if element is a container
                if (isContainer(element))
                {
                    // Recursively validate inputs inside the container
                    validateInputs(element.inputs)
                }
                else
                {
                    // Regular input validation
                    const input = element

                    // Hidden fields are system-provided (not user-editable), so never
                    // block submit on them — their value is carried through as-is.
                    if (input.type === 'hidden') return

                    // Map field: validated via its two scalar keys (latField/lngField),
                    // not its own `name`, which is intentionally absent from the data (§2.3).
                    if (input.type === 'map')
                    {
                        if (input.required)
                        {
                            const latKey = input.latField ?? 'lat'
                            const lngKey = input.lngField ?? 'lng'
                            if (data[latKey] == null || data[lngKey] == null)
                            {
                                errors[input.name] = `${input.label || input.name} is required`
                            }
                        }
                        return
                    }

                    // A removed repeatable-container row has ALL its keys deleted from
                    // formData (initializeFormData seeds a key for every LIVE field), so a
                    // name that's absent from the data belongs to a deleted row — skip it
                    // instead of flagging the (no-longer-submitted) row as "required".
                    if (!(input.name in data))
                    {
                        return
                    }

                    const value = data[input.name]

                    // Required validation
                    if (input.required && (value === null || value === undefined || value === ''))
                    {
                        errors[input.name] = `${input.label || input.name} is required`
                    }

                    // Email validation
                    if (input.type === 'email' && value && !isValidEmail(value))
                    {
                        errors[input.name] = 'Please enter a valid email address'
                    }

                    // URL validation
                    if (input.type === 'url' && value && !isValidUrl(value))
                    {
                        errors[input.name] = 'Please enter a valid URL'
                    }

                    // Number validation
                    if (input.type === 'number' && value && isNaN(Number(value)))
                    {
                        errors[input.name] = 'Please enter a valid number'
                    }
                }
            })
        }

        validateInputs(activeFormData.inputs)
        formState.value.errors = errors
        return errors
    }

    // -----------------------------
    // Utilities
    // -----------------------------
    const setErrors = (errors: Record<string, string>) => {
        formState.value.errors = errors
    }

    const initializeFormData = (formData: IDynamicFormData) => {
        const initialData: Record<string, any> = {}

        // Initialize all inputs including those inside containers
        const initializeInputs = (inputs: any[]) => {
            inputs.forEach((element) => {
                // Check if element is a container
                if (isContainer(element))
                {
                    // Recursively initialize inputs inside the container
                    initializeInputs(element.inputs)
                }
                else
                {
                    // Regular input initialization
                    const input = element
                    if (input.type === 'map')
                    {
                        // A map field seeds its TWO scalar keys (latField/lngField) from
                        // its {lat,lng} value or defaultCenter — never its own `name`,
                        // which is only the widget id and isn't submitted (§2.3).
                        const latKey = input.latField ?? 'lat'
                        const lngKey = input.lngField ?? 'lng'
                        const pt = (input.value && typeof input.value === 'object') ? input.value : input.defaultCenter
                        if (pt && Number.isFinite(pt.lat) && Number.isFinite(pt.lng))
                        {
                            initialData[latKey] = pt.lat
                            initialData[lngKey] = pt.lng
                        }
                    }
                    else if (input.value !== undefined && input.value !== null)
                    {
                        // A `time` field arrives from the API as "HH:mm:ss" (H:i:s) but
                        // the native <input type="time"> — and the backend's H:i format —
                        // expect "HH:mm". An untouched field would otherwise submit the
                        // full "HH:mm:ss" back, so trim the seconds up front.
                        initialData[input.name] =
                            input.type === 'time' && typeof input.value === 'string'
                                ? input.value.slice(0, 5)
                                : input.value
                    }
                    // Static selects encode their initial value via the option whose
                    // `value === selectedValue` (NUXT_INTEGRATION.md §2.2).
                    else if ((input.type === 'select' || input.type === 'multi-select') && Array.isArray(input.allowedValues?.options))
                    {
                        const selected = input.allowedValues.options.filter(
                            (o) => o.selectedValue !== undefined && o.selectedValue !== null && o.value === o.selectedValue,
                        )
                        if (selected.length > 0)
                        {
                            initialData[input.name] = input.multiple
                                ? selected.map((o) => o.value)
                                : selected[0].value
                        }
                        else
                        {
                            initialData[input.name] = input.multiple ? [] : ''
                        }
                    }
                    else if (input.type === 'boolean')
                    {
                        initialData[input.name] = false
                    }
                    else if (input.type === 'number')
                    {
                        initialData[input.name] = 0
                    }
                    else if (input.type === 'color')
                    {
                        initialData[input.name] = '#ffffff'
                    }
                    else
                    {
                        initialData[input.name] = ''
                    }
                }
            })
        }

        initializeInputs(formData.inputs)
        formState.value.formData = initialData
    }

    // -----------------------------
    // Return composable API
    // -----------------------------
    return {
        formState,
        dynamicFormData,
        tabbedFormData,
        fetchFormConfig,
        setFormConfig,
        submitForm,
        validateForm,
        setErrors,
        initializeFormData,
    }
}