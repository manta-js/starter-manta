import type {Request} from "@/features/server-context"
type Input=Record<string,unknown>
const id = (value: unknown) => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value))
    throw new Error("Invalid extension resource identifier")
  return value
}
export function request(scope:string,operation:string,input:Input={}):Request|undefined{
 const company=()=>{if(scope==="personal")throw new Error("Choose a Company workspace");return `/store/b2b/companies/${id(scope)}`}
 const cart=()=>id(input.cartId)
 switch(operation){
    case "productRules": {
      if(!Array.isArray(input.variantIds)||!input.variantIds.length||input.variantIds.length>100)throw new Error("Choose between 1 and 100 variants")
      const ids=input.variantIds.map(id)
      if(new Set(ids).size!==ids.length)throw new Error("Duplicate variant selection")
      return {path:`${company()}/purchase-rules`,method:"GET",query:{variant_ids:ids}}
    }
    case "productRule":
      return {
        path: `${company()}/purchase-rules`,
        method: "GET",
        query: { product_id: id(input.productId) },
      }
    case "cartRules":
      return { path: `${company()}/carts/${cart()}/purchase-rules`, method: "GET" }
 default:return undefined
 }
}
