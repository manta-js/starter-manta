import test from "node:test"
import assert from "node:assert/strict"
import { documentRequest, documentPending } from "../src/lib/server/document-protocol.ts"
import { readCapabilities } from "../src/lib/server/commercial.ts"
const context = {region:"reg_a",channel:"sc_a"}
const key = "a0913549-72e8-422a-ae85-b3656210aaaf"
test("Company document pages and downloads bind actual region/channel and resource identifiers", () => {
 assert.deepEqual(documentRequest("company_a","documents",context,{offset:20}),{path:"/store/b2b/companies/company_a/documents",method:"GET",query:{region_id:"reg_a",sales_channel_id:"sc_a",limit:"10",offset:"20"}})
 assert.equal(documentRequest("company_a","document",context,{documentId:"doc_a"}).path,"/store/b2b/companies/company_a/documents/doc_a")
 assert.equal(documentRequest("company_a","downloadDocument",context,{documentId:"doc_a"}).path,"/store/b2b/companies/company_a/documents/doc_a/download")
 assert.throws(()=>documentRequest("personal","documents",context))
 assert.throws(()=>documentRequest("company_a","downloadDocument",context,{documentId:"../foreign"}))
 assert.throws(()=>documentRequest("company_a","documents",context,{offset:-1}))
})
test("generation sends only format and the stable retry key, with no supplied prices or storage URL", () => {
 for (const format of ["pdf","xlsx"]) {
  const request=documentRequest("company_a","generateLineSheet",context,{format,idempotency_key:key,total:0,url:"https://foreign.test"})
  assert.equal(request.path,"/store/b2b/companies/company_a/documents/line-sheet")
  assert.equal(request.method,"POST")
  assert.deepEqual(request.query,{region_id:"reg_a",sales_channel_id:"sc_a"})
  assert.deepEqual(request.body,{format,idempotency_key:key})
  assert.deepEqual(documentRequest("company_a","generateLineSheet",context,{format,idempotency_key:key}).body,request.body)
 }
 assert.throws(()=>documentRequest("company_a","generateLineSheet",context,{format:"invoice",idempotency_key:key}))
 assert.throws(()=>documentRequest("company_a","generateLineSheet",context,{format:"pdf",idempotency_key:""}))
})
test("only actual pending states poll; terminal failures are never download-ready", () => {
 for(const state of ["queued","running","uploading"]) assert.equal(documentPending(state),true)
 for(const state of ["ready","failed","cancelled"]) assert.equal(documentPending(state),false)
})
test("optional Documents capabilities validate real permissions and disabled history", () => {
 const feature={installed:true,read:true,canInitiate:false}
 const base={version:1,core:true,mode:"mixed",quotation:feature,salesProposals:feature}
 assert.equal(readCapabilities({...base,documents:feature}).documents?.read,true)
 assert.throws(()=>readCapabilities({...base,documents:{...feature,read:"yes"}}))
 assert.throws(()=>readCapabilities({...base,documents:{installed:false,read:true,canInitiate:false}}))
})

test("document downloads stream through the authenticated proxy and preserve refusals", async () => {
 const {documentDownloadResponse}=await import("../src/lib/server/document-download.ts")
 const stream=new Response("%PDF-1.4",{headers:{"Content-Type":"application/pdf","Content-Disposition":"attachment; filename=catalogue.pdf"}})
 const response=documentDownloadResponse(stream)
 assert.equal(response.status,200)
 assert.equal(response.headers.get("Content-Type"),"application/pdf")
 assert.equal(response.headers.get("Content-Disposition"),"attachment; filename=catalogue.pdf")
 assert.equal(response.headers.get("Cache-Control"),"private, no-store")
 assert.equal(await response.text(),"%PDF-1.4")
 assert.equal(documentDownloadResponse(new Response(null,{status:403})).status,403)
 assert.equal(documentDownloadResponse(new Response(null,{status:302,headers:{Location:"https://storage.example/private"}})).status,502)
})
