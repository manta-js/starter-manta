import test from 'node:test'
import assert from 'node:assert/strict'
import {serverFixture} from './server-fixture.ts'

test('only the active company capabilities grant company, invitation and membership management',async()=>{
 const base='/store/b2b'
 const observed:(string|null)[]=[]
 let companyName='Active'
 let billing:Record<string,string>|undefined
 let role='member'
 let capabilities:unknown
 const writes:{path:string;body:unknown}[]=[]
 const reads:string[]=[]
 const fixture=await serverFixture({mode:'b2b',backend:'http://team.test',key:'pk_native',region:'region_a',channel:'channel_a',secret:'company-test-fixture-with-32-characters',secure:false},[],{
  cookies:async()=>({get:(name:string)=>name.endsWith('_auth')?{value:'test'}:undefined,set:()=>{}}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname
   const company=new Headers(init?.headers).get("X-Manta-Company-Id")
   assert.equal(init?.cache,"no-store")
   if(path===base+'/members')observed.push(company)
   if(path===base+'/me/companies'||path===base+'/invitations/accept')assert.equal(company,null)
   if(init?.method==='POST'&&path!==base+'/invitations/accept')assert.equal(company,'company_a')
   if(init?.method==='POST'){
    if(path===base+'/company'){
     const patch=JSON.parse(String(init.body))
     companyName=patch.name??companyName
     billing=patch.billing_address??billing
    }
    writes.push({path,body:JSON.parse(String(init.body))})
    return Response.json({company_id:'company_a'})
   }
   reads.push(path)
   if(path==='/store/b2b/admission-settings')return Response.json({admission_settings:{registration_mode:'review',invitations_enabled:true}})
   if(path==='/store/regions/region_a')return Response.json({region:{countries:[]}})
   if(path==='/store/customers/me')return Response.json({customer:{id:'customer_a',email:'member@example.test'}})
   if(path==='/store/b2b/me/companies')return Response.json({companies:[{id:'company_b',name:'Other',buyer_role:'admin',buyer_capabilities:['members.manage','invitations.manage']},{id:'company_a',name:companyName,buyer_role:role,buyer_capabilities:capabilities}],count:2})
   if(path==='/store/payment-providers')return Response.json({payment_providers:[]})
   if(path===base+'/invitations')return Response.json({invitations:[{id:'inv_a',role:'member'}],count:1})
   if(path===base+'/addresses')return Response.json({addresses:billing?[{kind:'billing',...billing}]:[],count:billing?1:0})
   for(const resource of ['products','orders','members'])if(path===base+'/'+resource)return Response.json({[resource]:[],count:0})
   throw new Error('Unexpected request '+path)
  },
 })
 const run=(action:string,input:Record<string,unknown>={})=>fixture.commerce(action,'company_a',input)
 const email='buyer@example.test'
 await assert.rejects(run('updateCompany',{name:'Another name',buyer_capabilities:['company.manage']}),{status:403})
 assert.equal(writes.length,0)
 capabilities=['company.manage']
 const billing_address={address_1:'5 High Street',postal_code:'75001',city:'Paris',country_code:'fr'}
 const saved=(await run('updateCompany',{name:'New Company',billing_address})).snapshot
 assert.equal(saved.companies.find(c=>c.id==='company_a')?.name,'New Company')
 assert.equal(saved.billingAddress?.address_1,'5 High Street')
 assert.equal(saved.addresses.company_a,undefined)
 await assert.rejects(run('updateCompany',{billing_address:{...billing_address,company_id:'company_b'}}))
 assert.deepEqual(writes.pop(),{path:base+'/company',body:{name:'New Company',billing_address}})
 await assert.rejects(run('updateCompany',{name:'No',company_id:'company_b',role:'admin'}))
 assert.equal(writes.length,0)
 assert.deepEqual(observed,['company_a'])
 observed.length=0
 capabilities=undefined
 assert.equal((await run('snapshot')).snapshot.invitations.length,0)
 assert.ok(reads.includes(base+'/members'))
 assert.ok(!reads.includes(base+'/invitations'))
 await fixture.commerce('snapshot','company_b',{})
 reads.length=0
 await run('snapshot')
 assert.deepEqual(observed,['company_a','company_b','company_a'])
 for(const action of ['inviteMember','retryInvitation','revokeInvitation','setMemberRole']){
   await assert.rejects(run(action,{email,invitationId:'inv_a',customerId:'customer_b',role:'admin'}),{status:403})
 }
 assert.equal(writes.length,0)
 await run('acceptInvitation',{token:'a'.repeat(43)})
 assert.equal(writes.pop()?.path,'/store/b2b/invitations/accept')
 role='admin'
 for(const malformed of [undefined,[],['members.read'],'invitations.manage']){
   capabilities=malformed
   assert.equal((await run('snapshot')).snapshot.invitations.length,0)
   await assert.rejects(run('inviteMember',{email,buyer_capabilities:['invitations.manage']}),{status:403})
   await assert.rejects(run('setMemberRole',{customerId:'customer_b',role:'member'}),{status:403})
 }
 assert.ok(!reads.includes(base+'/invitations'))
 capabilities=['invitations.manage']
 await assert.rejects(run('setMemberRole',{customerId:'customer_b',role:'admin'}),{status:403})
 assert.equal((await run('inviteMember',{email})).snapshot.invitations.length,1)
 assert.deepEqual(writes.pop(),{path:base+'/invitations',body:{email}})
 role='member'
 capabilities=['members.manage']
 reads.length=0
 await assert.rejects(run('inviteMember',{email}),{status:403})
 for(const target of ['admin','member']){
   await run('setMemberRole',{customerId:'customer_b',role:target})
   assert.deepEqual(writes.pop(),{path:base+'/buyers/customer_b/role',body:{role:target}})
 }
 assert.ok(!reads.includes(base+'/invitations'))
 capabilities=['members.manage','invitations.manage']
 assert.equal((await run('snapshot')).snapshot.invitations.length,1)
})

import ts from 'typescript'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {runInNewContext} from 'node:vm'
import {createElement,type ComponentType} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

test('Member sees the roster but no management actions, even with cached invitations',()=>{
 const source=readFileSync(new URL('../src/features/business/accounts.tsx',import.meta.url),'utf8')
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText
 const model={
   company:{name:'Example',role:'member',buyerCapabilities:[] as string[]},customer:{id:'customer_a'},admissionSettings:{invitationsEnabled:true},
   team:['admin','member'].map((role,i)=>({id:String(i),customerId:'other_'+i,role,name:'Buyer '+i,active:true})),
   invitations:[{id:'hidden',role:'member',email:'hidden@example.test',status:'pending',deliveryStatus:'sent'}],
 }
 const native=createRequire(import.meta.url)
 const exports:Record<string,unknown>={}
 const require=(id:string)=>{
   if(id.startsWith('react'))return native(id)
   if(id==='@/lib/demo-store')return {useDemo:()=>model}
   if(id==='@/lib/commerce')return {invitationActionAllowed:()=>true}
   if(id==='@/lib/data')return {date:()=>''}
   return new Proxy({},{get:(_,key)=>key==='Button'?'button':({children,description}:{children?:string;description?:string})=>children??description??null})
 }
 runInNewContext(code,{require,exports})
 const render=()=>renderToStaticMarkup(createElement(exports.TeamPage as ComponentType))
 const member=render()
 assert.match(member,/Buyer 0/)
 assert.match(member,/Admin/)
 assert.match(member,/Member/)
 assert.doesNotMatch(member,/employee|invit|hidden@example|<button|<select|Revoke|Renew link/i)
 model.company.role='admin'
 assert.doesNotMatch(render(),/Create invitation|Make Member|Make Admin|hidden@example/)
 model.company.buyerCapabilities=['members.manage']
 assert.match(render(),/Make Admin/)
 assert.doesNotMatch(render(),/Create invitation|hidden@example/)
 model.company.buyerCapabilities=['invitations.manage']
 assert.doesNotMatch(render(),/Make Admin|Make Member/)
 assert.match(render(),/Create invitation/)
 model.company.buyerCapabilities.push('members.manage')
 const admin=render()
 assert.match(admin,/Make Member/)
 assert.match(admin,/Make Admin/)
 assert.match(admin,/hidden@example/)
 assert.match(admin,/Create invitation/)
 assert.doesNotMatch(admin,/employee|invite-role/i)
 for(const status of ['pending','expired']){
   model.invitations[0].status=status
   model.invitations[0].role='member'
   assert.match(render(),/Renew link/)
   model.invitations[0].role='admin'
   const restricted=render()
   assert.doesNotMatch(restricted,/Renew link/)
   assert.match(restricted,/merchant can renew/i)
   assert.match(restricted,/Revoke/)
 }
})
