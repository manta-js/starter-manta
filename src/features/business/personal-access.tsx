"use client"
import {ArrowRight} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Avatar, AvatarFallback} from "@/components/ui/avatar"
import Link from "next/link"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {Status} from "@/components/shared"
import {ProfileCard} from "@/components/accounts"
export function BusinessAccountAction(){const demo=useDemo();return demo.mode==="mixed"?<Button variant="outline" onClick={()=>demo.setWorkspaceOpen(true)}>Open business workspace<ArrowRight /></Button>:null}
export function BusinessAdmissionStatus(){
 const demo=useDemo()
 return <Card className="min-w-0 overflow-hidden shadow-none">
  <CardHeader><div className="flex flex-wrap items-start justify-between gap-4"><div className="space-y-2"><CardTitle className="text-base">Business access requests</CardTitle><CardDescription>Follow your requests to join a business workspace.</CardDescription></div><Button variant="outline" size="sm" disabled={demo.busy} onClick={()=>demo.refresh()}>{demo.busy?"Refreshing…":"Refresh status"}</Button></div></CardHeader>
  <CardContent className="px-0">{demo.admissions.length?<Table className="table-fixed"><TableHeader className="hidden sm:table-header-group"><TableRow><TableHead className="w-2/5 pl-6">Company</TableHead><TableHead className="w-1/4">Status</TableHead><TableHead className="pr-6">Details</TableHead></TableRow></TableHeader><TableBody className="block sm:table-row-group">{demo.admissions.map(request=>{
   const company=demo.companies.find(company=>company.id===request.companyId)
   return <TableRow key={request.id} className="block px-6 py-4 sm:table-row sm:p-0"><TableCell className="block whitespace-normal break-words border-0 p-0 pb-2 font-medium sm:table-cell sm:py-5 sm:pl-6">{request.name}</TableCell><TableCell className="block whitespace-normal border-0 p-0 pb-2 sm:table-cell sm:p-2"><Status>{request.status}</Status></TableCell><TableCell className="block whitespace-normal break-words border-0 p-0 text-sm text-muted-foreground sm:table-cell sm:p-2 sm:pr-6"><p>{request.reason||(request.status==="approved"?company?"Your business workspace is available.":"Approved. Check your email for the next steps from your account team.":request.status==="pending"?"Your request is being reviewed.":"No additional details.")}</p>{request.status==="approved"&&company&&<Button size="sm" variant="outline" className="mt-2" disabled={demo.busy} onClick={()=>demo.switchCompany(company.id)}>Open workspace<ArrowRight className="size-4"/></Button>}</TableCell></TableRow>
  })}</TableBody></Table>:<div className="space-y-3 px-6 py-8"><p className="font-medium">No business access requests yet.</p><p className="text-sm text-muted-foreground">Your requests and their latest status will appear here.</p><Button asChild variant="outline"><Link href="/business-access">Request business access</Link></Button></div>}</CardContent>
 </Card>
}
export function BusinessIdentityAccount(){const demo=useDemo();return <>
        <div className="max-w-3xl space-y-8">
          <ProfileCard />
          <div className="space-y-4">
            <h2 className="text-lg font-medium">Your workspaces</h2>
            {demo.companies.map((company) => (
              <Button
                key={company.id}
                variant="outline"
                className="h-auto w-full justify-start gap-4 p-4 text-left"
                onClick={() => demo.switchCompany(company.id)}
              >
                <Avatar className="size-9 rounded-md">
                  <AvatarFallback className="rounded-md text-xs">{company.initials}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="block whitespace-normal break-words text-sm font-medium">{company.name}</span>
                  <span className="block text-xs leading-5 font-normal text-muted-foreground">
                    Authorized workspace
                  </span>
                </span>
                <ArrowRight />
              </Button>
            ))}
          </div>
        </div>
</>}
