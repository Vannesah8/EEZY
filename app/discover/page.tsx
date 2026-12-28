import Link from "next/link";
import {directory,categories} from "../../lib/marketplace-api";
import {customerSession} from "../../lib/booking-api";
import {businessSetup,customerDiscovery} from "../../lib/auth-intent";
import {publicLocation} from "../../lib/location-links";
import LocationActions from "../location/location-actions";
import MobileNav from "../start/mobile-nav";
import s from "./discover.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Find beauty professionals | Eezy"};
const str=(v:unknown)=>typeof v==="string"?v.slice(0,80):"";
export default async function Discover({searchParams}:{searchParams:Promise<{q?:string;area?:string;category?:string;page?:string}>}){
 const p=await searchParams,q=str(p.q),area=str(p.area),category=str(p.category),page=Math.max(0,Math.min(1000,Math.floor(Number(p.page)||0)));
 let rows:Awaited<ReturnType<typeof directory>>=[],failed="";
 const session=await customerSession();
 try{rows=await directory(q,area,category,page)}catch(err){failed=err instanceof Error&&err.message==="search_too_broad"?"Search is too broad. Try a more specific service or business name.":"Discovery is temporarily unavailable. Please try again."}
 const route=session?customerDiscovery:"/discover";
 const link=(n:number,c=category)=>route+"?"+new URLSearchParams({q,area,category:c,page:String(n)}).toString();
 const authNext=encodeURIComponent(customerDiscovery+"?"+new URLSearchParams({q,area,category,page:String(page)}));
 return <main className={s.page} data-signed={!!session}>
 {session&&<MobileNav mode="customer" active="discover"/>}
 <header className={s.header}><Link className="logo" href={session?customerDiscovery:"/"}>eezy<span>.</span></Link>
 {session?<nav aria-label="Customer navigation"><Link aria-current="page" href={route}>Discover</Link><Link href="/start/customer">Bookings</Link><Link href="/start/customer#favourites">Saved</Link><Link href="/start?account=1">Account</Link></nav>:<nav aria-label="Account"><Link href={"/login?next="+authNext}>Log in</Link><Link className={s.primary} href={"/signup?next="+authNext}>Create account</Link></nav>}</header>
 <section className={s.hero}><div><p className={s.eyebrow}>LOCAL BEAUTY, YOUR WAY</p><h1>Find a beauty professional.</h1><p>Find treatments and studios near you.</p></div>
 <form className={s.search} action={route}><label>Service or business<input name="q" placeholder="e.g. gel pedicure" defaultValue={q}/></label><label>Location<input name="area" placeholder="e.g. Kilimani" defaultValue={area}/></label><label>Category<select name="category" defaultValue={category}><option value="">All categories</option>{categories.map(c=><option key={c} value={c}>{c[0].toUpperCase()+c.slice(1)}</option>)}</select></label><button className={s.primary}>Search</button></form>
 <nav aria-label="Service categories" className={s.categories}><Link aria-current={!category?"page":undefined} href={link(0,"")}>All</Link>{categories.map(c=><Link key={c} aria-current={category===c?"page":undefined} href={link(0,c)}>{c[0].toUpperCase()+c.slice(1)}</Link>)}</nav>
 </section>
 <section className={s.results}><div className={s.resultsHead}><h2>{area?"Explore "+area:"Beauty businesses"}</h2>{(q||area||category)&&<Link href={route}>Clear filters</Link>}</div>
 {failed?<div className={s.empty} role="alert"><h3>Search unavailable</h3><p>{failed}</p></div>:!rows.length?<div className={s.empty}><h3>No matching businesses yet.</h3><p>Try a different location or search term.</p><Link className={s.secondary} href={route}>Show all businesses</Link></div>:<div className={s.grid}>{rows.slice(0,24).map(r=>{const location=publicLocation(r);return <article key={r.business_id} className={s.card}>
 {r.cover_id&&<Link href={"/studio/"+r.slug} className={s.image}><img src={"/portfolio-image/"+r.cover_id} alt={r.display_name+" portfolio cover"} width={480} height={300} loading="lazy"/></Link>}
 <div className={s.cardBody}><div className={s.cardTop}><span className={s.initial}>{r.display_name.slice(0,1).toUpperCase()}</span><small>{r.mode==="mobile"?"Mobile service":"Studio"}</small></div><h3><Link href={"/studio/"+r.slug}>{r.display_name}</Link></h3>
 {!location&&<p>{r.area}, {r.city}</p>}
 <div className={s.tags}>{r.categories.map(c=><span key={c}>{c}</span>)}</div>
 {r.matchedServices.length>0&&<p className={s.matches}>Matching treatments: {r.matchedServices.join(", ")}</p>}
 {r.description&&<p className={s.description}>{r.description}</p>}
 <Link className={s.primary} href={"/studio/"+r.slug}>View profile</Link>
 {location&&<LocationActions location={location} label={"Get directions · "+r.area+", "+r.city}/>}
 </div></article>})}</div>}
 <nav className={s.pagination} aria-label="Search result pages">{page>0&&<Link className={s.secondary} href={link(page-1)}>Previous</Link>}{rows.length>24&&<Link className={s.secondary} href={link(page+1)}>Next</Link>}</nav></section>
 <footer className={s.footer}><span>EEZY by VENN TECH</span>{!session&&<Link href={"/signup?next="+encodeURIComponent(businessSetup)}>List your beauty business</Link>}</footer>
 </main>
}
