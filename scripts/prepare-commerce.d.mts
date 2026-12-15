export type StorefrontConfig = { commerceMode:"b2c"|"b2b"|"mixed"; plugins:string[]; lists?:{personal?:boolean;company?:boolean;templates?:boolean} }
export function validateConfig(value:unknown): Required<StorefrontConfig>
export function prepareCommerce(root?:string):Promise<Required<StorefrontConfig> & {compositionHash:string}>
export const pluginIds:readonly string[]
