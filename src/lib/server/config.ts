import type { PublicConfig } from "../connected-contract"
export function getPublicConfig(): PublicConfig {
  const mode = process.env.MANTA_COMMERCE_MODE || "mixed"
  if (!["b2c", "mixed", "b2b"].includes(mode)) throw new Error("Invalid MANTA_COMMERCE_MODE")
  const deployments: PublicConfig["deployments"] = {}
  for (const key of ["b2c", "mixed", "b2b"] as const) {
    const value = process.env[`MANTA_DEPLOYMENT_${key.toUpperCase()}`]
    if (value) {
      const url = new URL(value)
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid deployment URL")
      deployments[key] = url.origin
    }
  }
  return { mode: mode as PublicConfig["mode"], deployments }
}
export function getConfig() {
  const required = (key: string) => {
    const value = process.env[key]
    if (!value) throw new Error(`Missing ${key}`)
    return value
  }
  const backend = new URL(required("MANTA_BACKEND_URL"))
  if (!["http:", "https:"].includes(backend.protocol) || backend.username || backend.password) throw new Error("Invalid backend URL")
  const secret = required("MANTA_COOKIE_SECRET")
  if (secret.length < 32) throw new Error("Cookie secret must contain at least 32 characters")
  return { ...getPublicConfig(), backend: backend.origin, key: required("MANTA_PUBLISHABLE_KEY"), region: required("MANTA_REGION_ID"), channel: required("MANTA_SALES_CHANNEL_ID"), secret, secure: process.env.MANTA_COOKIE_SECURE === "true" }
}
