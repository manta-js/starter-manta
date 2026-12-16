import type {Snapshot} from "@/lib/connected-contract"
import type {Entity} from "@/lib/server/mapping"
import type {FetchMedusa, Request} from "@/features/server-context"
import type {Session} from "@/lib/server/commerce"
export type CompanyApi=(scope:string,operation:string,input?:Entity)=>Promise<Entity>
export type ActorResolution={action:string;input:Entity;customer:Snapshot["customer"];companies:Snapshot["companies"];admissionPayload?:Entity;fetchMedusa:FetchMedusa}
export type ActorAction={buyerCapabilities:string[];action:string;input:Entity;business:boolean;scope:string;admissionSettings:Snapshot["admissionSettings"];companyApi:CompanyApi}
export type RecoveryContext={action:string;input:Entity;business:boolean;scope:string;session:Session;save:()=>void;companyApi:CompanyApi}
export type CompanySnapshot={buyerCapabilities:string[];business:boolean;scope:string;customer:Snapshot["customer"];mode:Snapshot["mode"];companyApi:CompanyApi;fetchMedusa:FetchMedusa}
export type CoreCommerce={
 request:(scope:string,operation:string,input:Entity)=>Request|undefined;
 admissionSettings:(fetchMedusa:FetchMedusa)=>Promise<Snapshot["admissionSettings"]>;
 registrationRequest:(token:unknown,profile:Entity)=>{path:string;body:Entity};
 prepareRegistration:(context:{input:Entity;region:Entity;admissionSettings:Snapshot["admissionSettings"];fetchMedusa:FetchMedusa;token:string})=>Promise<{payload?:Entity;reuseCustomer:boolean}>;
 listCompanies:(fetchMedusa:FetchMedusa)=>Promise<Snapshot["companies"]>;
 resolveActor:(context:ActorResolution)=>Promise<{companies:Snapshot["companies"];result?:Entity}>;
 actorAction:(context:ActorAction)=>Promise<Entity|undefined>;
 recovery:(context:RecoveryContext)=>Promise<Snapshot["recovery"]>;
 snapshot:(context:CompanySnapshot)=>Promise<{team:Snapshot["team"];invitations:Snapshot["invitations"];admissions:Snapshot["admissions"]}>;
}
