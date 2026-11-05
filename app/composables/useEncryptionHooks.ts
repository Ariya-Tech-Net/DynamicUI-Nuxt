import { encryptionHooks } from "@ariyatech/dynamic-ui/utils/payloadCipher";
import { useEncryptionOptions } from "./useEncryptionOptions";

/**
 * `encryptionHooks()` set up for this deploy (NUXT_INTEGRATION.md §17), for a host's own
 * `ofetch` client. With no key both hooks do nothing, so a host can wire this in once:
 *
 *     const encryption = useEncryptionHooks();
 *     ofetch.create({
 *       onRequest: [addTokenAndLocale, encryption.onRequest],
 *       onResponse: [encryption.onResponse, finishLoadingBar],
 *     });
 */
export const useEncryptionHooks = () => encryptionHooks(useEncryptionOptions());
