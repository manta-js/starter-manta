import type {CommercialRecord} from "../../lib/data"
export type OfferDelivery = {
 revision:number; draftVersion:number; orderId:string; ready:boolean;
 addresses:{id:string;label:string;hasPhone:boolean}[]; options:{id:string;name:string;amount?:number;profileId:string;profileName?:string}[];
 selectedAddressId:string|null; selectedOptionId:string|null; selectedOptionIds:string[];
 total:number; publishedTotal?:number; currency:string; shippingTotal?:number; subtotal?:number; taxTotal?:number;
}
function entity(value:unknown):Record<string,unknown>{return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{}}
function identifier(value:unknown):string{if(typeof value!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(value))throw new Error("Delivery contains an unavailable native identifier");return value}
function decimal(value:unknown):number{if((typeof value!=="number"&&typeof value!=="string")||String(value).trim()===""||!Number.isFinite(Number(value))||Number(value)<0)throw new Error("The native delivery total is unavailable");return Number(value)}
export function parseOfferDelivery(value:unknown,expected:{draftOrderId?:string;revision?:number}):OfferDelivery{
 const raw=entity(value),order=entity(raw.order)
 if(!Number.isSafeInteger(raw.revision)||Number(raw.revision)<1||raw.revision!==expected.revision||!Number.isSafeInteger(raw.draft_version)||Number(raw.draft_version)<1||!expected.draftOrderId||order.id!==expected.draftOrderId||typeof raw.ready!=="boolean"||!Array.isArray(raw.shipping_addresses)||!Array.isArray(raw.shipping_options)||typeof raw.currency_code!=="string"||!/^[a-z]{3}$/i.test(raw.currency_code))throw new Error("Delivery no longer matches this offer. Refresh and review it again.")
 const addresses=raw.shipping_addresses.map(value=>{const address=entity(value);return {id:identifier(address.id),hasPhone:typeof address.phone==='string'&&!!address.phone.trim(),label:[address.company,[address.first_name,address.last_name].filter(Boolean).join(" "),address.address_1,address.address_2,address.postal_code,address.city,address.country_code].filter(part=>typeof part==="string"&&part.trim()).join(", ")}})
 const options=raw.shipping_options.map(value=>{const option=entity(value);return {id:identifier(option.id),...(option.amount==null?{}:{amount:decimal(option.amount)}),profileId:identifier(option.shipping_profile_id),...(typeof option.shipping_profile_name==="string"?{profileName:option.shipping_profile_name}:{}),name:typeof option.name==="string"&&option.name?option.name:"Delivery method"}})
 const selectedAddressId=raw.selected_shipping_address_id===null?null:identifier(raw.selected_shipping_address_id)
 const selectedOptionId=raw.selected_shipping_option_id===null?null:identifier(raw.selected_shipping_option_id)
 const selectedOptionIds=Array.isArray(raw.selected_shipping_option_ids)?raw.selected_shipping_option_ids.map(identifier):(selectedOptionId?[selectedOptionId]:[])
 if(new Set(selectedOptionIds).size!==selectedOptionIds.length)throw new Error("The selected delivery methods are unavailable")
 if(selectedAddressId&&!addresses.some(address=>address.id===selectedAddressId))throw new Error("The selected company address is unavailable")
 return {revision:Number(raw.revision),draftVersion:Number(raw.draft_version),orderId:identifier(order.id),ready:raw.ready,addresses,options,selectedAddressId,selectedOptionId,selectedOptionIds,total:decimal(raw.checkout_total??raw.quote_total),...(raw.published_total==null?{}:{publishedTotal:decimal(raw.published_total)}),currency:raw.currency_code.toUpperCase(),...(order.item_subtotal==null?{}:{subtotal:decimal(order.item_subtotal)}),...(order.tax_total==null?{}:{taxTotal:decimal(order.tax_total)}),...(order.shipping_total==null?{}:{shippingTotal:decimal(order.shipping_total)})}
}
export function offerDeliveryReady(record:CommercialRecord,observed:OfferDelivery|null):boolean{return !record.deliveryDeferred||!!observed&&observed.ready&&observed.revision===record.revision&&observed.orderId===record.draftOrderId}
export const deliveryMoney=(amount:number,currency:string)=>new Intl.NumberFormat("en-GB",{style:"currency",currency}).format(amount)

export function deliveryProfiles(view:OfferDelivery){
 return [...new Set(view.options.map(option=>option.profileId))].map(id=>({id,name:view.options.find(option=>option.profileId===id)?.profileName,options:view.options.filter(option=>option.profileId===id)}))
}
export function selectDeliveryOption(view:OfferDelivery,selected:string[],optionId:string):string[]{
 const option=view.options.find(option=>option.id===optionId)
 if(!option)throw new Error("Choose an available native delivery method")
 return [...selected.filter(id=>view.options.some(other=>other.id===id&&other.profileId!==option.profileId)),optionId]
}
