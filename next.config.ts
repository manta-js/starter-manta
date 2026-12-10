import type { NextConfig } from "next"
const config: NextConfig = {
  poweredByHeader: true,
  devIndicators: false,
  experimental: { cpus: 2 },
}
export default config
