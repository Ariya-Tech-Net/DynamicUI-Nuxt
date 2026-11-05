import type { DynamicUiHttp, DynamicUiHttpOptions } from '../context'

/**
 * Optional AES-256-GCM on the wire (NUXT_INTEGRATION.md §17). The backend twin is
 * `Support/Encryption/PayloadCipher.php`; the two must agree byte for byte.
 *
 * Only the server's PUBLIC key is here, so reading the app's JavaScript does not let
 * anyone decrypt captured traffic. Each client generates a temporary ECDH P-256 pair,
 * non-extractable and held in memory, and derives the AES key from its private half and
 * the server's public key. The server reaches the same key from the `X-Dui-Key` header.
 *
 * The IV is random per message and travels with it: not a secret, but a repeated
 * GCM IV under one key reveals plaintext and allows forgery, so there is deliberately
 * no setting for it.
 *
 * This does not replace HTTPS. Whoever can alter the JavaScript in transit can swap the
 * public key, and anyone can encrypt to it, so it does not say who is sending either.
 */

const MARKER = '_dui_enc'
const HEADER = 'X-Dui-Encrypted'
const KEY_HEADER = 'X-Dui-Key'
const AUTH_HEADER = 'X-Dui-Auth'
const ROUTE_HEADER = 'X-Dui-Route'
const STAMP_HEADER = 'X-Dui-Stamp'
/** Where every call goes when paths are hidden, at the API's origin. The backend's TUNNEL_PATH. */
const TUNNEL_PATH = '/api/_dui'
/** A file download, sealed whole. A content type, so reading it needs no CORS setup. */
const SEALED_TYPE = 'application/vnd.dui-sealed'
const HKDF_INFO_REQUEST = 'dynamic-ui request v1'
const HKDF_INFO_RESPONSE = 'dynamic-ui response v1'
const IV_BYTES = 12

export interface PayloadEnvelope {
	[MARKER]: 1
	iv: string
	data: string
}

export interface WithEncryptionOptions {
	/** The server's public key, from `dynamic-ui:encryption-keys`. Empty → no encryption at all. */
	publicKey?: string | null
	/**
	 * Encrypt queries, JSON bodies and JSON responses. On unless this is `false`. A token
	 * is sealed either way, and a response to a request with a sealed token is encrypted.
	 */
	encryptText?: boolean
	/**
	 * Also encrypt multipart bodies, files included. Off by default: each file is read
	 * fully into browser memory first, which a large upload will feel.
	 */
	encryptMultipart?: boolean
	/**
	 * Send every call as `POST /api/_dui`, with its real method and path sealed (§17.5),
	 * so the network sees one URL. Does nothing without `publicKey`.
	 */
	hidePaths?: boolean
	/**
	 * What relative URLs resolve against, for `hidePaths` on `withEncryption()`, which has
	 * no other way to learn the adapter's base. Hooks read it from the request.
	 */
	baseURL?: string
}

/**
 * Options, or a function returning them. A function is read per request, so a switch the
 * server changes (§17.9) applies from the next request, with no reload or rebuild.
 */
export type EncryptionOptionsSource = WithEncryptionOptions | (() => WithEncryptionOptions)

function toBase64(bytes: Uint8Array): string {
	let binary = ''
	// In chunks: String.fromCharCode(...bytes) overflows the call stack on a large payload.
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
	}
	return btoa(binary)
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
	const binary = atob(value)
	const bytes = new Uint8Array(binary.length)
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
	return bytes
}

const toBase64Url = (bytes: Uint8Array) =>
	toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function agreeKey(serverPublicKey: string) {
	const curve = { name: 'ECDH', namedCurve: 'P-256' }
	const { subtle } = crypto

	const server = await subtle.importKey('spki', fromBase64(serverPublicKey), curve, false, [])
		.catch(() => {
			throw new Error('[dynamic-ui] The encryption public key is not valid. Generate a pair with: php artisan dynamic-ui:encryption-keys')
		})
	const pair = await subtle.generateKey(curve, false, ['deriveBits'])
	const shared = await subtle.deriveBits({ name: 'ECDH', public: server }, pair.privateKey, 256)
	const hkdf = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey'])
	// One key per direction, so a captured response cannot be sent back as a request.
	const direction = (info: string, usage: KeyUsage) => subtle.deriveKey(
		{ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(info) },
		hkdf,
		{ name: 'AES-GCM', length: 256 },
		false,
		[usage],
	)

	return {
		sealKey: await direction(HKDF_INFO_REQUEST, 'encrypt'),
		openKey: await direction(HKDF_INFO_RESPONSE, 'decrypt'),
		clientKey: toBase64(new Uint8Array(await subtle.exportKey('spki', pair.publicKey))),
	}
}

function createCipher(serverPublicKey: string) {
	let agreed: ReturnType<typeof agreeKey> | null = null

	const session = (): ReturnType<typeof agreeKey> => {
		// Rejects rather than sending plaintext. `crypto.subtle` exists only in a secure
		// context, so the likely cause is a deployment served over plain http.
		if (!globalThis.crypto?.subtle) {
			return Promise.reject(new Error('[dynamic-ui] Encryption is configured but WebCrypto is unavailable. It requires HTTPS or localhost.'))
		}
		return (agreed ??= agreeKey(serverPublicKey))
	}

	const seal = async (plain: BufferSource) => {
		const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
		const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, (await session()).sealKey, plain))
		return { iv, data }
	}

	return {
		session,

		async encrypt(plaintext: string): Promise<PayloadEnvelope> {
			const { iv, data } = await seal(new TextEncoder().encode(plaintext))
			return { [MARKER]: 1, iv: toBase64(iv), data: toBase64(data) }
		},

		async decrypt(envelope: PayloadEnvelope): Promise<string> {
			const plain = await crypto.subtle.decrypt(
				{ name: 'AES-GCM', iv: fromBase64(envelope.iv) },
				(await session()).openKey,
				fromBase64(envelope.data),
			)
			return new TextDecoder().decode(plain)
		},

		/** A sealed download: iv + ciphertext + tag over `<content type>\n<bytes>`. */
		async decryptDownload(sealed: Blob): Promise<Blob> {
			const bytes = new Uint8Array(await sealed.arrayBuffer())
			const plain = new Uint8Array(await crypto.subtle.decrypt(
				{ name: 'AES-GCM', iv: bytes.subarray(0, IV_BYTES) },
				(await session()).openKey,
				bytes.subarray(IV_BYTES),
			))
			const split = plain.indexOf(10)
			return new Blob([plain.subarray(split + 1)], { type: new TextDecoder().decode(plain.subarray(0, split)) })
		},

		/** `<iv>.<data>` in base64url, so no adapter or proxy has to escape it in a URL. */
		async encryptToken(plaintext: string): Promise<string> {
			const { iv, data } = await seal(new TextEncoder().encode(plaintext))
			return `${toBase64Url(iv)}.${toBase64Url(data)}`
		},

		/** iv + ciphertext + tag as one binary blob, so a file does not grow by base64's third. */
		async encryptBlob(blob: Blob): Promise<Blob> {
			const { iv, data } = await seal(await blob.arrayBuffer())
			return new Blob([iv, data], { type: 'application/octet-stream' })
		},
	}
}

type Cipher = ReturnType<typeof createCipher>

/**
 * One cipher per public key, however many wrappers exist: a host's inner wrapper has to
 * seal its token for the same client key the layer's outer wrapper already sent.
 *
 * On a global symbol because Vite's dev server can evaluate this module twice, which would
 * otherwise give each copy its own key (the same reason as DYNAMIC_UI_KEY in context.ts).
 */
function sharedCipher(publicKey: string): Cipher {
	const slot = Symbol.for('dynamic-ui-ciphers')
	const ciphers: Map<string, Cipher> = ((globalThis as any)[slot] ??= new Map())
	let cipher = ciphers.get(publicKey)
	if (!cipher) {
		cipher = createCipher(publicKey)
		ciphers.set(publicKey, cipher)
	}
	return cipher
}

/**
 * Move an `Authorization` header into a sealed `X-Dui-Auth`.
 *
 * A header rather than part of the body envelope, because a GET or a plain multipart
 * submit has no envelope to carry it.
 */
async function sealAuthorization(headers: Record<string, string> | undefined, cipher: Cipher) {
	const name = Object.keys(headers ?? {}).find((key) => key.toLowerCase() === 'authorization')
	if (!headers || !name || !headers[name]) return headers

	const { [name]: authorization, ...rest } = headers
	return { ...rest, [AUTH_HEADER]: await cipher.encryptToken(authorization) }
}

function isEnvelope(value: any): value is PayloadEnvelope {
	return value != null
		&& typeof value === 'object'
		&& value[MARKER] === 1
		&& typeof value.iv === 'string'
		&& typeof value.data === 'string'
}

/** Only what the adapter would itself send as JSON; a stream or buffer passes through. */
function isJsonBody(body: unknown): boolean {
	if (typeof body === 'string' || Array.isArray(body)) return true
	if (body === null || typeof body !== 'object') return false
	const proto = Object.getPrototypeOf(body)
	return proto === Object.prototype || proto === null || typeof (body as any).toJSON === 'function'
}

/**
 * The same query string ofetch would have built (one key per array item, objects as
 * JSON), so the backend's parse_str sees what it would have received unencrypted.
 */
function serialiseQuery(query: Record<string, any> = {}): string {
	const pair = (key: string, value: unknown) =>
		value === null || value === ''
			? encodeURIComponent(key)
			: `${encodeURIComponent(key)}=${encodeURIComponent(typeof value === 'object' ? JSON.stringify(value) : String(value))}`

	return Object.entries(query)
		.filter(([, value]) => value !== undefined)
		.flatMap(([key, value]) => (Array.isArray(value) ? value.map((item) => pair(key, item)) : [pair(key, value)]))
		.join('&')
}

async function encryptFormData(form: FormData, cipher: Cipher): Promise<FormData> {
	const fields: [string, string][] = []
	const files: { field: string; name: string; type: string; part: string }[] = []
	const sealed = new FormData()

	for (const [field, value] of form.entries()) {
		if (typeof value === 'string') {
			fields.push([field, value])
			continue
		}
		const part = `_dui_file_${files.length}`
		// The real name and type go inside the ciphertext; the part itself reveals neither.
		files.push({ field, name: value.name || 'file', type: value.type, part })
		sealed.append(part, await cipher.encryptBlob(value), 'file')
	}

	const envelope = await cipher.encrypt(JSON.stringify({ fields, files }))
	sealed.append(MARKER, '1')
	sealed.append('iv', envelope.iv)
	sealed.append('data', envelope.data)
	return sealed
}

/**
 * Decrypt a failed response in place, so `extractLaravelErrors()` and every `catch`
 * read a 422 as usual. Covers the shapes the library already handles: ofetch's
 * `response._data` (its `data` is a getter onto that), axios's `response.data`, and
 * xhrUpload's plain `data`.
 */
async function decryptError(error: any, cipher: Cipher): Promise<void> {
	for (const [holder, key] of [[error?.response, '_data'], [error?.response, 'data'], [error, 'data']] as const) {
		const value = holder?.[key]
		if (value == null) continue

		const opened = await openResponse(value, cipher)
		if (opened === value) continue

		holder[key] = opened
		if (!error.message && opened?.message) error.message = opened.message
	}
}

/**
 * A response body as the caller should see it, whichever way it was sealed.
 *
 * A JSON Blob is the failed download: `responseType: "blob"` gets its 4xx as a Blob too,
 * and that Blob has to hold readable JSON, as it would with no encryption.
 */
async function openResponse(value: any, cipher: Cipher): Promise<any> {
	if (isEnvelope(value)) return JSON.parse(await cipher.decrypt(value))
	if (typeof Blob === 'undefined' || !(value instanceof Blob)) return value
	if (value.type.startsWith(SEALED_TYPE)) return cipher.decryptDownload(value)
	if (!value.type.includes('json')) return value

	let parsed: unknown
	try {
		parsed = JSON.parse(await value.text())
	}
	catch {
		return value
	}
	return isEnvelope(parsed) ? new Blob([await cipher.decrypt(parsed)], { type: value.type }) : value
}

/** The request's real address, as far as this layer can tell. */
function addressOf(url: string, baseURL: string | undefined): { origin: string; path: string } {
	const full = /^https?:\/\//i.test(url)
		? url
		: baseURL
			? `${baseURL.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
			: ''

	try {
		const parsed = new URL(full)
		return { origin: parsed.origin, path: parsed.pathname }
	}
	catch {
		// A relative URL with no absolute base. The backend matches a stamp's path by its
		// end, so this still binds; only hiding the path needs an origin.
		return { origin: '', path: `/${url.split(/[?#]/)[0].replace(/^\/+/, '')}` }
	}
}

async function sha256(value: string): Promise<string> {
	if (!value) return ''
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The sealed `data` of a body, the part a stamp binds: JSON and multipart alike. */
function sealedBodyOf(body: unknown): string {
	if (isEnvelope(body)) return body.data
	if (typeof FormData !== 'undefined' && body instanceof FormData && body.has(MARKER)) {
		return String(body.get('data') ?? '')
	}
	return ''
}

/**
 * This one request's stamp (§17.8): single-use, and bound to its method, path, query, body
 * and token, so a captured copy cannot be sent again or attached to anything else. Only
 * this client can make one for its key, because that takes its private key.
 */
function stampFor(
	cipher: Cipher,
	request: { method?: string; path: string; query?: string; body?: unknown; auth?: string | null },
): Promise<string> {
	const id = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('')

	return Promise.all([sha256(request.query ?? ''), sha256(sealedBodyOf(request.body)), sha256(request.auth ?? '')])
		.then(([q, b, a]) => cipher.encryptToken(JSON.stringify({
			t: Math.floor(Date.now() / 1000),
			n: id,
			m: (request.method ?? 'GET').toUpperCase(),
			p: request.path,
			q,
			b,
			a,
		})))
}

/** The query and body of a request as they go on the wire. */
async function sealPayload(url: string, query: Record<string, any> | undefined, body: unknown, cipher: Cipher, options: WithEncryptionOptions) {
	const sealText = options.encryptText !== false

	let sealedBody = body
	if (typeof FormData !== 'undefined' && body instanceof FormData) {
		if (options.encryptMultipart) sealedBody = await encryptFormData(body, cipher)
	}
	else if (sealText && isJsonBody(body)) {
		sealedBody = await cipher.encrypt(typeof body === 'string' ? body : JSON.stringify(body))
	}

	const [path, urlQuery] = url.split('#')[0].split(/\?(.*)/s)
	const plainQuery = sealText ? [urlQuery, serialiseQuery(query)].filter(Boolean).join('&') : ''

	return {
		target: plainQuery ? path : url,
		// Undefined leaves the caller's own query alone: nothing to seal, or text is off.
		query: plainQuery ? { [MARKER]: await cipher.encryptToken(plainQuery) } : undefined,
		body: sealedBody,
	}
}

/**
 * The same encryption as `withEncryption()`, as `ofetch` hooks, for a host whose client
 * attaches its token in `onRequest`. Those hooks run after any wrapper has finished, so
 * a wrapper never sees that token; these see it as long as they are listed AFTER it:
 *
 *     const encryption = useEncryptionHooks() // from the layer, set up for this deploy
 *     ofetch.create({
 *       onRequest: [addTokenAndLocale, encryption.onRequest],
 *       onResponse: [encryption.onResponse, finishLoadingBar],
 *     })
 *
 * This also covers every `api(...)` call in the host with no change at the call site.
 * Typed loosely so `core/` does not depend on ofetch. With no key, both hooks do nothing.
 */
export function encryptionHooks(source: EncryptionOptionsSource) {
	const read = () => (typeof source === 'function' ? source() : source)
	const publicKey = (read().publicKey ?? '').trim()
	if (!publicKey) return { onRequest: () => {}, onResponse: () => {} }

	const cipher = sharedCipher(publicKey)

	return {
		async onRequest(context: { request: unknown; options: any }) {
			const options = read()
			const headers: Headers = context.options.headers
			const authorization = headers.get('authorization')

			// Before the session check below, so a bad key or missing WebCrypto rejects here
			// rather than sending anything.
			const { clientKey } = await cipher.session()

			if (authorization) {
				headers.delete('authorization')
				headers.set(AUTH_HEADER, await cipher.encryptToken(authorization))
			}

			// A Request object cannot have its URL rewritten; this client passes strings.
			if (typeof context.request !== 'string') {
				throw new Error('[dynamic-ui] encryptionHooks() needs a string URL.')
			}
			let url = context.request

			// Otherwise it came through the layer's withEncryption(), which sealed the rest.
			if (!headers.has(KEY_HEADER)) {
				headers.set(KEY_HEADER, clientKey)
				if (options.encryptText !== false) headers.set(HEADER, '1')

				const { target, query, body } = await sealPayload(url, context.options.query, context.options.body, cipher, options)
				url = target
				if (query) context.options.query = query
				context.options.body = body
			}

			// Last, and always here: only this hook sees the final token and the real baseURL.
			if (!headers.has(ROUTE_HEADER)) {
				const address = addressOf(url, context.options.baseURL)

				headers.set(STAMP_HEADER, await stampFor(cipher, {
					method: context.options.method,
					path: address.path,
					query: context.options.query?.[MARKER],
					body: context.options.body,
					auth: headers.get(AUTH_HEADER),
				}))

				if (options.hidePaths && address.origin) {
					headers.set(ROUTE_HEADER, await cipher.encryptToken(`${(context.options.method ?? 'GET').toUpperCase()} ${address.path}`))
					url = address.origin + TUNNEL_PATH
					context.options.baseURL = undefined
					context.options.method = 'POST'
				}
			}

			context.request = url
		},

		// On `onResponse` for failures too: ofetch builds its error from `_data` afterwards,
		// so a 422 reaches the caller decrypted.
		async onResponse({ response }: { response: any }) {
			response._data = await openResponse(response._data, cipher)
		},
	}
}

/**
 * Wrap an HTTP adapter so its requests and JSON responses are encrypted. With no key it
 * returns the adapter untouched. The layer applies this to the library's own requests;
 * a host can wrap its own client with it too, so its login or profile calls match.
 *
 * A download (`responseType: "blob"`) is sealed too, and the caller gets the original
 * Blob. The filename is not sent, so the caller names the file, as useTableExport does.
 */
export function withEncryption(http: DynamicUiHttp, source: EncryptionOptionsSource): DynamicUiHttp {
	const read = () => (typeof source === 'function' ? source() : source)
	const publicKey = (read().publicKey ?? '').trim()
	if (!publicKey) return http

	const cipher = sharedCipher(publicKey)

	// Stamped by whichever layer runs last, since each one rewrites it. Hiding the path is
	// the final step, and needs the real address.
	const finish = async (url: string, o: DynamicUiHttpOptions): Promise<[string, DynamicUiHttpOptions]> => {
		if (o.headers?.[ROUTE_HEADER]) return [url, o]

		const options = read()
		const address = addressOf(url, options.baseURL)
		const stamp = await stampFor(cipher, {
			method: o.method,
			path: address.path,
			query: o.query?.[MARKER],
			body: o.body,
			auth: o.headers?.[AUTH_HEADER],
		})
		const next: DynamicUiHttpOptions & { headers: Record<string, string> } = {
			...o,
			headers: { ...o.headers, [STAMP_HEADER]: stamp },
		}

		if (!options.hidePaths || !address.origin) return [url, next]

		next.headers[ROUTE_HEADER] = await cipher.encryptToken(`${(o.method ?? 'GET').toUpperCase()} ${address.path}`)
		return [address.origin + TUNNEL_PATH, { ...next, method: 'POST' }]
	}

	return (async (url: string, o: DynamicUiHttpOptions = {}) => {
		// An outer withEncryption already sealed the rest: the layer wraps `$dynamicUiHttp`,
		// and a host's adapter may add its token and call a wrapped client of its own. Only
		// that token and the last step are left to do.
		if (o.headers?.[KEY_HEADER]) {
			return http(...await finish(url, { ...o, headers: await sealAuthorization(o.headers, cipher) }))
		}

		// Up front, so a bad key or a missing WebCrypto rejects on GETs too, and because
		// every request has to carry the client's public key.
		const { clientKey } = await cipher.session()
		const options = read()

		const next: DynamicUiHttpOptions = {
			...o,
			headers: { ...(await sealAuthorization(o.headers, cipher)), [KEY_HEADER]: clientKey },
		}

		const { target, query, body } = await sealPayload(url, o.query, o.body, cipher, options)
		if (query) next.query = query
		if (body !== o.body) {
			next.body = body
			if (!(body instanceof FormData)) next.contentType = 'application/json'
		}

		if (options.encryptText !== false) next.headers = { ...next.headers, [HEADER]: '1' }

		let response: any
		try {
			response = await http(...await finish(target, next))
		}
		catch (error) {
			// An undecryptable error body must not hide the original failure.
			await decryptError(error, cipher).catch(() => {})
			throw error
		}

		// Decided by the body rather than a response header: a cross-origin client cannot
		// read a custom header unless CORS exposes it. A plain answer is accepted, since
		// routes outside the middleware and adapters that drop the header produce one.
		return openResponse(response, cipher)
	}) as DynamicUiHttp
}
