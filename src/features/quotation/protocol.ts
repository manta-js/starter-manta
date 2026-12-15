import type {Request} from "@/features/server-context"
type Input=Record<string,unknown>
function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value))
    throw new Error("Identifiant invalide")
  return value
}
export function workspaceRole(value:unknown):"admin"|"employee" {
  if(value===undefined||value===null)return "admin"
  if(value==="admin"||value==="employee")return value
  throw new Error("Unknown Company role")
}
function message(value: unknown, required = false): string | undefined {
  if (value === undefined && !required) return undefined
  if (typeof value !== "string" || !value.trim() || value.trim().length > 4000)
    throw new Error("Le message doit contenir entre 1 et 4 000 caractères")
  return value.trim()
}
export function request(companyId:string,operation:string,input:Input):Request|undefined{
 const base=`/store/b2b/companies/${identifier(companyId)}`
 switch(operation){
    case "requestQuote": {
      const text = message(input.message)
      return {
        path: `${base}/quotes`,
        method: "POST",
        body: {
          cart_id: identifier(input.cartId),
          ...(text ? { message: text } : {}),
        },
      }
    }
 default:return undefined
 }
}
