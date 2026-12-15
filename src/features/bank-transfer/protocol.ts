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
    case "bankCart":
      return { path: `/store/bank-transfers/carts/${cart()}`, method: "GET" }
    case "bankOrder":
      return { path: `/store/bank-transfers/orders/${id(input.orderId)}`, method: "GET" }
    case "bankSession":
      return {
        path: scope==="personal"?`/store/bank-transfers/carts/${cart()}/payment-session`:`${company()}/carts/${cart()}/payment-sessions`,
        method: "POST",
        body: { provider_id: id(input.providerId) },
      }
    case "uploadBankProof":
      return {
        path: `/store/bank-transfers/${input.orderId ? "orders" : "carts"}/${id(input.orderId ?? input.cartId)}/proof`,
        method: "POST",
        body: proofUpload(input),
      }
 default:return undefined
 }
}
export function proofUpload(input: Input) {
  const name = input.filename,
    encoded = input.content_base64
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 180 ||
    /[\x00-\x1f\x7f/\\]/.test(name)
  )
    throw new Error("Check the proof filename")
  if (
    typeof encoded !== "string" ||
    encoded.length > Math.ceil((5 * 1024 * 1024) / 3) * 4 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)
  )
    throw new Error("Proof must be PDF, PNG or JPEG up to 5 MiB")
  const bytes = Buffer.from(encoded, "base64")
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || bytes.toString("base64") !== encoded)
    throw new Error("Invalid proof encoding or size")
  if (
    bytes.subarray(0, 5).toString() !== "%PDF-" &&
    !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    !(bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
  )
    throw new Error("Proof must be PDF, PNG or JPEG")
  return { filename: name.trim(), content_base64: encoded }
}

