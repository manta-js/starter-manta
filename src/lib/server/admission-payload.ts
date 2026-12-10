type Input=Record<string,unknown>
const value=(input:unknown)=>typeof input==="string"?input.trim():""
function required(input:unknown,label:string,max:number) {
  const result=value(input)
  if(!result||result.length>max)throw new Error(`Check ${label}`)
  return result
}
function optional(input:unknown,label:string,max:number) {
  const result=value(input)
  if(result.length>max)throw new Error(`Check ${label}`)
  return result
}
/** Validate the entire admission before authentication can create any identity. */
export function buildAdmissionPayload(input:Input,region:Input) {
  const countries=Array.isArray(region.countries)?region.countries.map(country=>value((country as Input)?.iso_2).toLowerCase()).filter(code=>/^[a-z]{2}$/.test(code)):[]
  if(input.country!==undefined&&typeof input.country!=="string")throw new Error("Choose a country supported by this region")
  const country=value(input.country).toLowerCase()||countries[0]
  if(!country||!countries.includes(country))throw new Error("Choose a country supported by this region")
  const currency=value(region.currency_code).toLowerCase()
  if(!/^[a-z]{3}$/.test(currency))throw new Error("The region currency is unavailable")
  const email=required(input.email,"email",254)
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Check email")
  const vat=optional(input.taxId,"VAT number",50),phone=optional(input.phone,"phone",50)
  return {
    legal_name:required(input.company,"company name",200),
    ...(vat?{vat_number:vat}:{}),country_code:country,currency_code:currency,
    contact:{first_name:required(input.firstName,"first name",100),last_name:required(input.lastName,"last name",100),email,...(phone?{phone}:{})},
    billing_address:{address_1:required(input.address,"address",200),postal_code:required(input.postal,"postal code",30),city:required(input.city,"city",100),country_code:country},
  }
}
