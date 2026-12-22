import type {Request} from "@/features/server-context"
import {identifier} from "@/lib/server/commerce-guards"

export function request(companyId:string,operation:string,input:Record<string,unknown>):Request|undefined{
 if(operation!=="requestQuote"&&operation!=="requestPreview")return
 identifier(companyId)
 const base = `/store/b2b/sales-proposals`
 const cart_id=identifier(input.cartId)
 if(operation==="requestPreview")return {method:"GET",path:base+"/transfer-preview",query:{cart_id}}
 const {intent,key,message,fingerprint}=input
 if(intent!=="quote"&&intent!=="assistance")throw new Error("Unknown request")
 if(typeof key!=="string"||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key))throw new Error("Invalid request key")
 if(typeof fingerprint!=="string"||!/^[a-f0-9]{64}$/.test(fingerprint))throw new Error("Invalid cart preview")
 if(typeof message!=="string"||!message.trim()||message.length>4000)throw new Error("Describe your request")
 return {path:base,method:"POST",idempotencyKey:key,body:{cart_id,intent,expected_fingerprint:fingerprint,message:message.trim()}}
}
