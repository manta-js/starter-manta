import assert from "node:assert/strict"
import test from "node:test"

let importSequence = 0
async function configuredCache(value: string | undefined) {
  const previous = process.env.MANTA_BUILD_CACHE
  if (value === undefined) delete process.env.MANTA_BUILD_CACHE
  else process.env.MANTA_BUILD_CACHE = value
  try {
    const { default: config } = await import(new URL(`../next.config.ts?cache-test=${++importSequence}`, import.meta.url).href)
    const original = { cache: { type: "filesystem", name: "sentinel" } }
    const result = config.webpack ? config.webpack(original, {}) : original
    assert.equal(result, original, "Return the original webpack config")
    return { result, hook: config.webpack, hasHook: typeof config.webpack === "function" }
  } finally {
    if (previous === undefined) delete process.env.MANTA_BUILD_CACHE
    else process.env.MANTA_BUILD_CACHE = previous
  }
}

test("default build preserves the existing webpack cache", async () => {
  const { result, hook } = await configuredCache(undefined)
  assert.equal(hook, undefined, "Default Next config must not register custom webpack")
  assert.deepEqual(result.cache, { type: "filesystem", name: "sentinel" })
})

test("MANTA_BUILD_CACHE=false disables webpack cache on the actual Next config", async () => {
  const { result, hasHook } = await configuredCache("false")
  assert.equal(hasHook, true)
  assert.equal(result.cache, false)
})

test("other values preserve webpack cache", async () => {
  for (const value of ["true", "0", "FALSE", ""]) {
    const { result, hook } = await configuredCache(value)
    assert.equal(hook, undefined, "Only exact false may register custom webpack")
    assert.deepEqual(result.cache, { type: "filesystem", name: "sentinel" })
  }
})
