"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import s from "./discover.module.css";
export function EditIcon({name}:{name:"pin"|"person"|"search"|"filter"|"arrow"}){
 const paths={pin:<><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,person:<><circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,filter:<><path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="#fff8f2"/><circle cx="16" cy="12" r="2" fill="#fff8f2"/><circle cx="11" cy="18" r="2" fill="#fff8f2"/></>,arrow:<path d="M5 12h14m-5-5 5 5-5 5"/>};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export default function EditorialHeader({signed,route,q,area,category,authNext}:{signed:boolean;route:string;q:string;area:string;category:string;authNext:string}){
 const [open,setOpen]=useState(false),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(open)input.current?.focus()},[open]);
 const toggle=()=>setOpen(v=>!v);
 return <section className={s.dark}>
 <div className={s.darkInner}>
 <header className={s.header}><Link className={s.logo} href={signed?route:"/"} aria-label="EEZY">EEZY<b>.</b></Link>
 <div className={s.topRight}>
 {signed?<nav className={s.desktopNav} aria-label="Customer navigation"><Link aria-current="page" href={route}>Discover</Link><Link href="/start/customer">Bookings</Link><Link href="/start/customer#favourites">Saved</Link><Link href="/start?account=1">Account</Link></nav>:<nav className={s.desktopNav} aria-label="Account navigation"><Link href={"/login?next="+authNext}>Log in</Link><Link href={"/signup?next="+authNext}>Create account</Link></nav>}
 <button className={s.location} type="button" onClick={toggle} aria-expanded={open} aria-controls="discovery-location"><EditIcon name="pin"/><span><small>EXPLORE IN</small><strong>{area||"Kenya"}</strong></span></button>
 <Link className={s.avatar} href={signed?"/start?account=1":"/login?next="+authNext} aria-label={signed?"Account":"Log in"}><EditIcon name="person"/></Link>
 </div></header>
 <div className={s.headline}><p className={s.eyebrow}>Beauty, your way.</p><h1>Find your <em>next look.</em></h1></div>
 <form className={s.search} action={route}>
 <div className={s.searchBar}><button type="submit" className={s.searchSubmit} aria-label="Search"><EditIcon name="search"/></button><label className={s.query}><span className={s.visuallyHidden}>Service or business</span><input name="q" placeholder="Search hair, nails, salons..." defaultValue={q}/></label><button className={s.filterButton} type="button" onClick={toggle} aria-label="Filter by location" aria-expanded={open} aria-controls="discovery-location"><EditIcon name="filter"/></button></div>
 <div className={s.locationPanel} id="discovery-location" hidden={!open}><label>Location<input ref={input} name="area" placeholder="Any location" defaultValue={area}/></label><button type="submit">Apply</button></div>
 <input type="hidden" name="category" value={category}/>
 </form>
 </div>
 </section>
}
