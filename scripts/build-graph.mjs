import {mkdirSync,writeFileSync} from "node:fs"
import {resolve} from "node:path"
/** Optional local build evidence; contains module identifiers, never module source. */
export function commerceBuildGraph(){return {apply(compiler){
 compiler.hooks.done.tap("CommerceBuildGraph",stats=>{
  const target=String(compiler.name||compiler.options.name||"webpack").replace(/[^a-zA-Z0-9_-]/g,"_")
  const directory=resolve(process.cwd(),".next/commerce-graphs")
  mkdirSync(directory,{recursive:true})
  writeFileSync(resolve(directory,target+".json"),JSON.stringify(stats.toJson({all:false,hash:true,modules:true,nestedModules:true,chunks:true,chunkModules:true,ids:true,usedExports:true,source:false})))
 })
}}}
