import Link from "next/link";
import {redirect} from "next/navigation";
import {cookies} from "next/headers";
import {api,configured} from "../../lib/owner-api";
import {register,login,setup,logout} from "./actions";
import FormSubmit from "../form-submit";
import {businessSetup,customerDiscovery,startLanding} from "../../lib/auth-intent";
import {localDemoEnabled} from "../../lib/launch-mode";
import MobileNav from "./mobile-nav";
import {Sidebar,Icon,PanelHeading,Status,type IconName} from "./workspace/visuals";
import dash from "./workspace/workspace.module.css";
export const dynamic="force-dynamic";
const messages:Record<string,string>={registered:"Check your email to confirm your account, then return here to sign in.",register_failed:"Unable to register. Check your details or try signing in.",login_failed:"Unable to sign in. Check your email confirmation and credentials.",setup_done:"Your business and 14-day pilot trial have been saved.",setup_failed:"Unable to save business. The booking name may be taken."};
type Business={id:string;name:string;slug:string};
type Subscription={plan:string;status:string;monthly_kes:number;current_period_end:string|null};
export default async function Start({searchParams}:{searchParams:Promise<{message?:string;onboarding?:string;account?:string}>}){
 const q=await searchParams,message=typeof q.message==="string"?messages[q.message]:"";
 let signed=false,business:Business|undefined,subscription:Subscription|undefined,loadFailed=false,staff=false,intent:unknown;
 const token=(await cookies()).get("eezy_technician_session")?.value;
 if(configured()&&token){try{
  const user=await api<{id:string;email_confirmed_at?:string;user_metadata?:{eezy_onboarding?:unknown}}>("/auth/v1/user",token);
  if(!user.email_confirmed_at)throw Error();
  signed=true;intent=user.user_metadata?.eezy_onboarding;
  const businesses=await api<Business[]>("/rest/v1/eezy_businesses?select=id,name,slug&technician_id=eq."+encodeURIComponent(user.id),token);
  business=businesses[0];
  if(!business){const team=await api<{status:string}[]>("/rest/v1/eezy_team_members?select=status&user_id=eq."+encodeURIComponent(user.id)+"&status=in.(active,invited)&limit=1",token);staff=team.length>0;}
  if(business){const rows=await api<Subscription[]>("/rest/v1/eezy_subscriptions?select=plan,status,monthly_kes,current_period_end&business_id=eq."+encodeURIComponent(business.id),token);subscription=rows[0]}
 }catch{loadFailed=signed}}
 const businessOnboarding=q.onboarding==="business"||q.message==="setup_failed"||(!business&&!staff&&intent==="business"&&q.account!=="1");
 if(configured()&&!signed)redirect(businessOnboarding?"/login?next="+encodeURIComponent(businessSetup):"/login");
 const landing=startLanding({signed,loadFailed,business:!!business,staff,businessOnboarding,account:q.account==="1",intent});
 if(landing)redirect(landing);
 if(signed&&business&&subscription&&!loadFailed){
  const now=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const active=["trial","active"].includes(subscription.status)&&!!subscription.current_period_end&&subscription.current_period_end>=now;
  const links:{name:string;desc:string;href:string;icon:IconName}[]=[
   {name:"Calendar",desc:"Plan bookings and available time",href:"/start/schedule",icon:"calendar"},
   {name:"Setup checklist",desc:"Complete your business profile",href:"/start/onboarding",icon:"checklist"},
   {name:"Team & activity",desc:"Manage staff and invitations",href:"/start/team",icon:"team"},
   {name:"My customer appointments",desc:"View bookings you made as a client",href:"/start/customer",icon:"bookings"},
   {name:"Privacy & account data",desc:"Manage your data requests",href:"/start/privacy",icon:"settings"},
   {name:"Install EEZY",desc:"Use the app on your phone",href:"/install",icon:"profile"}
  ];
  return <main className={dash.shell}><MobileNav active="account"/><Sidebar name={business.name} section="account"/><section className={dash.body}>
   <header className={dash.hero}><div><p className={dash.heroLabel}>{business.name}</p><h1>Account</h1></div><div className={dash.heroActions}><span className={dash.subscription}>{active?subscription.status==="trial"?"Trial":"Active":"Read-only"}</span><Link href="/start/workspace"><Icon name="home" size={19}/>Open dashboard</Link></div></header>
   {message&&<p className={dash.notice} role="status">{message}</p>}
   <div className={dash.overviewGrid}><section className={dash.panel}><PanelHeading title="Your subscription" description="Manage your business plan and payments."/><div className={dash.record}><div className={dash.recordHead}><div><h3>{subscription.plan==="graduate"?"Graduate":"Standard"} plan</h3><p>KES {subscription.monthly_kes} / month</p><p>{subscription.current_period_end?(subscription.status==="trial"?"Trial ends ":"Period ends ")+subscription.current_period_end:"No period end recorded"}</p><p>Business handle: {business.slug}</p></div><Status kind={active?"active":"inactive"} text={subscription.status.replaceAll("_"," ")}/></div></div><p className={dash.muted}>Manage real bookings in your private workspace. Publish your profile and enable bookable treatments when you are ready.</p><Link className={dash.quiet} href="/start/billing">Subscription payments</Link></section>
   <section className={dash.panel}><PanelHeading title="Manage your account"/><nav className={dash.shortcuts} aria-label="Account shortcuts">{links.map(l=><Link key={l.href} href={l.href} className={dash.shortcut}><span className={dash.shortcutLabel}>{l.name}</span><Icon name="arrow" size={16}/></Link>)}</nav><form action={logout}><FormSubmit className={dash.quiet} label="Sign out" pendingLabel="Signing out…"/></form></section></div>
  </section></main>
 }

 return <main className="content" style={{margin:"auto",maxWidth:760,minHeight:"100vh",background:"#fff",paddingTop:45}}><Link className="logo" href="/">eezy<span>.</span></Link><p className="eyebrow">{business||businessOnboarding?"YOUR BEAUTY BUSINESS":"YOUR ACCOUNT"}</p><h1>{business||businessOnboarding?"Business account":"Welcome to EEZY."}</h1>{message&&<p className="notice" role="status">{message}</p>}
 {!configured()?<article className="panel"><h2>Registration is not available</h2><p>EEZY is temporarily unable to open account registration. Please try again later.</p>{localDemoEnabled()&&<Link className="button" href="/dashboard">Explore the local demo</Link>}</article>:!signed?<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,280px),1fr))",gap:16}}><article className="panel"><h2>Create an account</h2><form action={register}><label>Email<input name="email" type="email" required autoComplete="email"/></label><label>Password (10+ characters)<input name="password" type="password" minLength={10} required autoComplete="new-password"/></label><button className="button">Create account</button></form></article><article className="panel"><h2>Welcome back</h2><form action={login}><label>Email<input name="email" type="email" required autoComplete="username"/></label><label>Password<input name="password" type="password" required autoComplete="current-password"/></label><button className="button">Sign in</button></form></article></div>:<><article className="panel">{loadFailed?<p>Unable to load your business. Please try again.</p>:business&&subscription?<><h2>{business.name}</h2><p>Business handle: {business.slug}</p><div className="stat"><small>Subscription · {subscription.plan}</small><strong>{subscription.status}</strong><p>KES {subscription.monthly_kes} / month {subscription.current_period_end?(subscription.status==="trial"?" · Trial ends ":" · Period ends ")+subscription.current_period_end:""}</p></div><p className="notice">Manage your real business records in your private workspace. Publish your profile and enable bookable treatments to accept reservations.</p><Link className="button" href="/start/workspace">Open my workspace</Link> <Link className="button secondary" href="/start/billing">Subscription payments</Link></>:<>{!businessOnboarding?<><h2>What would you like to do?</h2><p><Link className="button" href="/start/customer">My appointments</Link> <Link className="button secondary" href={customerDiscovery}>Find a salon</Link></p><h3>Run a beauty business?</h3><p><Link className="button" href={businessSetup}>Set up your business</Link></p></>:<><h2>Set up your business</h2><p>Give your workspace a name to start your 14-day trial.</p><form action={setup}><label>Business name<input name="name" maxLength={120} defaultValue={business?.name} required/></label><label>Business handle<input name="slug" placeholder="your-nail-studio" maxLength={64} defaultValue={business?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required/></label><FormSubmit className="button" label="Set up business" pendingLabel="Creating your business…"/></form><p><Link href="/start">Back to my account</Link></p></>}</>}</article><p><Link href="/start/customer">My customer appointments</Link></p><p><Link href="/install">Install EEZY on my phone</Link></p>{business&&<p><Link className="button secondary" href="/start/onboarding">Business setup checklist</Link></p>}<p><Link href="/start/privacy">Privacy and account data</Link></p><p><Link className="button secondary" href="/start/team">Join your employer or manage your team</Link></p><form action={logout}><button className="button secondary">Sign out</button></form></>}</main>;
}
