export interface XhrUploadOptions {
	url: string
	method?: string
	body: FormData
	headers?: Record<string, string>
	onUploadProgress?: (percent: number) => void
}

/**
 * Multipart POST with a real byte-level upload percentage. `fetch`/`ofetch`
 * have no upload-progress hook — only `XMLHttpRequest` does — so this is the
 * one call site in the library (a form submit carrying a File/Blob) that goes
 * through XHR instead of the host's usual HTTP client.
 *
 * Rejects with an object shaped like an `ofetch` `FetchError`
 * (`{ response: { status, _data, data } }`) so the existing
 * `extractLaravelErrors()` keeps working unchanged for upload failures.
 */
export function xhrUpload<T = any>(opts: XhrUploadOptions): Promise<T> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest()
		xhr.open(opts.method ?? 'POST', opts.url, true)

		Object.entries(opts.headers ?? {}).forEach(([key, value]) => {
			if (value != null) xhr.setRequestHeader(key, value)
		})

		xhr.upload.onprogress = (event) => {
			if (opts.onUploadProgress && event.lengthComputable) {
				opts.onUploadProgress(Math.round((event.loaded / event.total) * 100))
			}
		}

		xhr.onload = () => {
			let data: any = null
			try {
				data = xhr.responseText ? JSON.parse(xhr.responseText) : null
			} catch {
				data = xhr.responseText
			}

			if (xhr.status >= 200 && xhr.status < 300) {
				resolve(data as T)
			} else {
				reject({
					status: xhr.status,
					data,
					message: data?.message,
					response: { status: xhr.status, _data: data, data },
				})
			}
		}

		xhr.onerror = () => reject({ status: 0, message: 'Network error' })

		xhr.send(opts.body)
	})
}
