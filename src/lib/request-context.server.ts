import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";

const nonceStore = new AsyncLocalStorage<string>();
export const getRequestNonce = () => nonceStore.getStore();
export const createRequestNonce = () => randomBytes(18).toString("base64");
export const withRequestNonce = <T>(nonce: string, run: () => T) => nonceStore.run(nonce, run);
