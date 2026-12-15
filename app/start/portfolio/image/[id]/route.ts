import {workspaceSession} from "../../../../../lib/workspace-api";
import {lookImage} from "../../../../../lib/portfolio-api";
export const dynamic="force-dynamic";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){try{const s=await workspaceSession();return lookImage((await params).id,s.token,s.business.id)}catch{return new Response(null,{status:404})}}
