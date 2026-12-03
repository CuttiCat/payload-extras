import type { KVAdapter, KVStoreValue } from "payload"

/**
 * Stores several entries in a Payload KV store (`payload.kv`), all at once.
 *
 * The writes run in parallel and outside a transaction: when one fails, the others may already
 * be stored. Keep keys unique, two writes of one key race.
 *
 * @param kv - KV store.
 * @param entries - Key and value pairs, such as a `Map` or an array of tuples.
 * @returns A promise that resolves once every value is stored.
 * @throws {Error} When the store fails a write; the first error passes through as is.
 */
export async function setValues(
  kv: KVAdapter,
  entries: Iterable<readonly [string, KVStoreValue]>
): Promise<void> {
  await Promise.all(Array.from(entries, ([key, value]) => kv.set(key, value)))
}

/**
 * Reads several keys from a Payload KV store, all at once.
 *
 * @typeParam T - Value type. Not checked: the store returns what was saved under the key.
 * @param kv - KV store.
 * @param keys - Keys to read.
 * @returns Values in the order of `keys`, `undefined` for a missing key.
 * @throws {Error} When the store fails a read; the first error passes through as is.
 */
export async function getValues<T extends KVStoreValue>(
  kv: KVAdapter,
  keys: Iterable<string>
): Promise<(T | undefined)[]> {
  return Promise.all(Array.from(keys, async key => (await kv.get<T>(key)) ?? undefined))
}

/**
 * Deletes several keys from a Payload KV store, all at once. A missing key is skipped.
 *
 * The deletes run in parallel and outside a transaction: when one fails, the others may already
 * be done.
 *
 * @param kv - KV store.
 * @param keys - Keys to delete.
 * @returns A promise that resolves once every key is deleted.
 * @throws {Error} When the store fails a delete; the first error passes through as is.
 */
export async function deleteKeys(kv: KVAdapter, keys: Iterable<string>): Promise<void> {
  await Promise.all(Array.from(keys, key => kv.delete(key)))
}

/**
 * Lists the keys of a Payload KV store that pass a check.
 *
 * Reads all keys: the KV adapter has no filtered listing.
 *
 * @param kv - KV store.
 * @param predicate - Check for one key.
 * @returns Matching keys, in the order the store lists them.
 * @throws {Error} When the store fails to list the keys or `predicate` throws.
 */
export async function keysWhere(
  kv: KVAdapter,
  predicate: (key: string) => boolean
): Promise<string[]> {
  return (await kv.keys()).filter(key => predicate(key))
}

/**
 * Lists the keys of a Payload KV store that start with a prefix.
 *
 * @param kv - KV store.
 * @param prefix - Key prefix, case-sensitive.
 * @returns Matching keys, in the order the store lists them.
 * @throws {Error} When the store fails to list the keys.
 */
export async function keysStartingWith(kv: KVAdapter, prefix: string): Promise<string[]> {
  return keysWhere(kv, key => key.startsWith(prefix))
}

/**
 * Lists the keys of a Payload KV store that a regular expression matches anywhere in the key.
 *
 * The `g` and `y` flags are ignored, and `lastIndex` of `regex` is left as it was.
 *
 * @param kv - KV store.
 * @param regex - Pattern; anchor it with `^` and `$` to match a whole key.
 * @returns Matching keys, in the order the store lists them.
 * @throws {Error} When the store fails to list the keys.
 */
export async function keysMatching(kv: KVAdapter, regex: RegExp): Promise<string[]> {
  const pattern = new RegExp(regex.source, regex.flags.replace(/[gy]/g, ""))
  return keysWhere(kv, key => pattern.test(key))
}

/**
 * Outcome of {@link runOnce}: whether the task ran and, when it did, what it returned.
 *
 * @typeParam T - Task result, awaited.
 */
export type RunOnceResult<T> = { ran: true; result: T } | { ran: false }

/**
 * Runs a task once per Payload KV store: skips it when `key` is set, and sets `key` to `true`
 * after the task succeeds. Fits seeds that must not bring back what an editor deleted.
 *
 * A failed task leaves `key` unset, so the next call runs it again; the error is rethrown. Calls
 * with one key at the same time may both run the task. The store writes outside transactions:
 * when the task writes inside one that rolls back later, `key` stays set and the task does not
 * run again.
 *
 * @typeParam T - Task result, sync or a promise.
 * @param kv - KV store.
 * @param key - Key that marks the task as done.
 * @param task - Work to do once, sync or async.
 * @returns `{ ran: true, result }` with the awaited task result, or `{ ran: false }` when `key`
 * was already set.
 * @throws {Error} When the task or the store fails; the error passes through as is.
 */
export async function runOnce<T>(
  kv: KVAdapter,
  key: string,
  task: () => T
): Promise<RunOnceResult<Awaited<T>>> {
  if (await kv.has(key)) return { ran: false }

  const result = await task()
  await kv.set(key, true)
  return { ran: true, result }
}
