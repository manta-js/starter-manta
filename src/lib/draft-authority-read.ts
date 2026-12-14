export type DraftAuthorityTarget={scope:string;draftOrderId:string;revision:number;propositionId:string;acceptanceId:string}
export type DraftAuthorityReader=(operation:"draft",values:Record<string,unknown>,context:{signal:AbortSignal;expectedScope:string})=>Promise<Record<string,unknown>>
/** Retry only the advisory read of one reviewed Draft; never submit or place it. */
export async function readDraftAuthority(api:DraftAuthorityReader,target:DraftAuthorityTarget,signal:AbortSignal):Promise<Record<string,unknown>>{
 const {scope,...original}=target,values=Object.freeze({...original}),controller=new AbortController()
 const cancel=()=>controller.abort(signal.reason)
 signal.addEventListener("abort",cancel,{once:true});if(signal.aborted)cancel()
 const timeout=setTimeout(()=>controller.abort(new Error("Purchase authority is still unavailable. Refresh purchase to try again.")),20_000)
 let rejectAbort!:(reason:unknown)=>void,pause:ReturnType<typeof setTimeout>|undefined
 const aborted=new Promise<never>((_resolve,reject)=>{rejectAbort=reject})
 const reject=()=>rejectAbort(controller.signal.reason)
 controller.signal.addEventListener("abort",reject,{once:true});if(controller.signal.aborted)reject()
 const delays=[100,250,500]
 try{
  for(let attempt=0;;attempt++){
   try{return await Promise.race([aborted,Promise.resolve().then(()=>{controller.signal.throwIfAborted();return api("draft",values,{signal:controller.signal,expectedScope:scope})})])}
   catch(error){
    controller.signal.throwIfAborted()
    if(attempt===delays.length||!error||typeof error!=="object"||!("status"in error)||error.status!==409)throw error
    await Promise.race([aborted,new Promise<void>(resolve=>{pause=setTimeout(resolve,delays[attempt])})]);pause=undefined
   }
  }
 }finally{clearTimeout(timeout);clearTimeout(pause);signal.removeEventListener("abort",cancel);controller.signal.removeEventListener("abort",reject)}
}
