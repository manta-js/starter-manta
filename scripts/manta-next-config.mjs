import {dirname,resolve} from "node:path"
import {fileURLToPath} from "node:url"
import {prepareCommerce} from "./prepare-commerce.mjs"
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..")
/** The native Next loader evaluates the object. Only dev/build may compose the artifact. */
export function withManta(options){
 const {manta,...next}=options
 return async function configureNext(phase="phase-development-server"){
  if(["phase-development-server","phase-production-build"].includes(phase))await prepareCommerce(manta,root)
  return next
 }
}
