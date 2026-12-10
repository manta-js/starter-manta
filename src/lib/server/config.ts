import type { PublicConfig } from "../connected-contract"

export function getPublicConfig(): PublicConfig {
  const mode = process.env.MANTA_COMMERCE_MODE || "b2c"
  if (mode !== "b2c" && mode !== "mixed" && mode !== "b2b") throw new Error("Invalid MANTA_COMMERCE_MODE")
  return { mode }
}

export function getConfig() {
  const required = (key: string) => {
    const value = process.env[key]
    if (!value) throw new Error(`Missing ${key}`)
    return value
  }
  const backend = new URL(required("MEDUSA_BACKEND_URL"))
  if (!["http:", "https:"].includes(backend.protocol) || backend.username || backend.password) throw new Error("Invalid backend URL")
  const secret = required("MANTA_COOKIE_SECRET")
  if (secret.length < 32) throw new Error("Cookie secret must contain at least 32 characters")
  return {
    ...getPublicConfig(),
    backend: backend.origin,
    key: required("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY"),
    region: required("MEDUSA_REGION_ID"),
    channel: required("MEDUSA_SALES_CHANNEL_ID"),
    secret,
    secure: process.env.MANTA_COOKIE_SECURE === "true",
  }
}
