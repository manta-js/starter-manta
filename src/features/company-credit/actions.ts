"use client"
import type {ClientActionContext} from "@/features/client-context"
export function createActions(context:ClientActionContext){
 const {mutate,refresh}=context
 return {
    applyCredit:async(amount?:number)=>{try{await mutate("applyCredit",amount===undefined?{}:{amount})}catch(failure){await refresh().catch(()=>{});throw failure}},
    removeCredit:async()=>{try{await mutate("removeCredit")}catch(failure){await refresh().catch(()=>{});throw failure}},
    creditHistory:async(accountId:string,offset=0)=>(await mutate("creditHistory",{accountId,offset})).result?.creditHistory,
 }
}
