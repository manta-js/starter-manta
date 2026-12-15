import {cartLineIntentRequest as nativeRequest} from "./cart-intent-native.ts"
import type {CartIntentItem} from "./cart-intent-native.ts"
export {cartLineIntentId,cartLineIntentStatus} from "./cart-intent-native.ts"
export type {CartIntentItem} from "./cart-intent-native.ts"
export function cartLineIntentRequest(cartId:string,items:readonly CartIntentItem[],intentId:unknown,companyId?:string){
 const request=nativeRequest(cartId,items,intentId)
 if(companyId===undefined)return request
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(companyId))throw new Error("Invalid cart update identifier")
 return {...request,path:request.path.replace("/store/",`/store/b2b/companies/${companyId}/`)}
}
