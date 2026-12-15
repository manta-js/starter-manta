import {withManta} from "./scripts/manta-next-config.mjs"
import {commerceBuildGraph} from "./scripts/build-graph.mjs"
import type {NextConfig} from "next"
const disableWebpackCache: NonNullable<NextConfig["webpack"]> = (config) => {
  if(process.env.MANTA_BUILD_CACHE === "false")config.cache = false
  if(process.env.MANTA_BUILD_GRAPH === "true")(config.plugins??=[]).push(commerceBuildGraph())
  return config
}

export default withManta({
  poweredByHeader: true,
  devIndicators: false,
  experimental: { cpus: 2 },
  ...((process.env.MANTA_BUILD_CACHE === "false" || process.env.MANTA_BUILD_GRAPH === "true") ? { webpack: disableWebpackCache } : {}),
  /* BEGIN MANTA CONFIG */
  /* END MANTA CONFIG */
})
