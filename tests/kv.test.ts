import assert from "node:assert/strict"
import { test } from "node:test"
import { InMemoryKVAdapter, type KVAdapter, type KVStoreValue } from "payload"
import type { AssertEqual } from "@cutticat/types"
import {
  deleteKeys,
  getValues,
  keysMatching,
  keysStartingWith,
  keysWhere,
  type RunOnceResult,
  runOnce,
  setValues,
} from "#/kv.ts"

test("setValues stores every entry before it resolves", async () => {
  const kv = new InMemoryKVAdapter()

  await setValues(
    kv,
    new Map<string, KVStoreValue>([
      ["a", 1],
      ["b", { on: true }],
    ])
  )

  assert.equal(await kv.get("a"), 1)
  assert.deepEqual(await kv.get("b"), { on: true })
})

test("setValues rejects when the store fails", async () => {
  const kv = failingStore()

  await assert.rejects(setValues(kv, [["a", 1]]), /store is down/)
})

test("getValues keeps the order of keys and gives undefined for a missing key", async () => {
  const kv = await storeWith({ a: 1, c: 3 })

  assert.deepEqual(await getValues<number>(kv, ["c", "b", "a"]), [3, undefined, 1])
  assert.deepEqual(await getValues(kv, []), [])
})

test("deleteKeys deletes every key before it resolves and skips missing ones", async () => {
  const kv = await storeWith({ a: 1, b: 2, c: 3 })

  await deleteKeys(kv, ["a", "c", "missing"])

  assert.deepEqual(await kv.keys(), ["b"])
})

test("deleteKeys rejects when the store fails", async () => {
  const kv = failingStore()

  await assert.rejects(deleteKeys(kv, ["a"]), /store is down/)
})

test("keysWhere, keysStartingWith and keysMatching filter the keys", async () => {
  const kv = await storeWith({ "seed:icons:a": true, "seed:types:b": true, cache: true })

  assert.deepEqual(await keysWhere(kv, key => key.length === 5), ["cache"])
  assert.deepEqual(await keysStartingWith(kv, "seed:"), ["seed:icons:a", "seed:types:b"])
  assert.deepEqual(await keysMatching(kv, /:types:/), ["seed:types:b"])
})

test("keysMatching ignores the g and y flags and keeps lastIndex", async () => {
  const kv = await storeWith({ "seed:a": true, "seed:b": true })
  const global = /seed:/g
  const sticky = /seed:/y
  global.lastIndex = 3
  sticky.lastIndex = 3

  assert.deepEqual(await keysMatching(kv, global), ["seed:a", "seed:b"])
  assert.deepEqual(await keysMatching(kv, sticky), ["seed:a", "seed:b"])
  assert.equal(global.lastIndex, 3)
  assert.equal(sticky.lastIndex, 3)
})

test("runOnce runs the task until it succeeds and then skips it", async () => {
  const kv = new InMemoryKVAdapter()
  let runs = 0

  await assert.rejects(
    runOnce(kv, "seed:a", () => {
      runs++
      throw new Error("seed failed")
    }),
    /seed failed/
  )
  assert.equal(await kv.has("seed:a"), false)

  assert.deepEqual(await runOnce(kv, "seed:a", async () => ++runs), { ran: true, result: 2 })
  assert.deepEqual(await runOnce(kv, "seed:a", () => ++runs), { ran: false })
  assert.equal(runs, 2)
  assert.equal(await kv.get("seed:a"), true)
})

test("runOnce rejects and runs the task again when the store fails to save the key", async () => {
  const kv = failingStore()
  let runs = 0

  await assert.rejects(
    runOnce(kv, "seed:a", () => runs++),
    /store is down/
  )
  await assert.rejects(
    runOnce(kv, "seed:a", () => runs++),
    /store is down/
  )
  assert.equal(runs, 2)
})

const values = getValues<number>(new InMemoryKVAdapter(), ["a"])

const asyncRun = runOnce(new InMemoryKVAdapter(), "a", async () => 1)
const syncRun = runOnce(new InMemoryKVAdapter(), "a", () => "done")

export type KVCases = [
  AssertEqual<Awaited<typeof values>, (number | undefined)[]>,
  AssertEqual<Awaited<typeof asyncRun>, RunOnceResult<number>>,
  AssertEqual<Awaited<typeof syncRun>, RunOnceResult<string>>,
]

/**
 * Builds an in-memory store with the given entries.
 *
 * @param entries - Keys and values.
 * @returns The store.
 */
async function storeWith(entries: Record<string, KVStoreValue>): Promise<KVAdapter> {
  const kv = new InMemoryKVAdapter()
  for (const [key, value] of Object.entries(entries)) await kv.set(key, value)
  return kv
}

/**
 * Builds a store whose writes fail.
 *
 * @returns The store.
 */
function failingStore(): KVAdapter {
  const kv = new InMemoryKVAdapter()
  const fail = () => Promise.reject(new Error("store is down"))
  kv.set = fail
  kv.delete = fail
  return kv
}
