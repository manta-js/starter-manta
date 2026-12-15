export function variantQuantityState(variantId:string,_rule:number|undefined,lines:readonly {variantId?:string;quantity:number}[],requested:number){
 void _rule
 const already=lines.filter(line=>line.variantId===variantId).reduce((sum,line)=>sum+line.quantity,0)
 return {multiple:1,already,initialQuantity:1,canAdd:Number.isSafeInteger(requested)&&requested>0&&requested<=10000}
}
