import { onBeforeUnmount, ref, shallowRef } from "vue";
import { useDynamicUi } from "../context";
import { builtInLanguage } from "../i18n/builtInMessages";

/**
 * Voice dictation for a text field — the user speaks Arabic, English or Kurdish
 * and the words land in the input.
 *
 * Two engines, chosen PER LANGUAGE:
 *
 *   browser — the Web Speech API (`SpeechRecognition`). Free, instant, shows
 *             words as they are spoken, and no audio is uploaded by us. Used for
 *             languages the browser can dictate (English and Arabic on Chromium).
 *   server  — MediaRecorder → POST to `transcribeUrl` → text. For languages in
 *             `serverLanguages`: Central Kurdish (Sorani), which browsers do not
 *             reliably recognise, goes to the backend's speech driver (Google
 *             Speech-to-Text lists `ckb-IQ`). Also the fallback for EVERY
 *             language on a browser with no SpeechRecognition (Firefox).
 *
 * A language whose engine cannot run here (no transcribe URL configured, no
 * microphone API) is reported as unavailable up front, rather than failing after
 * the user has finished talking.
 */

export type VoiceEngine = "browser" | "server";
export type VoiceStatus = "idle" | "listening" | "recording" | "transcribing";
export type VoiceError = "unsupported" | "denied" | "no-speech" | "network" | "failed";

/** `dynamic-ui.voice` as the backend sends it (ticket `meta.voice`) or the host configures it. */
export interface VoiceSettings {
	enabled?: boolean;
	/** App code → BCP-47 tag: `{ en: "en-US", ar: "ar-IQ", ku: "ckb-IQ" }`. */
	languages?: Record<string, string>;
	/** Codes that must go through the server. */
	serverLanguages?: string[];
	/** Server transcription endpoint; absent → server languages are unavailable. */
	transcribeUrl?: string | null;
	/** Recording stops by itself after this many seconds. */
	maxSeconds?: number;
}

export interface VoiceLanguage {
	code: string;
	locale: string;
	/** Native name — the user picks the language they SPEAK, whatever the UI is in. */
	name: string;
	engine: VoiceEngine;
	available: boolean;
}

export interface DictationResult {
	text: string;
	language: string;
	engine: VoiceEngine;
}

export const DEFAULT_VOICE_LANGUAGES: Record<string, string> = { en: "en-US", ar: "ar-IQ", ku: "ckb-IQ" };

const NATIVE_NAMES: Record<string, string> = { en: "English", ar: "العربية", ku: "کوردی" };

const STORAGE_KEY = "dui:voice-language";

function recognitionCtor(): any {
	if (typeof window === "undefined") return null;
	return (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null;
}

export function browserDictationSupported(): boolean {
	return recognitionCtor() !== null;
}

export function recordingSupported(): boolean {
	return typeof window !== "undefined"
		&& typeof (window as any).MediaRecorder !== "undefined"
		&& !!navigator.mediaDevices?.getUserMedia;
}

/** Merge the host's settings with a screen's own (ticket meta wins). */
export function mergeVoiceSettings(...sources: (VoiceSettings | null | undefined)[]): VoiceSettings {
	const out: VoiceSettings = {};
	for (const source of sources) {
		if (!source) continue;
		for (const [key, value] of Object.entries(source)) {
			if (value !== undefined && value !== null && value !== "") (out as any)[key] = value;
		}
	}
	return out;
}

/** The languages to offer, each with the engine it would use HERE and whether it can run. */
export function voiceLanguages(settings: VoiceSettings, only?: string[] | null): VoiceLanguage[] {
	const map = settings.languages && Object.keys(settings.languages).length ? settings.languages : DEFAULT_VOICE_LANGUAGES;
	const server = settings.serverLanguages ?? ["ku"];
	const browser = browserDictationSupported();

	return Object.entries(map)
		.filter(([code]) => !only?.length || only.includes(code))
		.map(([code, locale]) => {
			const engine: VoiceEngine = server.includes(code) || !browser ? "server" : "browser";
			return {
				code,
				locale,
				name: NATIVE_NAMES[code] ?? code.toUpperCase(),
				engine,
				available: engine === "browser" ? browser : !!settings.transcribeUrl && recordingSupported(),
			};
		});
}

/**
 * Append dictated text to what is already in the field, with one space between —
 * dictation adds to a message, it never replaces what the user typed.
 */
export function appendDictation(current: unknown, text: string): string {
	const before = String(current ?? "").replace(/\s+$/, "");
	const added = text.trim();
	if (!added) return before;
	return before ? `${before} ${added}` : added;
}

/**
 * Fold a recognition session's result segments into ONE transcript, dropping the
 * repeats some engines send.
 *
 * Desktop Chrome gives each phrase once, as its own segment ("I am", "Aziz").
 * Chrome on ANDROID does not: with `continuous` on, a segment can be re-sent as a
 * new final result ("انا", "انا", "انا"), or carry the whole sentence so far
 * ("انا", "انا عزیز"). Appending every final result therefore typed each word two
 * or three times — one word looked fine, a sentence came out "انا انا انا عزیز
 * عزیز عزیز". So a segment that EXTENDS the transcript replaces it, a segment the
 * transcript already ENDS with is skipped, and only anything else is appended.
 * Matches are on whole words, so "I" followed by "It is" is not read as a repeat.
 */
export function mergeDictationSegments(segments: string[]): string {
	let out = "";
	for (const raw of segments) {
		const segment = String(raw ?? "").replace(/\s+/g, " ").trim();
		if (!segment) continue;
		if (!out || segment === out || segment.startsWith(`${out} `)) out = segment;
		else if (!out.endsWith(` ${segment}`)) out = `${out} ${segment}`;
	}
	return out;
}

/** A recording container the browser can produce AND the speech APIs decode. */
function recorderMimeType(): string | undefined {
	const MR = (window as any).MediaRecorder;
	return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MR.isTypeSupported?.(t));
}

export function useVoiceInput(options: {
	/** Read per start, so a settings object that arrives later (ticket meta) is honoured. */
	settings: () => VoiceSettings;
	/** Called with each finished piece of text. */
	onText: (result: DictationResult) => void;
}) {
	const { http, config, tr } = useDynamicUi();

	const status = ref<VoiceStatus>("idle");
	const interim = ref("");
	const error = ref<VoiceError | null>(null);
	const language = ref<string>(initialLanguage());
	/** Seconds recorded so far (server engine). */
	const elapsed = ref(0);

	const recognition = shallowRef<any>(null);
	let recorder: any = null;
	let stream: MediaStream | null = null;
	let chunks: Blob[] = [];
	let timer: ReturnType<typeof setInterval> | null = null;
	let cancelled = false;

	function initialLanguage(): string {
		try {
			const saved = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
			if (saved) return saved;
		} catch {
			// Storage blocked (private mode, a sandboxed preview) — use the UI language.
		}
		// The interface language is the best first guess at the spoken one.
		return builtInLanguage(config.locale) ?? "en";
	}

	const setLanguage = (code: string) => {
		language.value = code;
		try {
			localStorage.setItem(STORAGE_KEY, code);
		} catch {
			// Not remembered; still used for this session.
		}
	};

	const languages = () => voiceLanguages(options.settings());
	const current = () => languages().find((l) => l.code === language.value) ?? languages().find((l) => l.available) ?? null;

	const busy = () => status.value !== "idle";

	const errorMessage = (e: VoiceError | null): string => {
		switch (e) {
			case "unsupported": return tr("voice.unsupported", "Voice input isn't available for this language here.");
			case "denied": return tr("voice.denied", "Microphone access was blocked.");
			case "no-speech": return tr("voice.no_speech", "No speech was heard. Try again.");
			case "network": return tr("voice.network", "Voice input needs a connection.");
			case "failed": return tr("voice.failed", "Couldn't turn the recording into text.");
			default: return "";
		}
	};

	// ---- Browser engine ------------------------------------------------------

	function startBrowser(lang: VoiceLanguage) {
		const Ctor = recognitionCtor();
		const rec = new Ctor();
		rec.lang = lang.locale;
		rec.continuous = true;
		rec.interimResults = true;

		// Words of this session already handed to `onText`. Each event rebuilds the
		// whole transcript from ALL results (not just from `resultIndex`, which
		// Android also gets wrong) and only the words past this count are new —
		// see mergeDictationSegments for the repeats this absorbs.
		let delivered = 0;

		rec.onresult = (event: any) => {
			const finals: string[] = [];
			const all: string[] = [];
			for (let i = 0; i < event.results.length; i++) {
				const result = event.results[i];
				const text = result[0]?.transcript ?? "";
				if (result.isFinal) finals.push(text);
				all.push(text);
			}

			const finalWords = mergeDictationSegments(finals).split(" ").filter(Boolean);
			if (finalWords.length > delivered) {
				const text = finalWords.slice(delivered).join(" ");
				delivered = finalWords.length;
				options.onText({ text, language: lang.code, engine: "browser" });
			}

			interim.value = mergeDictationSegments(all).split(" ").filter(Boolean).slice(delivered).join(" ");
		};

		rec.onerror = (event: any) => {
			error.value = ({
				"not-allowed": "denied",
				"service-not-allowed": "denied",
				"language-not-supported": "unsupported",
				"no-speech": "no-speech",
				network: "network",
				aborted: null,
			} as Record<string, VoiceError | null>)[event.error] ?? "failed";
		};

		// Chrome ends a session on its own after a pause; that is "done", not an error.
		rec.onend = () => {
			interim.value = "";
			recognition.value = null;
			status.value = "idle";
		};

		recognition.value = rec;
		status.value = "listening";
		rec.start();
	}

	// ---- Server engine -------------------------------------------------------

	async function startServer(lang: VoiceLanguage) {
		const settings = options.settings();
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			error.value = "denied";
			return;
		}

		const mimeType = recorderMimeType();
		const MR = (window as any).MediaRecorder;
		recorder = mimeType ? new MR(stream, { mimeType }) : new MR(stream);
		chunks = [];
		cancelled = false;

		recorder.ondataavailable = (e: BlobEvent) => {
			if (e.data?.size) chunks.push(e.data);
		};
		recorder.onstop = () => upload(lang, settings, recorder.mimeType || mimeType || "audio/webm");

		recorder.start();
		status.value = "recording";
		elapsed.value = 0;

		const max = Math.max(5, settings.maxSeconds ?? 55);
		timer = setInterval(() => {
			elapsed.value += 1;
			if (elapsed.value >= max) stop();
		}, 1000);
	}

	async function upload(lang: VoiceLanguage, settings: VoiceSettings, mimeType: string) {
		releaseMic();
		if (cancelled || !chunks.length) {
			status.value = "idle";
			return;
		}

		status.value = "transcribing";
		const extension = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
		const body = new FormData();
		body.append("audio", new File(chunks, `speech.${extension}`, { type: mimeType.split(";")[0] }));
		body.append("language", lang.code);

		try {
			const res = await http<{ text?: string }>(settings.transcribeUrl!, {
				method: "POST",
				body,
				contentType: "multipart/form-data",
			});
			const text = (res?.text ?? "").trim();
			if (text) options.onText({ text, language: lang.code, engine: "server" });
			else error.value = "no-speech";
		} catch {
			error.value = "failed";
		} finally {
			chunks = [];
			status.value = "idle";
		}
	}

	function releaseMic() {
		if (timer) clearInterval(timer);
		timer = null;
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
	}

	// ---- Public API ----------------------------------------------------------

	async function start(code?: string) {
		if (busy()) return;
		if (code) setLanguage(code);
		error.value = null;
		interim.value = "";

		const lang = current();
		if (!lang || !lang.available) {
			error.value = "unsupported";
			return;
		}

		try {
			if (lang.engine === "browser") startBrowser(lang);
			else await startServer(lang);
		} catch {
			releaseMic();
			status.value = "idle";
			error.value = "failed";
		}
	}

	/** Finish: the browser engine delivers its last words, the server engine uploads. */
	function stop() {
		if (status.value === "listening") recognition.value?.stop();
		else if (status.value === "recording") recorder?.state !== "inactive" && recorder?.stop();
	}

	/** Abandon: nothing is inserted and nothing is uploaded. */
	function cancel() {
		cancelled = true;
		if (status.value === "listening") recognition.value?.abort();
		else if (status.value === "recording") recorder?.state !== "inactive" && recorder?.stop();
		releaseMic();
	}

	const toggle = () => (busy() ? stop() : start());

	onBeforeUnmount(cancel);

	return {
		status,
		interim,
		error,
		elapsed,
		language,
		languages,
		current,
		setLanguage,
		start,
		stop,
		cancel,
		toggle,
		errorMessage,
	};
}
