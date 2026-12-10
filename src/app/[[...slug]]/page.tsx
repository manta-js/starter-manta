import type { Metadata } from "next"
import MantaPrototype from "@/components/prototype"
export const dynamic = "force-dynamic"
export default function Page() {
  return <MantaPrototype />
}

export async function generateMetadata({params}:{params:Promise<{slug?:string[]}>}):Promise<Metadata> {
  const {slug}=await params
  return ["reset-password","business-invitation"].includes(slug?.[0]??"") ? {referrer:"no-referrer"} : {}
}
