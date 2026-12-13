import test from "node:test"
import assert from "node:assert/strict"
import {documentRequest} from "../src/lib/server/document-protocol.ts"
import {orderDocumentSourceLabel} from "../src/lib/company-documents.ts"
const context={region:"",channel:""}
test("Buyer Order document paths bind Company and Order and never send catalogue context",()=>{
 assert.deepEqual(documentRequest("company_a","orderDocuments",context,{orderId:"order_a",offset:10}),{path:"/store/b2b/companies/company_a/orders/order_a/documents",method:"GET",query:{limit:"10",offset:"10"}})
 assert.deepEqual(documentRequest("company_a","orderDocument",context,{orderId:"order_a",documentId:"doc_a"}),{path:"/store/b2b/companies/company_a/orders/order_a/documents/doc_a",method:"GET",query:{}})
 assert.equal(documentRequest("company_a","downloadOrderDocument",context,{orderId:"order_a",documentId:"doc_a"}).path,"/store/b2b/companies/company_a/orders/order_a/documents/doc_a/download")
 assert.throws(()=>documentRequest("company_a","orderDocuments",context,{orderId:"../foreign"}))
 assert.throws(()=>documentRequest("personal","orderDocuments",context,{orderId:"order_a"}))
})
test("source lifecycle is explicit and never describes shipping or payment",()=>{
 assert.equal(orderDocumentSourceLabel("active"),"Source fulfillment active")
 assert.equal(orderDocumentSourceLabel("cancelled"),"Source fulfillment cancelled — historical document")
 assert.equal(orderDocumentSourceLabel("unavailable"),"Source fulfillment unavailable — historical document")
 assert.equal(orderDocumentSourceLabel(undefined),"Source status unavailable")
})
