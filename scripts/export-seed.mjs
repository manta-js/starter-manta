import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const { values } = parseArgs({ options: { output: { type: "string" } } })
if (!values.output)
  throw new Error("Choose an output directory: pnpm seed:export --output /absolute/path/manta-seed")
const destination = path.resolve(values.output)
if (destination === root || destination.startsWith(root + path.sep))
  throw new Error("Export outside the source checkout.")
await fs.mkdir(destination, { recursive: true })
const catalog = JSON.parse(await fs.readFile(path.join(root, "src/lib/catalog-seed.json"), "utf8"))
for (const name of ["catalog.mjs", "seed-medusa.mjs", "README.md"])
  await fs.copyFile(path.join(root, "seed", name), path.join(destination, name))
await fs.writeFile(path.join(destination, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n")
await fs.cp(path.join(root, "public/media"), path.join(destination, "public/media"), {
  recursive: true,
})
console.log(
  `Manta seed exported to ${destination}: ${catalog.products.length} products, ${catalog.sizes.length} sizes, original local imagery.`
)
