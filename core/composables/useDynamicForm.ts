import {ref} from 'vue'
import type {IDynamicFormData, IDynamicFormState, IFormFillAction, IRedirectOption, ITabbedForm, RedirectTarget} from '../types/IDynamicForm'
import {extractLaravelErrors} from '../utils/extractLaravelErrors'
import {useInputValidator} from './useInputValidator'
import {useFormDataConverter} from './useFormDataConverter'
import {isContainer, isTabbedForm, redirectOptions} from '../types/IDynamicForm'
import {useDynamicUi} from '../context'

export const useDynamicForm = () => {
    const {http, notify, navigate, tr} = useDynamicUi()
    const dynamicFormData = ref<IDynamicFormData | null>(null)
    // Set instead of `dynamicFormData` when a `…/form` endpoint returns a tabbed
    // form (several independent forms in tabs — NUXT_INTEGRATION.md §7).
    const tabbedFormData = ref<ITabbedForm | null>(null)
    // Non-null while the "where do you want to go?" prompt is open. Set INSTEAD
    // of navigating when the saved form's `redirectTo` is a list of destinations
    // rather than one URL (§2.15) — DynamicFormComponent renders the prompt.
    const redirectChoices = ref<IRedirectOption[] | null>(null)
    // Where the LAST successful submit resolved to: the response's `redirect_to`
    // when it sent one, else the schema's `redirectTo`. Recorded even when the
    // caller suppressed the navigation (`redirect: false`), so a batch save
    // ("Save all" on a tabbed form, §7) can honour it once every tab is in.
    const lastRedirectTarget = ref<RedirectTarget | null>(null)
    // The url of the fill action in flight (§2.18), or null — drives that button's
    // spinner and keeps the other buttons from racing it.
    const fillingAction = ref<string | null>(null)
    const formState = ref<IDynamicFormState>({
        formData: {},
        errors: {},
        isLoading: true,
        isSubmitting: false,
        uploadProgress: null,
    })

    const {convertToNestedDeep, containsFile, toFormData} = useFormDataConverter()

    // -----------------------------
    // Fetch dynamic form definition
    // -----------------------------
    const fetchFormConfig = async (url: string): Promise<IDynamicFormData | null> => {
        formState.value.isLoading = true
        // A new schema invalidates the previous submit's destination — and any
        // prompt still open belongs to that submit, not this form.
        redirectChoices.value = null
        lastRedirectTarget.value = null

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
        redirectChoices.value = null
        lastRedirectTarget.value = null
        dynamicFormData.value = formData
        initializeFormData(formData)
        formState.value.isLoading = false
        return formData
    }

    // -----------------------------
    // Post-submit destination (§2.15)
    // -----------------------------

    /**
     * Go where a saved form says to: a plain URL navigates straight away, a LIST
     * of destinations opens the prompt instead so the user picks one — or stays
     * put. Returns true when a prompt was opened, i.e. the caller should NOT
     * assume the page is about to unload.
     *
     * Defaults to the loaded schema's `redirectTo`; pass a target to override it
     * (that's how a response's `redirect_to` wins — see submitForm).
     */
    const resolveRedirect = (
        to: RedirectTarget | null | undefined = dynamicFormData.value?.redirectTo,
    ): boolean => {
        const options = redirectOptions(to)
        if (options)
        {
            redirectChoices.value = options
            return true
        }
        if (typeof to === 'string' && to)
        {
            navigate(to)
        }
        return false
    }

    /** Answer the destination prompt: go to `url`, or stay on the page for null. */
    const chooseRedirect = (url: string | null) => {
        redirectChoices.value = null
        if (url)
        {
            navigate(url)
        }
    }

    /**
     * Image/file fields must only submit an actual File (new upload) or null
     * (explicit clear) — never a plain string. An untouched field still holds its
     * existing URL (seeded for the preview); sending that back would make the
     * backend store the URL string as the new value. So drop string-valued
     * image/file keys and let the backend keep the current file untouched.
     *
     * `dropFiles` drops File values too — for a fill action (§2.18), which sends the
     * values as JSON and has no business uploading anything.
     */
    const withoutUntouchedFiles = (data: Record<string, any>, form: IDynamicFormData, dropFiles = false) => {
        const imageFieldNames = new Set<string>()
        const collectImageNames = (inputs: any[]) => {
            inputs.forEach((el) => {
                if (isContainer(el)) collectImageNames(el.inputs)
                else if (el.type === 'image' || el.type === 'file') imageFieldNames.add(el.name)
            })
        }
        collectImageNames(form.inputs)

        const cleaned: Record<string, any> = {}
        for (const [key, value] of Object.entries(data))
        {
            // Bracket leaf ("rows[0][photo]" → "photo"); plain keys map to themselves.
            const leaf = key.replace(/\]$/, '').split(/[\[\]]+/).filter(Boolean).pop() ?? key
            const isFileField = imageFieldNames.has(key) || imageFieldNames.has(leaf)
            if (isFileField && (typeof value === 'string' || dropFiles))
            {
                continue // untouched URL / empty string → omit, keep existing file
            }
            if (dropFiles && typeof File !== 'undefined' && value instanceof File)
            {
                continue
            }
            cleaned[key] = value
        }
        return cleaned
    }

    /**
     * Write a server's answer into the form — only into fields the form HAS.
     *
     * The answer may be flat (`{"name_translations[en]": "…"}`) or nested
     * (`{name_translations: {en: "…"}}`, the shape the submit sends), so it is walked
     * down until a path matches a field: that field takes the value whole (an array for
     * a multi-select, not one entry per item). A path matching no field is ignored —
     * the endpoint cannot add fields the schema never declared, or write the `id` of a
     * repeatable row that does not exist.
     *
     * @return how many fields changed
     */
    const fillFrom = (values: Record<string, any>, prefix = ''): number => {
        let changed = 0
        for (const [key, value] of Object.entries(values ?? {}))
        {
            const path = prefix ? `${prefix}[${key}]` : key
            if (path in formState.value.formData)
            {
                if (formState.value.formData[path] !== value)
                {
                    formState.value.formData[path] = value
                    delete formState.value.errors[path]
                    changed++
                }
            }
            else if (value && typeof value === 'object')
            {
                changed += fillFrom(value, path)
            }
        }
        return changed
    }

    /**
     * Run a fill action (§2.18): send the form's CURRENT values to its url — the same
     * nested body a submit sends, minus files — and fill the form with the `data` the
     * server answers with. Nothing is saved; the user still reviews and submits.
     *
     * No client-side validation first: a translator is exactly the endpoint that runs
     * BEFORE the required English field has a value.
     */
    const runFillAction = async (action: IFormFillAction) => {
        const form = dynamicFormData.value
        if (!form || fillingAction.value || formState.value.isSubmitting)
        {
            return null
        }

        fillingAction.value = action.url
        try
        {
            const body = convertToNestedDeep(withoutUntouchedFiles(formState.value.formData, form, true))
            const response: any = await http(action.url, {
                method: action.method ?? 'POST',
                body,
                contentType: 'application/json',
            })

            fillFrom(response?.data ?? {})
            notify.success(response?.message || tr('ui.filled', 'Form updated'))
            return response
        }
        catch (error)
        {
            console.error('Fill action error:', error)
            const errors = extractLaravelErrors(error)
            setErrors(errors)
            notify.error(errors.general || tr('ui.fill_failed', 'Could not fill the form. Please try again.'))
            return null
        }
        finally
        {
            fillingAction.value = null
        }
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
            formState.value.uploadProgress = null

            payload = withoutUntouchedFiles(payload, formData)

            // Convert flat bracket notation to nested object
            // Example: { "name_translations[ar]": "value" } => { name_translations: { ar: "value" } }
            payload = convertToNestedDeep(payload)

            let method = formData.formMethod
            let body: Record<string, any> | FormData = payload

            // When the form carries an uploaded image/file, it must be sent as
            // multipart/form-data (a JSON body silently drops File objects).
            const isUpload = containsFile(payload)
            if (isUpload)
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
                formState.value.uploadProgress = 0
            }

            const response = await http(formData.submitLink, {
                method,
                body,
                contentType: isUpload ? 'multipart/form-data' : 'application/json',
                ...(isUpload ? {
                    onUploadProgress: (pct: number) => {
                        formState.value.uploadProgress = pct
                    },
                } : {}),
            })

            notify.success(response?.message || tr('ui.saved', 'Saved successfully'))

            // A `redirect_to` in the RESPONSE beats the schema's `redirectTo`:
            // the endpoint decides at run time, when it finally knows things the
            // schema couldn't (the new record's id, which branch the save took).
            // Same two shapes as the schema key — a URL, or a list of destinations
            // to choose from (§2.15).
            lastRedirectTarget.value = response?.redirect_to ?? formData.redirectTo ?? null

            // Only AFTER the server confirmed the save: a plain URL navigates, a
            // list of destinations opens the picker.
            if (redirect)
            {
                resolveRedirect(lastRedirectTarget.value)
            }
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
            formState.value.uploadProgress = null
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
        redirectChoices,
        lastRedirectTarget,
        fillingAction,
        fetchFormConfig,
        setFormConfig,
        submitForm,
        runFillAction,
        fillFrom,
        resolveRedirect,
        chooseRedirect,
        validateForm,
        setErrors,
        initializeFormData,
    }
}