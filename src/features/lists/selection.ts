import {composition} from "@manta/manifest"
import {CommerceError} from "@/lib/server/commerce-guards"
import {object, type Entity} from "@/lib/server/mapping"
const absent=()=>{throw new CommerceError("This list journey is absent from the storefront composition",404)}
const owned=(scope:string)=>scope==="personal"?composition.lists.personal:composition.lists.company
/** Local composition only. Backend identity, visibility and ownership remain authoritative. */
export function assertListsSelection(scope:string,operation:string){
 if(operation==="templates"){if(scope==="personal"||!composition.lists.templates)absent();return}
 if(["index","create","rename","delete","copy","addItem","updateItem","removeItem"].includes(operation)){if(!owned(scope))absent();return}
 if(scope==="personal"?!composition.lists.personal:!composition.lists.company&&!composition.lists.templates)absent()
}
export function assertListResource(scope:string,operation:string,response:Entity,listId:unknown){
 const list=object(response.list)
 if(typeof list.id!=="string"||list.id!==listId||!["personal","company","template"].includes(String(list.scope)))throw new CommerceError("The list scope could not be verified",502)
 if(list.scope==="template"){
  if(scope==="personal"||!composition.lists.templates)absent()
  if(!["detail","copy","cart"].includes(operation))throw new CommerceError("Product lists are read-only",403)
 }else{
  if(list.scope!==(scope==="personal"?"personal":"company"))throw new CommerceError("This list does not belong to the current workspace",403)
  if(!owned(scope))absent()
 }
}
export function assertListPage(scope:string,operation:string,response:Entity){
 if(!Array.isArray(response.lists))throw new CommerceError("The list page could not be verified",502)
 const expected=operation==="templates"?"template":scope==="personal"?"personal":"company"
 for(const row of response.lists)if(object(row).scope!==expected)throw new CommerceError("The list page does not match the requested scope",502)
}
