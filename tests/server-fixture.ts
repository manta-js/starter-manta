import ts from "typescript"
import {createRequire} from "node:module"
import {readFileSync, existsSync} from "node:fs"
import {mkdtemp, readFile, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join, dirname, resolve} from "node:path"
import {fileURLToPath} from "node:url"
import {runInNewContext} from "node:vm"
import {prepareCommerce} from "../scripts/prepare-commerce.mjs"
import type {Snapshot} from "../src/lib/connected-contract"
const root=fileURLToPath(new URL("../",import.meta.url)),nativeRequire=createRequire(import.meta.url)
/** Execute the real selected server graph with only HTTP, cookies and infrastructure replaced. */
export async function serverFixture(config:Record<string,unknown>,plugins:string[],globals:Record<string,unknown>,options:{lists?:{personal:boolean;company:boolean;templates:boolean}}={}){
 const temp=await mkdtemp(join(tmpdir(),"commerce-fixture-")),virtual=new Map<string,string>()
 try{
  const composition=await prepareCommerce(config.mode==="b2c"?undefined:{commerce:{mode:config.mode==="b2b"?"b2b_only":"mixed"},plugins:plugins as import("../scripts/manta-next-config.mjs").MantaPluginId[],...options},temp)
  for(const name of ["manifest.ts","features.server.ts"])virtual.set(resolve(root,".manta/generated",name),await readFile(join(temp,".manta/generated",name),"utf8"))
  const cache=new Map<string,{exports:Record<string,unknown>}>()
  function load(filename:string):Record<string,unknown>{
   if(cache.has(filename))return cache.get(filename)!.exports
   const loadedModule={exports:{} as Record<string,unknown>};cache.set(filename,loadedModule)
   const source=virtual.get(filename)??readFileSync(filename,"utf8")
   const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText
   const require=(specifier:string):unknown=>{
    if(specifier==="next/headers")return {cookies:globals.cookies}
    if(specifier==="./config"||specifier==="@/lib/server/config")return {getConfig:()=>config}
    if(!specifier.startsWith(".")&&!specifier.startsWith("@/" )&&!specifier.startsWith("@manta/"))return nativeRequire(specifier)
    let target=specifier.startsWith("@/")?resolve(root,"src",specifier.slice(2)):specifier.startsWith("@manta/")?resolve(root,".manta/generated",specifier.slice(7)):resolve(dirname(filename),specifier)
    if(!target.endsWith(".ts"))target+=".ts"
    if(!virtual.has(target)&&!existsSync(target))throw new Error(`Missing fixture module ${target}`)
    return load(target)
   }
   runInNewContext(`(function(require,module,exports){${compiled}\n})`,{process:{env:{MEDUSA_BACKEND_URL:config.backend}},...globals,Buffer,URL,Response,AbortSignal,console}).call(undefined,require,loadedModule,loadedModule.exports)
   return loadedModule.exports
  }
  const commerce=load(resolve(root,"src/lib/server/commerce.ts")).commerce as (action:string,scope:string,input:Record<string,unknown>)=>Promise<{snapshot:Snapshot;result?:Record<string,unknown>}>
  return {commerce,composition,loadedModules:[...cache.keys()]}
 }finally{await rm(temp,{recursive:true,force:true})}
}
