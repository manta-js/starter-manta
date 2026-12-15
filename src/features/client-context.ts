export type ClientActionContext = {
 call:(action:string,scope:string,input?:unknown)=>Promise<import("@/lib/demo-store").Reply>;
 mutate:(action:string,input?:unknown)=>Promise<import("@/lib/demo-store").Reply>;
 getScope:()=>string; scope:string; current:import("@/lib/connected-contract").Snapshot|null;
 company:import("@/lib/connected-contract").Snapshot["companies"][number]|undefined;
 go:(path:string)=>void; href:(path:string)=>string; refresh:()=>Promise<void>;
 safe:(operation:()=>Promise<void>)=>Promise<void>; cartLocked:boolean;
 recovery:import("@/lib/connected-contract").Snapshot["recovery"];
 recoveryKey:(scope:string)=>string;
 setRecovery:import("react").Dispatch<import("react").SetStateAction<import("@/lib/connected-contract").Snapshot["recovery"]>>;
 setCartOpen:(value:boolean)=>void;
}
