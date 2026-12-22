import {cartLineIntentId} from "./cart-line-intent.ts"
type Input = Record<string, unknown>
type Request = {path:string;method:"GET"|"POST"|"DELETE";body?:Input;query?:Record<string,string|number>}
const id=(value:unknown)=>{if(typeof value!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(value))throw new Error("Invalid list resource identifier");return value}
const title=(value:unknown)=>{if(typeof value!=="string"||!value.trim()||value.trim().length>200)throw new Error("Enter a list title of 1 to 200 characters");return value.trim()}
const quantity=(value:unknown)=>{if(!Number.isSafeInteger(value)||Number(value)<1||Number(value)>10000)throw new Error("Quantity must be an integer from 1 to 10,000");return Number(value)}
export function listRequest(scope:string,operation:string,input:Input={}):Request {
 const personal=scope==="personal",base=personal?"/store":"/store/b2b"
 if(!personal)id(scope)
 const query:Record<string,string|number>=personal?{context:"personal"}:{}
 const list=()=>`${base}/lists/${id(input.listId)}`
 const read=(path:string):Request=>({path,method:"GET",...(personal?{query}: {})})
 const write=(path:string,method:"POST"|"DELETE",body?:Input):Request=>({path,method,...(body?{body}:{}),...(personal?{query}: {})})
 switch(operation){
  case "index":case "templates":{
   if(personal&&operation==="templates")throw new Error("Product lists are available only in a company workspace")
   const offset=input.offset??0
   if(!Number.isSafeInteger(offset)||Number(offset)<0||Number(offset)>100000)throw new Error("Invalid list page")
   return {path:`${base}/${operation==="index"?"lists":"list-templates"}`,method:"GET",query:{...query,limit:20,offset:Number(offset)}}
  }
  case "detail":return read(list())
  case "create":return write(`${base}/lists`,"POST",{title:title(input.title)})
  case "rename":return write(list(),"POST",{title:title(input.title)})
  case "delete":return write(list(),"DELETE")
  case "copy":return write(`${list()}/copy`,"POST",{title:title(input.title)})
  case "addItem":return write(`${list()}/items`,"POST",{variant_id:id(input.variantId),quantity:quantity(input.quantity)})
  case "updateItem":return write(`${list()}/items/${id(input.itemId)}`,"POST",{quantity:quantity(input.quantity)})
  case "removeItem":return write(`${list()}/items/${id(input.itemId)}`,"DELETE")
  case "cart":{
   let selected:string[]|undefined
   if(input.itemIds!==undefined){
    if(!Array.isArray(input.itemIds)||!input.itemIds.length||input.itemIds.length>100)throw new Error("Select between 1 and 100 lines")
    selected=input.itemIds.map(id)
    if(new Set(selected).size!==selected.length)throw new Error("Duplicate list selection")
   }
   return write(`${list()}/cart-intents`,"POST",{intent_id:cartLineIntentId(input.intentId),cart_id:id(input.cartId),...(selected?{item_ids:selected}:{})})
  }
  default:throw new Error("Unsupported list operation")
 }
}
