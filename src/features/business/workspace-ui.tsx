"use client"
import {ArrowRight} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Badge} from "@/components/ui/badge"
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from "@/components/ui/dialog"
import {Building2, ChevronDown} from "lucide-react"
export function WorkspaceDialog(){const demo=useDemo();return <>      <Dialog open={demo.workspaceOpen} onOpenChange={demo.setWorkspaceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Open business workspace</DialogTitle>
            <DialogDescription>
              Choose the company you want to buy for. Its cart and order history stay separate.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            {!demo.companies.length && <p className="text-sm text-muted-foreground">No approved company workspace is available for this account.</p>}
            {demo.companies.map((company) => (
              <Button
                key={company.id}
                variant="outline"
                className="h-auto justify-start gap-4 px-4 py-4 text-left"
                onClick={() => demo.switchCompany(company.id)}
              >
                <Badge variant="secondary" className="size-10 justify-center rounded-md">
                  {company.initials}
                </Badge>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{company.name}</span>
                  <span className="block text-xs leading-5 font-normal text-muted-foreground">
                    Authorized workspace
                  </span>
                </span>
                <ArrowRight className="size-4" />
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog></>}
export function BusinessWorkspaceButton({mobile=false,onNavigate}:{mobile?:boolean;onNavigate?:()=>void}){
 const demo=useDemo()
 return <Button variant="outline" size={mobile?"default":"sm"} className={mobile?"mt-4 justify-between":"mr-2 hidden lg:inline-flex"} aria-label="Business workspace" onClick={()=>{onNavigate?.();if(demo.signedIn)demo.setWorkspaceOpen(true);else demo.go("/login")}}>{mobile?<>Business workspace<ArrowRight /></>:<><Building2 className="size-4 xl:hidden"/><span className="hidden xl:inline">Business workspace</span><ChevronDown className="hidden size-3 xl:block"/></>}</Button>
}
