import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {stripTypeScriptTypes} from "node:module"
import {runInNewContext} from "node:vm"
import {readDraftAuthority} from "../src/lib/draft-authority-read.ts"
const target={scope:"company_a",draftOrderId:"order_a",revision:1,propositionId:"prop_a",acceptanceId:"acceptance_a"}
const status={approval_required:true,can_place:false,request:null}
const conflict=()=>Object.assign(new Error("The request conflicted with another request."),{status:409})
const source=readFileSync(new URL("../src/features/approvals/actions.ts",import.meta.url),"utf8")
const start=source.indexOf("approvalAction:async("),end=source.indexOf("\n    requestApproval:",start)
assert(start>=0&&end>start)
const program=stripTypeScriptTypes("({"+source.slice(start,end)+"})")
function transport(fetcher:(url:string,init:RequestInit)=>Promise<Response>,scope={current:"company_a"}){
 return runInNewContext(program,{getScope:()=>scope.current,fetch:fetcher,Error}).approvalAction as (operation:string,values:Record<string,unknown>,context?:{signal?:AbortSignal;expectedScope?:string})=>Promise<Record<string,unknown>>
}
test("Draft authority HTTP status survives the actual approval transport",async()=>{
 let calls=0
 const api=transport(async()=>{calls++;return new Response(JSON.stringify({error:"Native conflict"}),{status:409})})
 await assert.rejects(api("draft",target),e=>(e as Error&{status:number}).status===409&&(e as Error).message==="Native conflict")
 assert.equal(calls,1)
})
test("the real read transport recovers a transient conflict without changing the accepted tuple",async()=>{
 const calls:unknown[]=[]
 const api=transport(async(_url,init)=>{const body=JSON.parse(String(init.body));calls.push(body);assert.equal(body.input.operation,"draft");return calls.length===1?new Response(JSON.stringify({error:"Native conflict"}),{status:409}):new Response(JSON.stringify({result:{payload:status}}))})
 assert.deepEqual(await readDraftAuthority(api,target,new AbortController().signal),status)
 assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1])
})
test("persistent read conflict stops after the initial call and three retries, retaining the final error",async()=>{
 const failures=[conflict(),conflict(),conflict(),conflict()];let calls=0
 await assert.rejects(readDraftAuthority(async operation=>{assert.equal(operation,"draft");throw failures[calls++]},target,new AbortController().signal),e=>e===failures[3])
 assert.equal(calls,4)
})
test("permission, missing resource, unavailable service and untyped errors never retry",async()=>{
 for(const code of [401,403,404,500,undefined]){let calls=0;const failure=Object.assign(new Error("Terminal"),{status:code});await assert.rejects(readDraftAuthority(async()=>{calls++;throw failure},target,new AbortController().signal),e=>e===failure);assert.equal(calls,1)}
})
test("a changed workspace is refused before the real transport emits another read",async()=>{
 let calls=0
 const api=transport(async()=>{calls++;return new Response(JSON.stringify({result:{payload:status}}))},{current:"company_b"})
 await assert.rejects(api("draft",target,{signal:new AbortController().signal,expectedScope:"company_a"}),/workspace changed/)
 assert.equal(calls,0)
})
test("the reviewed tuple is copied once and cannot drift between read retries",async()=>{
 const moving={...target};let calls=0
 assert.deepEqual(await readDraftAuthority(async(operation,values,context)=>{calls++;assert.equal(operation,"draft");assert.equal(values.revision,1);assert.equal(context.expectedScope,"company_a");if(calls===1){moving.revision=2;moving.scope="company_b";throw conflict()}return status},moving,new AbortController().signal),status)
 assert.equal(calls,2)
})
test("abort during a pending read rejects immediately and ignores its later result",async()=>{
 const controller=new AbortController();let finish!:(value:Record<string,unknown>)=>void,calls=0
 const pending=readDraftAuthority(async()=>{calls++;return new Promise(resolve=>{finish=resolve})},target,controller.signal)
 const rejected=assert.rejects(pending,e=>(e as Error).name==="AbortError");await Promise.resolve();await Promise.resolve();controller.abort();await rejected;finish(status);assert.equal(calls,1)
})
test("abort during retry backoff prevents all subsequent reads",async()=>{
 const controller=new AbortController();let calls=0
 const pending=readDraftAuthority(async()=>{calls++;queueMicrotask(()=>controller.abort());throw conflict()},target,controller.signal)
 await assert.rejects(pending,e=>(e as Error).name==="AbortError");assert.equal(calls,1)
})
test("authority reads have one global twenty-second deadline even when transport never settles",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});let received:AbortSignal|undefined
 const pending=readDraftAuthority(async(_operation,_values,context)=>{received=context.signal;return new Promise(()=>{})},target,new AbortController().signal)
 const rejected=assert.rejects(pending,/Purchase authority.*Refresh purchase/);await Promise.resolve();await Promise.resolve();t.mock.timers.tick(20_000);await rejected;assert.equal(received?.aborted,true)
})
test("request and decision mutation transports make exactly one attempt after a conflict",async()=>{
 for(const operation of ["requestDraft","decide"]){let calls=0;const api=transport(async()=>{calls++;return new Response(JSON.stringify({error:"Native conflict"}),{status:409})});await assert.rejects(api(operation,target));assert.equal(calls,1)}
})
