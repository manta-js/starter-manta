import {commerceBuildGraph} from "./scripts/build-graph.mjs"
import {execFile} from "node:child_process"
import {promisify} from "node:util"
import {dirname, join} from "node:path"
import {fileURLToPath} from "node:url"
import type {NextConfig} from "next"
const configRoot=dirname(fileURLToPath(import.meta.url))
const runFile=promisify(execFile)
// Keep the generator on Node's native ESM loader, outside Next's TS require hook.
const prepareCommerce=()=>runFile(process.execPath,[join(configRoot,"scripts/prepare-commerce.mjs")],{cwd:configRoot})
const disableWebpackCache: NonNullable<NextConfig["webpack"]> = (config) => {
  if(process.env.MANTA_BUILD_CACHE === "false")config.cache = false
  if(process.env.MANTA_BUILD_GRAPH === "true")(config.plugins??=[]).push(commerceBuildGraph())
  return config
}

const config: NextConfig = {
  poweredByHeader: true,
  devIndicators: false,
  experimental: { cpus: 2 },
  ...((process.env.MANTA_BUILD_CACHE === "false" || process.env.MANTA_BUILD_GRAPH === "true") ? { webpack: disableWebpackCache } : {}),
}
export default async function configureNext(phase="phase-development-server"){
  if(["phase-development-server","phase-production-build"].includes(phase))await prepareCommerce()
  return config
}
