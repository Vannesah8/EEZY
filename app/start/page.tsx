import Link from "next/link";
import {redirect} from "next/navigation";
import {cookies} from "next/headers";
import {api,configured} from "../../lib/owner-api";
import {register,login,setup,logout} from "./actions";
export const dynamic="force-dynamic";
const messages:Record<string,string>={registered:"Check your email to confirm your account, then return here to sign in.",register_failed:"Unable to register. Check your details or try signing in.",login_failed:"Unable to sign in. Check your email confirmation and credentials.",setup_done:"Your business and 14-day pilot trial have been saved.",setup_failed:"Unable to save business. The booking name may be taken."};
type Business={id:string;name:string;slug:string};
type Subscription={plan:string;status:string;monthly_kes:number;current_period_end:string|null};
export default async function Start({searchParams}:{searchParams:Promise<{message?:string}>}){
 const q=await searchParams,message=typeof q.message==="string"?messages[q.message]:"";
 let signed=false,business:Business|undefined,subscription:Subscription|undefined,loadFailed=false;
 const token=(await cookies()).get("eezy_technician_session")?.value;
 if(configured()&&token){try{
  const user=await api<{id:string;email_confirmed_at?:string}>("/auth/v1/user",token);
  if(!user.email_confirmed_at)throw Error();
  signed=true;
  const businesses=await api<Business[]>("/rest/v1/eezy_businesses?select=id,name,slug&technician_id=eq."+encodeURIComponent(user.id),token);
  business=businesses[0];
  if(business){const rows=await api<Subscription[]>("/rest/v1/eezy_subscriptions?select=plan,status,monthly_kes,current_period_end&business_id=eq."+encodeURIComponent(business.id),token);subscription=rows[0]}
 }catch{loadFailed=signed}}
 if(configured()&&!signed)redirect("/login");
 return <main className="content" style={{margin:"auto",maxWidth:760,minHeight:"100vh",background:"#fff",paddingTop:45}}><Link className="logo" href="/">eezy<span>.</span></Link><p className="eyebrow">YOUR BEAUTY BUSINESS</p><h1>Your business, your way.</h1>{message&&<p className="notice" role="status">{message}</p>}
 {!configured()?<article className="panel"><h2>Registration is not open yet</h2><p>Eezy is preparing its secure database. You can still explore the demo using fictional data.</p><Link className="button" href="/dashboard">Explore demo</Link></article>:!signed?<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,280px),1fr))",gap:16}}><article className="panel"><h2>Create an account</h2><form action={register}><label>Email<input name="email" type="email" required autoComplete="email"/></label><label>Password (10+ characters)<input name="password" type="password" minLength={10} required autoComplete="new-password"/></label><button className="button">Create account</button></form></article><article className="panel"><h2>Welcome back</h2><form action={login}><label>Email<input name="email" type="email" required autoComplete="username"/></label><label>Password<input name="password" type="password" required autoComplete="current-password"/></label><button className="button">Sign in</button></form></article></div>:<><article className="panel">{loadFailed?<p>Unable to load your business. Please try again.</p>:business&&subscription?<><h2>{business.name}</h2><p>Business handle: {business.slug}</p><div className="stat"><small>Subscription · {subscription.plan}</small><strong>{subscription.status}</strong><p>KES {subscription.monthly_kes} / month {subscription.current_period_end?(subscription.status==="trial"?" · Trial ends ":" · Period ends ")+subscription.current_period_end:""}</p></div><p className="notice">Manage your real business records in your private workspace. Publish your profile and enable bookable treatments to accept reservations.</p><Link className="button" href="/start/workspace">Open my workspace</Link> <Link className="button secondary" href="/start/billing">Subscription payments</Link></>:<><h2>What would you like to do?</h2><p>Book a beauty treatment or set up a business workspace.</p><p><Link className="button" href="/discover">Find a salon ↗</Link> <Link className="button secondary" href="/start/customer">My appointments</Link></p><h3>Set up your business</h3><p>Business owners only: give your workspace a name and add your services.</p><form action={setup}><label>Business name<input name="name" maxLength={120} defaultValue={business?.name} required/></label><label>Business handle<input name="slug" placeholder="your-nail-studio" maxLength={64} defaultValue={business?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required/></label><button className="button">Set up business</button></form></>}</article><p><Link href="/start/customer">My customer appointments</Link></p><p><Link className="button secondary" href="/start/team">Join your employer or manage your team ↗</Link></p><form action={logout}><button className="button secondary">Sign out</button></form></>}</main>;
}
