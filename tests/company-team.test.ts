import test from 'node:test'
import assert from 'node:assert/strict'
import { companyRequest, listCompanyResourcePages } from '../src/lib/server/company-protocol.ts'

test('every company buyer can use explicit team routes with an automatic Member invitation', () => {
  assert.deepEqual(companyRequest('company_a','members',{offset:100,limit:100}), {path:'/store/b2b/companies/company_a/members',method:'GET',query:{limit:100,offset:100}})
  assert.deepEqual(companyRequest('company_a','inviteMember',{email:'Buyer@example.com'}), {path:'/store/b2b/companies/company_a/invitations',method:'POST',body:{email:'Buyer@example.com'}})
  assert.deepEqual(companyRequest('company_a','retryInvitation',{invitationId:'inv_a'}), {path:'/store/b2b/companies/company_a/invitations/inv_a/retry',method:'POST',body:{}})
  assert.deepEqual(companyRequest('company_a','revokeInvitation',{invitationId:'inv_a'}), {path:'/store/b2b/companies/company_a/invitations/inv_a/revoke',method:'POST',body:{}})
  assert.throws(()=>companyRequest('company_a','inviteMember',{email:'invalid'}))
  assert.throws(()=>companyRequest('company_a','revokeInvitation',{invitationId:'../inv'}))
})
test('team pagination reads members beyond the first hundred and refuses incomplete responses',async()=> {
  const calls: [number, number][]=[]
  const rows=await listCompanyResourcePages(async(offset,limit)=>{calls.push([offset,limit]);return {rows:Array.from({length:offset===0?100:1},(_,i)=>offset+i),count:101}})
  assert.equal(rows.length,101)
  assert.deepEqual(calls,[[0,100],[100,100]])
  await assert.rejects(()=>listCompanyResourcePages(async()=>({rows:[],count:1})),/Incomplete/)
})

test('native recovery separates a reset token from normal customer authentication', async()=> {
  const {accountRecoveryRequest}=await import('../src/lib/server/account-recovery.ts')
  assert.deepEqual(accountRecoveryRequest({action:'request',email:' buyer@example.com '}),{path:'/auth/customer/emailpass/reset-password',body:{identifier:'buyer@example.com'},token:undefined})
  assert.deepEqual(accountRecoveryRequest({action:'reset',token:'abc.def.ghi',password:'abcdefgh',email:'ignored@example.com'}),{path:'/auth/customer/emailpass/update',body:{password:'abcdefgh'},token:'abc.def.ghi'})
  assert.throws(()=>accountRecoveryRequest({action:'reset',token:'bad',password:'abcdefgh'}))
  assert.throws(()=>accountRecoveryRequest({action:'request',email:'invalid'}))
})

test('commercial history includes explicit pagination for Core offers',()=> {
  assert.deepEqual(companyRequest('company_a','negotiations',{offset:100,limit:100}),{path:'/store/b2b/companies/company_a/quotes',method:'GET',query:{limit:100,offset:100}})
})

test('Core settings control mixed and private access while B2C stays native', async()=> {
  const {effectiveCommerceMode}=await import('../src/lib/commerce.ts')
  assert.equal(effectiveCommerceMode('mixed','b2b_only'),'b2b')
  assert.equal(effectiveCommerceMode('b2b','mixed'),'mixed')
  assert.equal(effectiveCommerceMode('b2c',undefined),'b2c')
  assert.throws(()=>effectiveCommerceMode('mixed',undefined),/mode/)
})

test('paused invitations still allow revocation but block issue and renewal',async()=>{
  const {invitationActionAllowed}=await import('../src/lib/commerce.ts')
  assert.equal(invitationActionAllowed('inviteMember',false),false)
  assert.equal(invitationActionAllowed('retryInvitation',false),false)
  assert.equal(invitationActionAllowed('revokeInvitation',false),true)
  assert.equal(invitationActionAllowed('inviteMember',true),true)
})
test('private tokens are removed from browser URLs without dropping other state',async()=>{
  const {withoutPrivateToken}=await import('../src/lib/auth-navigation.ts')
  assert.equal(withoutPrivateToken('https://store.test/reset-password?token=secret&view=form#new'),'/reset-password?view=form#new')
  assert.equal(withoutPrivateToken('https://store.test/business-invitation?token=secret'),'/business-invitation')
})

test('invited signup claims a native identity before separate explicit acceptance',async()=>{
  const {customerRegistrationRequest}=await import('../src/lib/server/customer-registration.ts')
  const profile={email:'buyer@example.com',first_name:'QA',last_name:'Buyer'}
  assert.deepEqual(customerRegistrationRequest('a'.repeat(43),profile),{path:'/store/b2b/invitations/claim',body:{token:'a'.repeat(43)}})
  assert.deepEqual(customerRegistrationRequest(undefined,profile),{path:'/store/customers',body:profile})
  assert.throws(()=>customerRegistrationRequest('invalid',profile))
})

test('business admission uses its region currency and selected supported country',async()=>{
  const {buildAdmissionPayload}=await import('../src/lib/server/admission-payload.ts')
  const input={firstName:'QA',lastName:'Buyer',email:'buyer@example.com',company:'QA Company',address:'12 Market Street',postal:'SW1A 1AA',city:'London',phone:'+442000000000'}
  const uk=buildAdmissionPayload({...input,country:'GB'},{currency_code:'gbp',countries:[{iso_2:'gb'}]})
  assert.equal(buildAdmissionPayload(input,{currency_code:'gbp',countries:[{iso_2:'gb'},{iso_2:'fr'}]}).country_code,'gb');
  assert.equal(uk.country_code,'gb');assert.equal(uk.billing_address.country_code,'gb');assert.equal(uk.currency_code,'gbp');assert.equal(uk.contact.phone,input.phone);assert.equal('vat_number' in uk,false)
  const fr=buildAdmissionPayload({...input,phone:'',taxId:' '},{currency_code:'eur',countries:[{iso_2:'fr'}]})
  assert.equal(fr.country_code,'fr');assert.equal(fr.currency_code,'eur');assert.equal('phone' in fr.contact,false);assert.equal('vat_number' in fr,false)
  assert.throws(()=>buildAdmissionPayload({...input,country:'US'},{currency_code:'gbp',countries:[{iso_2:'gb'}]}),/country/)
  assert.throws(()=>buildAdmissionPayload(input,{currency_code:'gbp',countries:[]}),/country/)
})

test('invitations always create Members and role changes are separate requests',async()=>{
 const {companyRequest:nativeRequest}=await import('../src/lib/server/company-native-protocol.ts')
 const email='Buyer@example.com'
 for(const request of [companyRequest,nativeRequest]){
   assert.deepEqual(request('company_a','inviteMember',{email}).body,{email})
   for(const role of ['admin','employee']){
     assert.deepEqual(request('company_a','setMemberRole',{customerId:'customer_b',role}),{path:'/store/b2b/companies/company_a/buyers/customer_b/role',method:'POST',body:{role}})
     assert.throws(()=>request('company_a','inviteMember',{email,role}))
   }
   assert.throws(()=>request('company_a','setMemberRole',{customerId:'../other',role:'admin'}))
   assert.throws(()=>request('company_a','setMemberRole',{customerId:'customer_b',role:'owner'}))
 }
})

test('team management uses Admin and Member, without an invitation selector or purchase restriction',async()=>{
 const {readFileSync}=await import('node:fs')
 const source=(file:string)=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8')
 const team=source('features/business/accounts.tsx')
 assert.match(team,/demo\.inviteMember\(email\)/)
 assert.match(team,/demo\.setMemberRole/)
 assert.match(team,/Make Admin/)
 assert.match(team,/Make Member/)
 assert.doesNotMatch(team,/invite-role|inviteRole|Employee/)
 for(const file of ['components/approvals.tsx','components/draft-placement.tsx']){
   assert.doesNotMatch(source(file),/Order placement unavailable|demo\.company\?\.role==="employee"/)
 }
})
