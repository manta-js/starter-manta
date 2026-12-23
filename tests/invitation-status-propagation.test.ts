import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { stripTypeScriptTypes } from "node:module"
import { runInNewContext } from "node:vm"
import { invitationFailure } from "../src/lib/invitation-state.ts"

// Exercise the real transport and mutation bodies together without a React or
// Next router. A classification-only test would miss status lost by the hook.
const source = readFileSync(new URL("../src/lib/demo-store.tsx", import.meta.url), "utf8")
const transport = source.slice(source.indexOf("async function call("), source.indexOf("function useDemoValue("))
const mutation = source.slice(source.indexOf("const mutate = async"), source.indexOf("const safe = async"))
assert(transport.startsWith("async function call("))
assert(mutation.startsWith("const mutate = async"))
const program = stripTypeScriptTypes(transport + mutation + '\nmutate("acceptInvitation", {token: "a".repeat(43)})')
for (const [status, message, terminal, switchAccount] of [
  [410, "Invitation expired, revoked or already accepted", true, false],
  [403, "Sign in with the invited email address", false, true],
  [401, "Unauthorized", false, true],
  [404, "Invitation not found", true, false],
  [503, "Backend unavailable", false, false],
] as const) test(`Invitation HTTP${status} survives transport and mutation without retry`, async () => {
  let requests = 0
  const busy: boolean[] = []
  const context = {
    purchase: undefined,
    window: {location: {pathname: "/business-invitation"}},
    fetch: async (url: string, init?: RequestInit) => {
      requests++
      assert.equal(url, "/api/commerce")
      assert.equal(JSON.parse(String(init?.body)).action, "acceptInvitation")
      return new Response(JSON.stringify({error: message}), {status})
    },
    inFlight: {current: false}, scopeRef: {current: "personal"}, revision: {current: 0},
    setBusy: (value: boolean) => busy.push(value), setError: () => {}, setSnapshot: () => {},
    refresh: async () => { throw new Error("An unconfirmed write must not trigger a retry") },
  }
  await assert.rejects(runInNewContext(program, context, {timeout: 1000}), (error: unknown) => {
    const failure = error as {status?: number; message?: string}
    assert.equal(failure.status, status)
    const view = invitationFailure(failure)
    assert.equal(view.terminal, terminal)
    assert.equal(view.switchAccount, switchAccount)
    return true
  })
  assert.equal(requests, 1)
  assert.equal(context.inFlight.current, false)
  assert.deepEqual(busy, [true, false])
})
