import {withManta,type MantaConfig,type MantaPluginId} from "../scripts/manta-next-config.mjs"
const plugin:MantaPluginId="documents"
const manta:MantaConfig={commerce:{mode:"b2b_only"},plugins:[plugin,"approvals","purchase-rules"],lists:{personal:false,company:false,templates:false}}
withManta({manta,poweredByHeader:false})
withManta({})
// @ts-expect-error A storefront uses Core's b2b_only convention.
withManta({manta:{commerce:{mode:"b2b"},plugins:[]}})
// @ts-expect-error B2C has no Manta configuration key.
withManta({manta:{commerce:{mode:"b2c"},plugins:[]}})
// @ts-expect-error Plugin identifiers are a literal union, not string[].
withManta({manta:{commerce:{mode:"mixed"},plugins:["unknown-plugin"]}})
// @ts-expect-error Commerce mode is mandatory when Manta is provided.
withManta({manta:{plugins:[]}})
// @ts-expect-error An explicit plugin selection is mandatory.
withManta({manta:{commerce:{mode:"mixed"}}})

const partialLists:MantaConfig={commerce:{mode:"mixed"},plugins:["lists"],lists:{personal:false}}
void partialLists
