import type {MantaConfig,MantaPluginId} from "./manta-next-config.mjs"
export type NormalizedStorefrontConfig={commerceMode:"b2c"|"b2b"|"mixed";plugins:MantaPluginId[];lists:{personal:boolean;company:boolean;templates:boolean}}
export function validateConfig(value:unknown):NormalizedStorefrontConfig
export function prepareCommerce(value:MantaConfig|undefined,root?:string):Promise<NormalizedStorefrontConfig & {compositionHash:string}>
export const pluginIds:readonly MantaPluginId[]
