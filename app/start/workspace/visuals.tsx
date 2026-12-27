import Link from "next/link";
import type {ReactNode} from "react";
import {logout} from "../actions";
import s from "./workspace.module.css";

export type IconName="home"|"calendar"|"bookings"|"clients"|"services"|"money"|"online"|"profile"|"portfolio"|"team"|"reports"|"settings"|"payments"|"checklist"|"operations"|"plus"|"arrow"|"up"|"down"|"clock"|"sparkle"|"logout";
const paths:Record<IconName,ReactNode>={
 home:<><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 4h2m3 0h2"/></>,
 bookings:<><rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/></>,
 clients:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/></>,
 services:<><path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
 money:<><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m-7 4h4m-4 3h2"/></>,
 online:<><path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2"/></>,
 profile:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 7h6"/></>,
 portfolio:<><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 18 6-6 4 4 3-3 5 5"/></>,
 team:<><circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M4 14a4 4 0 0 0-2 4v3m18-7a4 4 0 0 1 2 4v3"/></>,
 reports:<><path d="M5 4v16h15M9 15V9m5 6V5m5 10v-4"/></>,
 settings:<><circle cx="12" cy="12" r="3"/><path d="m10 3 4 0 .7 2.5 2 .9 2.4-1.1 2 3.5-1.8 1.9.1 2.3 1.7 1.9-2 3.5-2.4-1.1-2 .9L14 21h-4l-.7-2.5-2-.9-2.4 1.1-2-3.5 1.8-1.9-.1-2.3-1.7-1.9 2-3.5 2.4 1.1 2-.9z"/></>,
 payments:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/></>,
 checklist:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8 11 2 2 5-5m-7 8h7"/></>,
 operations:<><path d="M4 6h16v14H4zM8 3v6m8-6v6M4 11h16M8 15h2m4 0h2"/></>,
 plus:<path d="M5 12h14m-7-7v14"/>,arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>,
 up:<><path d="M5 18 18 5m-8 0h8v8"/></>,down:<><path d="m5 6 13 13m-8 0h8v-8"/></>,
 clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
 sparkle:<><path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10z"/></>,
 logout:<><path d="M11 4H5v16h6m3-12 5 4-5 4m-5-4h10"/></>
};
export function Icon({name,size=21}:{name:IconName;size?:number}){return <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>}
const root="/start/workspace",workspace=(section:string)=>root+(section==="overview"?"":"?section="+section);
const groups:{label:string;links:{label:string;href:string;icon:IconName;id?:string}[]}[]=[
 {label:"Workspace",links:[{label:"Overview",href:workspace("overview"),icon:"home",id:"overview"},{label:"Calendar",href:"/start/schedule",icon:"calendar"},{label:"Bookings",href:workspace("appointments"),icon:"bookings",id:"appointments"},{label:"Clients",href:workspace("clients"),icon:"clients",id:"clients"},{label:"Services",href:workspace("services"),icon:"services",id:"services"},{label:"Money",href:workspace("finances"),icon:"money",id:"finances"}]},
 {label:"Grow your business",links:[{label:"Online booking",href:"/start/online-booking",icon:"online"},{label:"Public profile",href:"/start/storefront",icon:"profile"},{label:"Portfolio",href:"/start/portfolio",icon:"portfolio"},{label:"Team & activity",href:"/start/team",icon:"team"}]},
 {label:"Manage",links:[{label:"Payments & commissions",href:"/start/receipts",icon:"payments"},{label:"Business operations",href:"/start/operations",icon:"operations"},{label:"Download reports",href:"/start/export",icon:"reports"},{label:"Setup checklist",href:"/start/onboarding",icon:"checklist"},{label:"Working hours",href:workspace("settings"),icon:"clock",id:"settings"},{label:"Subscription payments",href:"/start/billing",icon:"money"},{label:"Account & subscription",href:"/start",icon:"settings",id:"account"}]}
];
export const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]??"").join("").toUpperCase()||"E";
export function Sidebar({name,section}:{name:string;section:string}){
 return <aside className={s.sidebar}><Link className={s.wordmark} href="/">eezy<span>.</span></Link><div className={s.identity}><span className={s.initials} aria-hidden="true">{initials(name)}</span><div><strong>{name}</strong><small>Beauty business</small></div></div>
 <nav aria-label="Business navigation">{groups.map(g=><div className={s.navGroup} key={g.label}><p>{g.label}</p>{g.links.map(l=><Link key={l.href} href={l.href} aria-current={l.id===section?"page":undefined}><Icon name={l.icon} size={18}/><span>{l.label}</span></Link>)}</div>)}</nav><form action={logout} className={s.signOut}><button type="submit"><Icon name="logout" size={19}/>Sign out</button></form></aside>
}
export function PanelHeading({title,description,action}:{title:string;description?:string;action?:ReactNode}){return <div className={s.panelHeading}><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action}</div>}
export function Status({text,kind}:{text:string;kind:string}){return <span className={s.badge} data-kind={kind}><i aria-hidden="true"/>{text}</span>}
export function Empty({title,text,icon,children}:{title:string;text:string;icon:IconName;children?:ReactNode}){return <div className={s.empty}><span className={s.emptyIcon}><Icon name={icon} size={27}/></span><h3>{title}</h3><p>{text}</p>{children}</div>}
