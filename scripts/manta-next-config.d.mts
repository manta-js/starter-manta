import type {NextConfig} from "next"
export type MantaPluginId = "quotation" | "sales-proposals" | "company-credit" | "lists" | "sales-representative" | "bank-transfer" | "documents" | "approvals" | "purchase-rules"
export type MantaConfig={commerce:{mode:"b2b_only"|"mixed"};plugins:readonly MantaPluginId[];lists?:{personal?:boolean;company?:boolean;templates?:boolean}}
export type MantaNextConfig=NextConfig & {manta?:MantaConfig}
export function withManta(options:MantaNextConfig):(phase?:string)=>Promise<NextConfig>
