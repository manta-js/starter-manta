import type { NextConfig } from "next"

const disableWebpackCache: NonNullable<NextConfig["webpack"]> = (config) => {
  config.cache = false
  return config
}

const config: NextConfig = {
  poweredByHeader: true,
  devIndicators: false,
  experimental: { cpus: 2 },
  ...(process.env.MANTA_BUILD_CACHE === "false" ? { webpack: disableWebpackCache } : {}),
}
export default config
