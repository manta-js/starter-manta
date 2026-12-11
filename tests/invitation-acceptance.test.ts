import test from "node:test"
import assert from "node:assert/strict"
import { validInvitationToken, invitationFailure } from "../src/lib/invitation-state.ts"
import { invitationLoginDestination, withoutPrivateToken } from "../src/lib/auth-navigation.ts"
import { customerRegistrationRequest } from "../src/lib/server/customer-registration.ts"
test("Core invitation token is opaque, syntax checked and never used as a redirect",()=>{
 const token="a".repeat(43)
 assert.equal(validInvitationToken(token),true)
 for(const invalid of ["", "a".repeat(42),"a".repeat(44),"https://evil.test", "a.b.c",null])assert.equal(validInvitationToken(invalid),false)
 assert.deepEqual(customerRegistrationRequest(token,{email:"invited@example.test"}),{path:"/store/b2b/invitations/claim",body:{token}})
 assert.equal(invitationLoginDestination("/business-invitation","?token="+token+"&next=https://evil.test"),"/business-invitation")
 assert.equal(withoutPrivateToken("https://store.test/business-invitation?token="+token),"/business-invitation")
})
test("invalid and unavailable invitations do not masquerade as success",()=>{
 for(const status of [400,404,410])assert.equal(invitationFailure({status}).terminal,true)
 const unavailable=invitationFailure({status:410})
 assert.match(unavailable.message,/expired, been revoked, or already been accepted/)
 assert.equal(unavailable.title,"Invitation no longer available")
 assert.doesNotMatch(invitationFailure({status:404}).message,/Your authorized workspace/)
})
test("wrong account is distinguished from company refusal and transient failure",()=>{
 const wrong=invitationFailure({status:403,message:"Sign in with the invited email address"})
 assert.equal(wrong.switchAccount,true);assert.equal(wrong.terminal,false)
 assert.equal(invitationFailure({status:403,message:"Company suspended"}).switchAccount,false)
 assert.equal(invitationFailure({status:401}).switchAccount,true)
 assert.equal(invitationFailure({status:502}).terminal,false)
})
