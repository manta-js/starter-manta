import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import manifest from "../public/media/ASSETS.json" with { type: "json" }

test("all catalog and editorial images ship locally with Manta provenance", async () => {
  assert.equal(manifest.brand, "manta®")
  assert.equal(manifest.assets.length, 5)
  assert.equal(new Set(manifest.assets.map(asset => asset.file)).size, 5)
  for (const asset of manifest.assets) {
    assert.match(asset.file, /^manta-[a-z-]+\.webp$/)
    assert.match(asset.origin, /Generated original/)
    assert.ok(asset.width > 0)
    assert.ok(asset.height > 0)
    const bytes = await readFile(new URL(`../public/media/${asset.file}`, import.meta.url))
    assert.equal(bytes.byteLength, asset.bytes)
    assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.sha256)
  }
})
