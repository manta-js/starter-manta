import type {Snapshot} from "@/lib/connected-contract"
import type {Entity} from "@/lib/server/mapping"
import type {ExtensionState} from "@/lib/extensions"
import type {Capabilities} from "@/lib/server/commercial"
import type {Session} from "@/lib/server/commerce"
export type Request={idempotencyKey?:string;path:string;method:"GET"|"POST"|"DELETE";body?:Entity;query?:Record<string,string|number|string[]>}
export type FetchMedusa=(path:string,method?:string,body?:Entity,query?:Record<string,string|number|string[]>,options?:{scope?:string;idempotencyKey?:string})=>Promise<Entity>
export type ProductContext={business:boolean;scope:string;fetchMedusa:FetchMedusa;extensions:ExtensionState;strict:boolean}
export type FeatureContext={
 action:string; input:Entity;scope:string;business:boolean;customer:Snapshot["customer"];capabilities:Capabilities|undefined;
 extensions:ExtensionState;config:ReturnType<typeof import("@/lib/server/config").getConfig>;token:string;session:Session;save:()=>void;
 fetchMedusa:FetchMedusa;companyApi:(scope:string,operation:string,input?:Entity)=>Promise<Entity>;
 getCart:()=>Promise<Entity|null>;makeCart:(persist?:boolean)=>Promise<Entity>;
 prepareCart:(cart:Entity,values:Entity)=>Promise<{options:Snapshot["checkout"]["shippingOptions"];selected:string}>;
 products:Snapshot["products"];quoteRequests:boolean;assistance:boolean;salesProposals:boolean;result?:Entity;
}
export type FeatureReadContext=Pick<FeatureContext,"action"|"input"|"scope"|"business"|"customer"|"capabilities"|"fetchMedusa">
export type FeatureEarlyContext=Pick<FeatureContext,"action"|"input"|"scope"|"token"|"config"|"capabilities"|"fetchMedusa"|"companyApi">
export type SnapshotContext=FeatureContext&{cart:Entity|null;commercialRecords:Snapshot["commercial"]}
export type ServerFeature={id:string;
 preflight?:(action:string,scope:string,input:Entity)=>void;
 earlyAction?:(context:FeatureEarlyContext)=>Promise<{result:Entity}|void>;
 readAction?:(context:FeatureReadContext)=>Promise<{result:Entity}|void>;

 paymentMethods?:(response:Entity,authenticated:boolean)=>import("@/lib/extensions").PaymentMethod[];
 preparePayment?:(context:FeatureContext,cart:Entity,method:import("@/lib/extensions").PaymentMethod)=>Promise<boolean>;

 download?:(request:import("next/server").NextRequest,context:{params:Promise<{id:string}>})=>Promise<Response>;
 request?:(scope:string,operation:string,input:Entity)=>Request|undefined;
 action?:(context:FeatureContext)=>Promise<{result:Entity}|void>;
 products?:(products:Snapshot["products"],context:ProductContext)=>Promise<void>;
 snapshot?:(context:SnapshotContext)=>Promise<void>;
 cartLocked?:(context:FeatureContext,cart:Entity)=>Promise<boolean>;
 checkout?:(context:FeatureContext,cart:Entity)=>Promise<void>;
}
