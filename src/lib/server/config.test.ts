import assert from "node:assert/strict"
import { test } from "node:test"
import { getConfig, getPublicConfig } from "./config.ts"

const standard = {
  MEDUSA_BACKEND_URL: "https://medusa.example",
  NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY: "pk_native",
  MEDUSA_REGION_ID: "reg_native",
  MEDUSA_SALES_CHANNEL_ID: "sc_native",
  MANTA_COOKIE_SECRET: "a-theme-secret-with-at-least-32-characters",
}
const legacy = {
  MANTA_BACKEND_URL: "https://legacy.example",
  MANTA_PUBLISHABLE_KEY: "pk_legacy",
  MANTA_REGION_ID: "reg_legacy",
  MANTA_SALES_CHANNEL_ID: "sc_legacy",
}
const keys = [...Object.keys(standard), ...Object.keys(legacy), "MANTA_COMMERCE_MODE", "MANTA_COOKIE_SECURE", "MANTA_DEPLOYMENT_B2C", "MANTA_DEPLOYMENT_MIXED", "MANTA_DEPLOYMENT_B2B"]

function withEnvironment(values: Record<string, string>, run: () => void) {
  const previous = new Map(keys.map(key => [key, process.env[key]]))
  for (const key of keys) delete process.env[key]
  Object.assign(process.env, values)
  try { run() }
  finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test("native Medusa configuration defaults to B2C and keeps theme secrets server-side", () => {
  withEnvironment(standard, () => {
    assert.deepEqual(getPublicConfig(), { mode: "b2c" })
    assert.deepEqual(getConfig(), {
      mode: "b2c", backend: "https://medusa.example", key: "pk_native",
      region: "reg_native", channel: "sc_native", secret: standard.MANTA_COOKIE_SECRET, secure: false,
    })
  })
})

test("existing CLI environment aliases remain compatible", () => {
  withEnvironment({ ...legacy, MANTA_COOKIE_SECRET: standard.MANTA_COOKIE_SECRET, MANTA_COMMERCE_MODE: "mixed" }, () => {
    const config = getConfig()
    assert.equal(config.backend, "https://legacy.example")
    assert.equal(config.key, "pk_legacy")
    assert.equal(config.region, "reg_legacy")
    assert.equal(config.channel, "sc_legacy")
    assert.equal(config.mode, "mixed")
  })
})

test("native names take precedence over every legacy alias", () => {
  withEnvironment({ ...legacy, ...standard }, () => {
    const config = getConfig()
    assert.equal(config.backend, "https://medusa.example")
    assert.equal(config.key, "pk_native")
    assert.equal(config.region, "reg_native")
    assert.equal(config.channel, "sc_native")
  })
})

test("the public contract contains only the configured mode", () => {
  for (const mode of ["b2c", "mixed", "b2b"]) {
    withEnvironment({ ...standard, MANTA_COMMERCE_MODE: mode, MANTA_DEPLOYMENT_B2C: "invalid-unused-link" }, () => {
      assert.deepEqual(getPublicConfig(), { mode })
    })
  }
  withEnvironment({ MANTA_COMMERCE_MODE: "retail" }, () => assert.throws(getPublicConfig, /Invalid MANTA_COMMERCE_MODE/))
})

test("missing connection values name the preferred Medusa variables", () => {
  for (const key of Object.keys(standard)) {
    const values: Record<string, string> = { ...standard }
    delete values[key]
    withEnvironment(values, () => assert.throws(getConfig, { message: `Missing ${key}` }))
  }
})

test("backend URLs reject malformed URLs, non-HTTP protocols and credentials", () => {
  for (const url of ["not-a-url", "ftp://medusa.example", "https://user:password@medusa.example"]) {
    withEnvironment({ ...standard, MEDUSA_BACKEND_URL: url, ...legacy }, () => assert.throws(getConfig))
  }
  withEnvironment({ ...standard, MEDUSA_BACKEND_URL: "http://localhost:9000/" }, () => {
    assert.equal(getConfig().backend, "http://localhost:9000")
  })
})

test("theme signing secret length and secure cookie opt-in stay enforced", () => {
  withEnvironment({ ...standard, MANTA_COOKIE_SECRET: "a".repeat(31) }, () => {
    assert.throws(getConfig, /Cookie secret must contain at least 32 characters/)
  })
  withEnvironment({ ...standard, MANTA_COOKIE_SECRET: "a".repeat(32), MANTA_COOKIE_SECURE: "true" }, () => {
    assert.equal(getConfig().secure, true)
  })
  withEnvironment({ ...standard, MANTA_COOKIE_SECURE: "false" }, () => assert.equal(getConfig().secure, false))
})
