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
    case "creditAccounts":
      return { path: `${company()}/credit`, method: "GET" }
    case "creditCart":
      return { path: `${company()}/carts/${cart()}/credit`, method: "GET" }
    case "applyCredit":
      return {
        path: `${company()}/carts/${cart()}/credit`,
        method: "POST",
        body: input.amount === undefined ? {} : { amount: Number(input.amount) },
      }
    case "removeCredit":
      return { path: `${company()}/carts/${cart()}/credit`, method: "DELETE" }
    case "creditHistory": {
      const offset = input.offset === undefined ? 0 : Number(input.offset)
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000)
        throw new Error("Invalid credit history page")
      return {
        path: `${company()}/credit/${id(input.accountId)}/transactions`,
        method: "GET",
        query: { limit: "20", offset: String(offset) },
      }
    }
 default:return undefined
 }
}
