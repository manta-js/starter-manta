import {mkdtemp, writeFile, rm, stat} from "node:fs/promises"
import {join} from "node:path"
import {tmpdir} from "node:os"
import assert from "node:assert/strict"
import test from "node:test"

let importSequence = 0
async function configuredCache(value: string | undefined) {
  const previousGraph=process.env.MANTA_BUILD_GRAPH
  delete process.env.MANTA_BUILD_GRAPH
  const previous = process.env.MANTA_BUILD_CACHE
  if (value === undefined) delete process.env.MANTA_BUILD_CACHE
  else process.env.MANTA_BUILD_CACHE = value
  try {
    const { default: configure } = await import(new URL(`../next.config.ts?cache-test=${++importSequence}`, import.meta.url).href)
    const config=typeof configure==="function"?await configure():configure
    const original = { cache: { type: "filesystem", name: "sentinel" } }
    const result = config.webpack ? config.webpack(original, {}) : original
    assert.equal(result, original, "Return the original webpack config")
    return { result, hook: config.webpack, hasHook: typeof config.webpack === "function" }
  } finally {
    if(previousGraph===undefined)delete process.env.MANTA_BUILD_GRAPH
    else process.env.MANTA_BUILD_GRAPH=previousGraph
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

test("production startup does not read a changed source composition",async()=>{
 const {default:configure}=await import("../next.config.ts")
 const temp=await mkdtemp(join(tmpdir(),"built-composition-")),previous=process.cwd()
 try{
  await writeFile(join(temp,"storefront.config.mjs"),'throw new Error("Changed source configuration must wait for a rebuild")')
  const manifest=new URL("../.manta/generated/manifest.ts",import.meta.url)
  const before=await stat(manifest,{bigint:true})
  process.chdir(temp)
  assert.ok(await configure("phase-production-server"))
  const after=await stat(manifest,{bigint:true})
  assert.equal(after.ino,before.ino)
  assert.equal(after.mtimeNs,before.mtimeNs)
 }finally{process.chdir(previous);await rm(temp,{recursive:true,force:true})}
})
