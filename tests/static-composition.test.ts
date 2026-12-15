import ts from "typescript"
import {variantQuantityState} from "../src/lib/native-quantity.ts"
import test from "node:test"
import assert from "node:assert/strict"
import {validateConfig, prepareCommerce} from "../scripts/prepare-commerce.mjs"
import {mkdtemp, writeFile, readFile, readdir, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
test("static composition rejects ambiguous or invalid declarations", () => {
  for (const config of [null, {}, {commerceMode:"other",plugins:[]}, {commerceMode:"b2b",plugins:["all"]}, {commerceMode:"b2b",plugins:["lists","lists"]}, {commerceMode:"b2c",plugins:["quotation"]}, {commerceMode:"b2b",plugins:[],secret:"private"}, {commerceMode:"b2b",plugins:["lists"],lists:{personal:true,company:1}}]) assert.throws(() => validateConfig(config))
  assert.deepEqual(validateConfig({commerceMode:"b2c",plugins:[]}).plugins, [])
  assert.deepEqual(validateConfig({commerceMode:"mixed",plugins:["approvals","purchase-rules"]}).plugins, ["approvals","purchase-rules"])
})
test("generation is deterministic, public, and replaces the previous selection", async () => {
  const root=await mkdtemp(join(tmpdir(),"static-commerce-"))
  try {
    await writeFile(join(root,"storefront.config.mjs"),'export default {commerceMode:"mixed",plugins:["quotation","sales-proposals"]}')
    const first=await prepareCommerce(root)
    const manifest=await readFile(join(root,".manta/generated/manifest.ts"),"utf8")
    assert.ok(first.compositionHash)
    assert.equal((await prepareCommerce(root)).compositionHash, first.compositionHash)
    assert.equal(await readFile(join(root,".manta/generated/manifest.ts"),"utf8"),manifest)
    await writeFile(join(root,"storefront.config.mjs"),'export default {commerceMode:"b2c",plugins:[]}')
    await writeFile(join(root,".manta/generated/removed-plugin.ts"),"throw new Error(\"stale\")")
    const second=await prepareCommerce(root)
    assert.notEqual(second.compositionHash,first.compositionHash)
    assert.doesNotMatch(await readFile(join(root,".manta/generated/features.client.tsx"),"utf8"),/(?:import |export \{)[^\n]*from[^\n]*(?:quotation|sales-proposals)/)
    assert.doesNotMatch(await readFile(join(root,".manta/generated/features.server.ts"),"utf8"),/(?:import |export \{)[^\n]*from[^\n]*(?:quotation|sales-proposals)/)
    assert.deepEqual((await readdir(join(root,".manta"))).sort(),["generated"])
    assert.deepEqual((await readdir(join(root,".manta/generated"))).sort(),["features.client.tsx","features.server.ts","manifest.ts"])
  } finally {await rm(root,{recursive:true,force:true})}
})

test("native quantities ignore leftover optional lot metadata",()=>{
 const state=variantQuantityState("variant_a",6,[{variantId:"variant_a",quantity:1}],1)
 assert.equal(state.multiple,1)
 assert.equal(state.initialQuantity,1)
 assert.equal(state.canAdd,true)
 assert.equal(variantQuantityState("variant_a",6,[],0).canAdd,false)
})

test("only selected adapters survive TypeScript erasure in both generated entries",async()=>{
 const root=await mkdtemp(join(tmpdir(),"static-entries-"))
 try{
  const launch=["quotation","sales-proposals","company-credit","lists","sales-representative","bank-transfer","documents"]
  for(const [mode,plugins] of [["b2c",[]],["b2b",launch],["mixed",launch],["b2b",launch.filter(id=>id!=="quotation")],["b2b",[]],["b2b",[...launch,"approvals","purchase-rules"]]] as const){
   await writeFile(join(root,"storefront.config.mjs"),`export default ${JSON.stringify({commerceMode:mode,plugins})}`)
   await prepareCommerce(root)
   for(const name of ["features.client.tsx","features.server.ts"]){
    const code=ts.transpileModule(await readFile(join(root,".manta/generated",name),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText
    for(const id of ["quotation","sales-proposals","company-credit","lists","sales-representative","bank-transfer","documents","approvals","purchase-rules"]){
     if(!plugins.includes(id as never))assert.doesNotMatch(code,new RegExp(`require\\(["']@/features/${id}/`))
    }
    if(mode==="b2c")assert.doesNotMatch(code,/require\(["']@\/features\/business\//)
    if(plugins.includes("sales-proposals" as never))assert.match(code,/features\/negotiation\//)
   }
  }
 }finally{await rm(root,{recursive:true,force:true})}
})
