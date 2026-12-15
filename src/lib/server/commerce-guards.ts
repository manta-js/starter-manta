import {text} from "./mapping"
export class CommerceError extends Error { constructor(message:string, public status=400) { super(message) } }
export const identifier = (value:unknown) => { if(typeof value!=="string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) throw new CommerceError("Invalid identifier"); return value }
export const field = (value:unknown, label:string, max=200) => { const result=text(value).trim(); if(!result || result.length>max) throw new CommerceError(`Check ${label}`); return result }
export const quantity = (value:unknown) => { if(!Number.isSafeInteger(value)||Number(value)<1||Number(value)>10000) throw new CommerceError("Quantity must be between 1 and 10,000"); return Number(value) }
