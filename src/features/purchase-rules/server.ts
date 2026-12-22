import type {ServerFeature} from "@/features/server-context"
import {request} from "./protocol"
import {applyVariantQuantityRules} from "@/lib/server/variant-quantity-rules"
import {CommerceError} from "@/lib/server/commerce-guards"
import type {PurchaseView} from "@/lib/extensions"
export const feature:ServerFeature={id:"purchase-rules",request,
 async products(products,{business,scope,fetchMedusa,extensions,strict}){
 if(!business)return
 try{await applyVariantQuantityRules(products,variantIds=>{const resource=request(scope,"productRules",{variantIds})!;return fetchMedusa(resource.path,resource.method,resource.body,resource.query,{scope})})}
 catch(error){extensions.productRuleError=error instanceof Error?error.message:"Variant lots are unavailable";if(strict)throw new CommerceError(extensions.productRuleError,502)}
 },
 async snapshot({cart,business,scope,fetchMedusa,extensions}){
 if(!cart||!business)return
 const resource=request(scope,"cartRules",{cartId:cart.id})!
 extensions.purchase=await fetchMedusa(resource.path,resource.method,resource.body,resource.query,{scope}) as PurchaseView
 }
}
