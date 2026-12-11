import {test} from "node:test"
import assert from "node:assert/strict"
import {companyIndexResult,indexResult,rankedProducts,searchInput} from "./product-search.ts"
import {mapProduct} from "./mapping.ts"

test("search rejects unbounded queries and invalid pagination before calling Medusa",()=>{
  assert.deepEqual(searchInput({query:"  Manta  "}),{query:"Manta",offset:0,limit:24})
  for(const input of [{query:null},{query:"x".repeat(201)},{query:"tee",offset:-1},{query:"tee",limit:101},{query:"tee",offset:1.5}])assert.throws(()=>searchInput(input))
})
test("native index hits preserve rank and IDs without accepting indexed selling prices",()=>{
  const found=indexResult({results:[{hits:[{id:"white",document:{id:"white",price:1}},{id:"black",document:{id:"black",price:999}},{id:"white"}],metadata:{count:2}}]})
  assert.deepEqual(found,{ids:["white","black"],count:2})
  const product=(id:string,price:number)=>mapProduct({id,title:id,variants:[{id:"v_"+id,calculated_price:{calculated_amount:price}}]})
  const result=rankedProducts(found.ids,[product("black",35),product("white",45)])
  assert.deepEqual(result.map(p=>[p.id,p.price]),[["white",45],["black",35]])
})
test("unavailable search index is distinct from an empty result",()=>{
  assert.deepEqual(indexResult({results:[{hits:[],metadata:{count:0}}]}),{ids:[],count:0})
  assert.throws(()=>indexResult({results:[]}))
  assert.throws(()=>indexResult({results:[{hits:[{id:"../../foreign"}],metadata:{count:1}}]}))
  assert.deepEqual(indexResult({results:[{hits:[{id:"tee"}],metadata:{count:null}}]}),{ids:["tee"],count:1})
})
test("indexed products missing from the authorised catalogue are never rendered",()=>{
  const product=mapProduct({id:"allowed",variants:[{id:"v",calculated_price:{calculated_amount:35}}]})
  assert.deepEqual(rankedProducts(["foreign","allowed"],[product]).map(p=>p.id),["allowed"])
})

test("company search refuses malformed responses and supports unknown estimated counts",()=>{
  assert.deepEqual(companyIndexResult({ids:["tee","sweatshirt"],count:null}),{ids:["tee","sweatshirt"],count:2})
  for(const response of [{count:0},{ids:["foreign/path"],count:1},{ids:[],count:"0"}])assert.throws(()=>companyIndexResult(response))
})
