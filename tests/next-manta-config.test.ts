import test from "node:test"
import assert from "node:assert/strict"
import {mkdtemp,mkdir,copyFile,readFile,rm,stat} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import {validateConfig} from "../scripts/prepare-commerce.mjs"

test("absence of Manta configuration is native B2C without plugins",()=>{
 assert.deepEqual(validateConfig(undefined),{commerceMode:"b2c",plugins:[],lists:{personal:false,company:false,templates:false}})
})
test("the Manta option accepts Core commerce conventions and rejects invalid declarations",()=>{
 assert.equal(validateConfig({commerce:{mode:"b2b_only"},plugins:[]}).commerceMode,"b2b")
 assert.equal(validateConfig({commerce:{mode:"mixed"},plugins:["sales-proposals"]}).commerceMode,"mixed")
 assert.deepEqual(validateConfig({commerce:{mode:"mixed"},plugins:["lists"],lists:{personal:false}}).lists,{personal:false,company:true,templates:true})
 for(const value of [null,{}, {commerce:{mode:"b2c"},plugins:[]},{commerce:{mode:"b2b"},plugins:[]},{commerce:{mode:"mixed"},plugins:["unknown"]},{commerce:{mode:"mixed"},plugins:["lists","lists"]},{commerce:{mode:"mixed"},plugins:[],secret:"private"}])assert.throws(()=>validateConfig(value))
})
async function isolatedHelper(run:(helper:typeof import("../scripts/manta-next-config.mjs"),root:string)=>Promise<void>){
 const root=await mkdtemp(join(tmpdir(),"manta-next-"))
 try{
  await mkdir(join(root,"scripts"))
  for(const name of ["prepare-commerce.mjs","manta-next-config.mjs"])await copyFile(new URL("../scripts/"+name,import.meta.url),join(root,"scripts",name))
  const helper=await import(pathToFileURL(join(root,"scripts/manta-next-config.mjs")).href)
  await run(helper,root)
 }finally{await rm(root,{recursive:true,force:true})}
}
test("withManta strips its key and preserves native Next options",async()=>isolatedHelper(async({withManta},root)=>{
 const input={poweredByHeader:false,manta:{commerce:{mode:"b2b_only" as const},plugins:["sales-proposals" as const]}}
 const configure=withManta(input),result=await configure("phase-production-build")
 assert.deepEqual(result,{poweredByHeader:false})
 assert.ok(input.manta,"The caller's object is not mutated")
 assert.match(await readFile(join(root,".manta/generated/manifest.ts"),"utf8"),/"commerceMode": "b2b"/)
}))
test("an optional environment expression is evaluated for the build and regeneration removes old adapters",async()=>isolatedHelper(async({withManta},root)=>{
 const previous=process.env.MANTA_TEST_BUSINESS
 try{
  process.env.MANTA_TEST_BUSINESS="1"
  const selected=()=>withManta({manta:process.env.MANTA_TEST_BUSINESS==="1"?{commerce:{mode:"mixed"},plugins:["sales-proposals"]}:undefined})
  await selected()("phase-production-build")
  assert.match(await readFile(join(root,".manta/generated/features.server.ts"),"utf8"),/from "@\/features\/sales-proposals\/server"/)
  delete process.env.MANTA_TEST_BUSINESS
  await selected()("phase-development-server")
  assert.doesNotMatch(await readFile(join(root,".manta/generated/features.server.ts"),"utf8"),/from "@\/features\/sales-proposals\/server"/)
  const manifest=join(root,".manta/generated/manifest.ts"),before=await stat(manifest,{bigint:true})
  await withManta({manta:{commerce:{mode:"mixed"},plugins:["sales-proposals"]}})("phase-production-server")
  const after=await stat(manifest,{bigint:true});assert.equal(after.ino,before.ino);assert.equal(after.mtimeNs,before.mtimeNs)
 }finally{if(previous===undefined)delete process.env.MANTA_TEST_BUSINESS;else process.env.MANTA_TEST_BUSINESS=previous}
}))
