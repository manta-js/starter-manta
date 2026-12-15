import { createHash } from "node:crypto"
import { readFile, readdir, mkdir, writeFile, rename, rm } from "node:fs/promises"
import { resolve, join } from "node:path"
import { pathToFileURL, fileURLToPath } from "node:url"

export const pluginIds = Object.freeze(["quotation", "sales-proposals", "company-credit", "lists", "sales-representative", "bank-transfer", "documents", "approvals", "purchase-rules"])
export function validateConfig(value) {
  const object = input => input !== null && typeof input === "object" && !Array.isArray(input)
  if (!object(value)) throw new Error("storefront.config.mjs must export a configuration object")
  if (Object.keys(value).some(key => !["commerceMode", "plugins", "lists"].includes(key))) throw new Error("Unknown storefront configuration option")
  if (!["b2c", "b2b", "mixed"].includes(value.commerceMode)) throw new Error("commerceMode must be b2c, b2b or mixed")
  if (!Array.isArray(value.plugins) || value.plugins.some(id => !pluginIds.includes(id))) throw new Error("plugins must be an explicit list of known plugin identifiers")
  if (new Set(value.plugins).size !== value.plugins.length) throw new Error("Duplicate storefront plugin")
  if (value.commerceMode === "b2c" && value.plugins.some(id => !["bank-transfer", "documents"].includes(id))) throw new Error("B2B plugins require b2b or mixed commerceMode")
  if (value.lists !== undefined && (!object(value.lists) || Object.entries(value.lists).some(([key, enabled]) => !["personal", "company", "templates"].includes(key) || typeof enabled !== "boolean"))) throw new Error("lists accepts only boolean personal, company and templates options")
  if (!value.plugins.includes("lists") && value.lists && Object.values(value.lists).some(Boolean)) throw new Error("Enabled list options require the lists plugin")
  const plugins = pluginIds.filter(id => value.plugins.includes(id))
  const enabled = plugins.includes("lists")
  return {commerceMode:value.commerceMode, plugins, lists:{personal:enabled && (value.lists?.personal ?? true), company:enabled && (value.lists?.company ?? true), templates:enabled && (value.lists?.templates ?? true)}}
}
const slots = {
  quotation: {QuoteRequest:"@/features/quotation/quote-request",QuotationPage:"@/features/quotation/client"},
  "sales-proposals": {SalesProposalsPage:"@/features/sales-proposals/client"},
  "company-credit": {CompanyCreditPanel:"@/features/company-credit/panels"},
  lists:{ListsPage:"@/components/lists",SaveToList:"@/components/lists"},
  "bank-transfer": {BankCartPanel:"@/features/bank-transfer/panels",BankOrderPanel:"@/features/bank-transfer/panels"},
  documents:{CompanyDocuments:"@/components/company-documents",OrderDocumentsPanel:"@/components/order-documents"},
  approvals:{ApprovalsPage:"@/components/approvals",ApprovalLanding:"@/components/approvals",CartApprovalPanel:"@/components/approvals"},
  "purchase-rules":{PurchaseNotice:"@/features/purchase-rules/panels"},
}
const preparations = new Map()
export function prepareCommerce(root = process.cwd()) {
 root=resolve(root)
 const previous=preparations.get(root)??Promise.resolve()
 const pending=previous.catch(()=>{}).then(()=>generateCommerce(root))
 preparations.set(root,pending)
 return pending.finally(()=>{if(preparations.get(root)===pending)preparations.delete(root)})
}
async function generateCommerce(root) {
  const filename=resolve(root,"storefront.config.mjs")
  const source=await readFile(filename,"utf8")
  const raw=(await import(`${pathToFileURL(filename).href}?source=${createHash("sha256").update(source).digest("hex")}`)).default
  const config=validateConfig(raw)
  const compositionHash=createHash("sha256").update(JSON.stringify(config)).digest("hex")
  const manifest={...config,compositionHash}
  const client=['"use client"']
  for(const [id,exports] of Object.entries(slots)) for(const [name,path] of Object.entries(exports)) {
    if(config.plugins.includes(id)) client.push(`export { ${name} } from "${path}"`)
    else client.push(`export const ${name}: typeof import("${path}").${name} = () => null as unknown as ReturnType<typeof import("${path}").${name}>`)
  }
  const businessSlots={CartRecoveryWidget:"@/components/recovery",BusinessRegistrationPage:"@/features/business/access",BusinessInvitationPage:"@/features/business/access",BusinessAccessLink:"@/features/business/access",BusinessAdmissionStatus:"@/features/business/personal-access",BusinessIdentityAccount:"@/features/business/personal-access",BusinessAccountAction:"@/features/business/personal-access",WorkspaceDialog:"@/features/business/workspace-ui",BusinessWorkspaceButton:"@/features/business/workspace-ui",BusinessShell:"@/features/business/shell",CompanyAccount:"@/features/business/accounts",OrdersPage:"@/features/business/accounts",ReorderPage:"@/features/business/accounts",TeamPage:"@/features/business/accounts"}
  for(const [name,path] of Object.entries(businessSlots))client.push(config.commerceMode!=="b2c" ? `export {${name}} from "${path}"` : `export const ${name}:typeof import("${path}").${name}=()=>null as unknown as ReturnType<typeof import("${path}").${name}>`)
  client.push(config.plugins.includes("purchase-rules") ? 'export {variantQuantityState,purchaseCheckoutAllowed} from "@/features/purchase-rules/client"' : 'export {variantQuantityState} from "@/lib/native-quantity"\nexport const purchaseCheckoutAllowed:(purchase?:import("@/lib/extensions").PurchaseView)=>boolean = ()=>true')
  client.push(config.plugins.includes("quotation") ? 'export {quoteAccountMetric} from "@/features/quotation/account"' : 'export const quoteAccountMetric:typeof import("@/features/quotation/account").quoteAccountMetric=()=>undefined')
  client.push(config.plugins.includes("sales-proposals") ? 'export {proposalAccountMetric,ProposalAccountHighlights} from "@/features/sales-proposals/account"' : 'export const proposalAccountMetric:typeof import("@/features/sales-proposals/account").proposalAccountMetric=()=>undefined\nexport const ProposalAccountHighlights:typeof import("@/features/sales-proposals/account").ProposalAccountHighlights=()=>null as unknown as ReturnType<typeof import("@/features/sales-proposals/account").ProposalAccountHighlights>')
  client.push(config.plugins.includes("approvals") ? 'export {checkoutPlacementAllowed} from "@/features/approvals/client-guards"' : 'export const checkoutPlacementAllowed:(business:boolean,status?:import("@/lib/approvals").CartApprovalStatus)=>boolean=()=>true')
  client.push(`export const cartLockMessage=${JSON.stringify(config.plugins.includes("approvals")?"This cart is awaiting approval or payment. Open checkout to resolve it before editing.":"This cart has a prepared payment. Open checkout to resolve it before editing.")}`)
  client.push(`export const placementBlockedMessage=${JSON.stringify(config.plugins.includes("approvals")?"Obtain any required approval, then review the order again to prepare payment.":"This purchase cannot be placed. Review the current order before preparing payment.")}`)
  const actionMethods={business:["loadRecoveryCarts","selectRecoveryCart","discardRecovery","acceptInvitation","switchCompany","inviteMember","setMemberRole","retryInvitation","revokeInvitation"],quotation:["requestQuote"],negotiation:["updateRecord","prepareOffer","readNegotiationMessages","respondNegotiation","placeOffer"],documents:["readOrderDocuments","readOrderDocument","readCompanyDocuments","readCompanyDocument","generateLineSheet"],"company-credit":["applyCredit","removeCredit","creditHistory"],"bank-transfer":["readBankOrder","uploadBankProof","downloadBankProof"],lists:["listAction","addListToCart"],approvals:["approvalAction","requestApproval"]}
  client.push('import type {ClientActionContext} from "@/features/client-context"')
  for(const id of Object.keys(actionMethods)) {
    const active=id==="business"?config.commerceMode!=="b2c":id==="negotiation" ? config.plugins.some(id=>["quotation","sales-proposals"].includes(id)) : config.plugins.includes(id)
    if(active)client.push(`import {createActions as ${id.replaceAll("-","_")}Actions} from "@/features/${id}/actions"`)
  }
  client.push('const unavailable = () => { throw new Error("This action is absent from the storefront composition") }')
  client.push('export function useClientActions(context:ClientActionContext){void context;return {')
  for(const [id,methods] of Object.entries(actionMethods)) {
    const active=id==="business"?config.commerceMode!=="b2c":id==="negotiation" ? config.plugins.some(id=>["quotation","sales-proposals"].includes(id)) : config.plugins.includes(id)
    client.push(active ? `...${id.replaceAll("-","_")}Actions(context),` : `...({${methods.map(name=>`${name}:unavailable`).join(",")}} as unknown as ReturnType<typeof import("@/features/${id}/actions").createActions>),`)
  }
  client.push('}}')
  client.push(config.commerceMode!=="b2c" ? 'export {clientScope,workspaceHref,loginDestination} from "@/features/business/actions"' : 'export const clientScope:(pathname:string)=>{companyMatch:RegExpMatchArray|null;scope:string}=()=>({companyMatch:null,scope:"personal"})\nexport const workspaceHref=(business:boolean,companyId:string|undefined,path:string)=>{void business;void companyId;return path}\nexport const loginDestination:(snapshot:import("@/lib/connected-contract").Snapshot)=>string=()=>"/account"')
  client.push(config.plugins.includes("approvals") ? 'export {approvalLocksCart} from "@/features/approvals/actions"' : 'export const approvalLocksCart: (request?:{status?:string}|null)=>boolean = () => false')
  client.push(config.plugins.some(id=>["quotation","sales-proposals"].includes(id)) ? `export { DraftPlacementPanel } from "@/features/negotiation/${config.plugins.includes("approvals") ? "approved-placement" : "native-placement"}"` : 'export const DraftPlacementPanel: typeof import("@/features/negotiation/native-placement").DraftPlacementPanel = () => null as unknown as ReturnType<typeof import("@/features/negotiation/native-placement").DraftPlacementPanel>')
  const server=[`export {coreCommerce} from "${config.commerceMode==="b2c" ? "@/lib/server/native-core" : "@/features/business/server"}"`,'import {paymentMethods as nativePaymentMethods} from "@/lib/server/native-payment"','import type {ServerFeature,FeatureContext,ProductContext,SnapshotContext,FetchMedusa,FeatureReadContext,FeatureEarlyContext} from "@/features/server-context"','import type {Entity} from "@/lib/server/mapping"','import type {Snapshot} from "@/lib/connected-contract"']
  for(const id of config.plugins) server.push(`import { feature as ${id.replaceAll("-", "_")} } from "@/features/${id}/server"`)
  if(config.plugins.some(id=>["quotation","sales-proposals"].includes(id)))server.push('import {feature as negotiation} from "@/features/negotiation/server"')
  server.push(`export const serverFeatures: ServerFeature[] = [${[...config.plugins.map(id=>id.replaceAll("-","_")),...(config.plugins.some(id=>["quotation","sales-proposals"].includes(id))?["negotiation"]:[])].join(", ")}]`)
  server.push(`export function paymentMethods(response:Entity,authenticated:boolean){return [...nativePaymentMethods(response,authenticated),...serverFeatures.flatMap(feature=>feature.paymentMethods?.(response,authenticated)??[])]}
export async function featurePayment(ctx:FeatureContext,cart:Entity,method:import("@/lib/extensions").PaymentMethod){for(const feature of serverFeatures)if(await feature.preparePayment?.(ctx,cart,method))return true;return false}
export function featurePreflight(action:string,scope:string,input:Entity){for(const feature of serverFeatures)feature.preflight?.(action,scope,input)}
export async function featureEarlyAction(ctx:FeatureEarlyContext){for(const feature of serverFeatures){const response=await feature.earlyAction?.(ctx);if(response)return response}}
export async function featureReadAction(ctx:FeatureReadContext){for(const feature of serverFeatures){const response=await feature.readAction?.(ctx);if(response)return response}}
export async function featureActions(ctx:FeatureContext){for(const feature of serverFeatures){const response=await feature.action?.(ctx);if(response)return response}}
export async function featureProducts(products:Snapshot["products"],ctx:ProductContext){for(const feature of serverFeatures)await feature.products?.(products,ctx)}
export async function featureSnapshot(ctx:SnapshotContext){for(const feature of serverFeatures)await feature.snapshot?.(ctx)}
export async function featureCartLocked(ctx:FeatureContext,cart:Entity){for(const feature of serverFeatures)if(await feature.cartLocked?.(ctx,cart))return true;return false}
export async function featureCheckout(ctx:FeatureContext,cart:Entity){for(const feature of serverFeatures)await feature.checkout?.(ctx,cart)}
export function featureResource(scope:string,operation:string,input:Entity){for(const feature of serverFeatures){const resource=feature.request?.(scope,operation,input);if(resource)return resource}}
export async function documentDownload(request:import("next/server").NextRequest,context:{params:Promise<{id:string}>}){for(const feature of serverFeatures)if(feature.download)return feature.download(request,context);return Response.json({error:"Not found"},{status:404})}
export async function featureRequest(scope:string,operation:string,input:Entity,fetchMedusa:FetchMedusa){for(const feature of serverFeatures){const resource=feature.request?.(scope,operation,input);if(resource)return fetchMedusa(resource.path,resource.method,resource.body,resource.query)}throw new Error("This operation is absent from the storefront composition")}`)
  const target=join(root,".manta/generated")
  await mkdir(target,{recursive:true})
  const files={
    "manifest.ts":`// Generated from storefront.config.mjs. Public, build-time data only.\nexport const composition = ${JSON.stringify(manifest,null,2)} as const\n`,
    "features.client.tsx":client.join("\n")+"\n",
    "features.server.ts":server.join("\n")+"\n",
  }
  for(const [name,content] of Object.entries(files)){
    const temporary=join(target,`${name}.${process.pid}.tmp`)
    await writeFile(temporary,content)
    await rename(temporary,join(target,name))
  }
  for(const name of await readdir(target))if(!(name in files))await rm(join(target,name),{recursive:true,force:true})
  return manifest
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) prepareCommerce().catch(error=>{console.error(error);process.exitCode=1})
