import type {CommercialRecord} from "@/lib/data"
export function quoteAccountMetric(records:CommercialRecord[],scope:string,business:boolean){if(!business)return;const quotes=records.filter(record=>record.kind==="quote"&&record.company===scope);return {label:"Open quotes",value:quotes.filter(record=>record.status==="In review"||record.status==="Ready to accept").length,detail:"In progress"}}
