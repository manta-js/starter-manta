/** Native customer password recovery, with reset credentials isolated from session cookies. */
export function accountRecoveryRequest(input:Record<string,unknown>) {
  if(input.action === "request") {
    const email=typeof input.email === "string" ? input.email.trim() : ""
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Check your email address.")
    return {path:"/auth/customer/emailpass/reset-password",body:{identifier:email},token:undefined}
  }
  if(input.action === "reset") {
    const token=typeof input.token === "string" ? input.token : ""
    if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||token.length>16000)throw new Error("This reset link is incomplete. Request a new link.")
    const password=typeof input.password === "string" ? input.password : ""
    if(password.length<8||password.length>256)throw new Error("Use a password between 8 and 256 characters.")
    return {path:"/auth/customer/emailpass/update",body:{password},token}
  }
  throw new Error("Unknown password recovery action.")
}
