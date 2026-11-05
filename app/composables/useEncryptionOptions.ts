import { useRuntimeConfig, useState } from "#app";
import type { DynamicPlatform, WithEncryptionOptions } from "@ariyatech/dynamic-ui";

/**
 * What this deploy encrypts (NUXT_INTEGRATION.md §17.9), as a function read per request.
 *
 * The env holds only the key. The switches come with the platform payload, so an admin can
 * change them with no rebuild. Until that payload has arrived, as on the platform request
 * itself, the defaults apply: text on, the rest off.
 *
 * The state is read here, in setup, because the returned function runs inside a request,
 * where there is no Nuxt context left to look it up.
 */
export const useEncryptionOptions = (): (() => WithEncryptionOptions) => {
	const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, any>;
	const platform = useState<DynamicPlatform | null>("dui-platform", () => null);

	return () => {
		const switches = platform.value?.encryption;

		return {
			publicKey: cfg.encryptionPublicKey,
			encryptText: switches?.text !== false,
			encryptMultipart: Boolean(switches?.multipart),
			hidePaths: Boolean(switches?.hidePaths),
		};
	};
};
