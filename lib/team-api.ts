import {cookies} from "next/headers";
import {api} from "./owner-api";
export type Membership={business_id:string;employer_id:string;user_id:string;display_name:string;status:"invited"|"active"|"removed"};
export type TeamBusiness={id:string;name:string;technician_id:string};
export async function teamSession(){const token=(await cookies()).get("eezy_technician_session")?.value;if(!token)throw Error("login");const user=await api<{id:string;email_confirmed_at?:string}>("/auth/v1/user",token);if(!user.email_confirmed_at)throw Error("login");return {token,user};}
export async function teamMemberships(s:Awaited<ReturnType<typeof teamSession>>){return api<Membership[]>("/rest/v1/eezy_team_members?select=business_id,employer_id,user_id,display_name,status&order=created_at.desc",s.token)}
export async function ownBusiness(s:Awaited<ReturnType<typeof teamSession>>){return (await api<TeamBusiness[]>("/rest/v1/eezy_businesses?select=id,name,technician_id&technician_id=eq."+s.user.id,s.token))[0]}
