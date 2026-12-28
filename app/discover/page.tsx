import Link from "next/link";
import {directory,categories} from "../../lib/marketplace-api";
import {customerSession} from "../../lib/booking-api";
import {businessSetup,customerDiscovery} from "../../lib/auth-intent";
import {publicLocation} from "../../lib/location-links";
import {discoveryLooks,type Look} from "../../lib/portfolio-api";
import LocationActions from "../location/location-actions";
import MobileNav from "../start/mobile-nav";
import CategoryArt from "./category-art";
import FeedImage from "./feed-image";
import s from "./discover.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Find beauty professionals | Eezy"};
const str=(v:unknown)=>typeof v==="string"?v.slice(0,80):"";
const labels:Record<string,string>={all:"All",hair:"Hair",nails:"Nails",lashes:"Lashes",makeup:"Makeup",other:"More"};
const icons={search:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>,pin:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>,heart:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 20 4.7 12.8a5 5 0 0 1 7.3-6.7 5 5 0 0 1 7.3 6.7Z"/></svg>,calendar:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18m-13 4h2m4 0h2m-8 4h2"/></svg>};
export default async function Discover({searchParams}:{searchParams:Promise<{q?:string;area?:string;category?:string;page?:string}>}){
 const p=await searchParams,q=str(p.q),area=str(p.area),category=categories.find(c=>c===p.category)??"",page=Math.max(0,Math.min(1000,Math.floor(Number(p.page)||0)));
 let rows:Awaited<ReturnType<typeof directory>>=[],failed="",feedFailed=false,looks:Look[]=[];
 const session=await customerSession();
 try{rows=await directory(q,area,category,page)}catch(err){failed=err instanceof Error&&err.message==="search_too_broad"?"Search is too broad. Try a more specific service or business name.":"Discovery is temporarily unavailable. Please try again."}
 const visible=rows.slice(0,24);
 if(visible.length)try{looks=await discoveryLooks(visible,category)}catch{feedFailed=true}
 const route=session?customerDiscovery:"/discover",filtered=!!(q||area||category);
 const link=(n:number,c=category)=>route+"?"+new URLSearchParams({q,area,category:c,page:String(n)}).toString();
 const authNext=encodeURIComponent(customerDiscovery+"?"+new URLSearchParams({q,area,category,page:String(page)}));
 return <main className={s.page} data-signed={!!session}>
 {session&&<MobileNav mode="customer" active="discover"/>}
 <header className={s.header}><Link className="logo" href={session?customerDiscovery:"/"}>eezy<span>.</span></Link>
 {session?<nav aria-label="Customer navigation"><Link aria-current="page" href={route}>Discover</Link><Link href="/start/customer">Bookings</Link><Link href="/start/customer#favourites">Saved</Link><Link href="/start?account=1">Account</Link></nav>:<nav aria-label="Account"><Link href={"/login?next="+authNext}>Log in</Link><Link className={s.primary} href={"/signup?next="+authNext}>Create account</Link></nav>}</header>
 <section className={s.intro}><div><p className={s.eyebrow}>THE BEAUTY EDIT</p><h1>Find a beauty professional.</h1><p>Discover your next look.</p></div>
 {session&&<nav className={s.shortcuts} aria-label="Your beauty shortcuts"><Link aria-label="Saved salons" href="/start/customer#favourites">{icons.heart}<span>Saved</span></Link><Link aria-label="My bookings" href="/start/customer">{icons.calendar}<span>Bookings</span></Link></nav>}
 </section>
 <form className={s.search} action={route}>
 <label className={s.searchField}>{icons.search}<span className={s.visuallyHidden}>Service or business</span><input name="q" placeholder="Search a treatment or salon" defaultValue={q}/></label>
 <label className={s.locationField}>{icons.pin}<span className={s.visuallyHidden}>Location</span><input name="area" placeholder="Any location" defaultValue={area}/></label><input type="hidden" name="category" value={category}/><button className={s.searchButton}>Search</button>
 </form>
 <nav aria-label="Service categories" className={s.categories}>{["all",...categories].map(c=><Link key={c} data-category={c} aria-current={(c==="all"?!category:category===c)?"page":undefined} href={link(0,c==="all"?"":c)}><span className={s.categoryArt}><CategoryArt category={c}/></span><span>{labels[c]}</span></Link>)}</nav>
 {filtered&&<div className={s.filterLine}><span>{[q&&"“"+q+"”",area,category&&labels[category]].filter(Boolean).join(" · ")}</span><Link href={route}>Clear filters</Link></div>}
 {looks.length>0&&<section className={s.feed} aria-label="Published salon portfolios"><div className={s.sectionHead}><div><p className={s.eyebrow}>FROM REAL PORTFOLIOS</p><h2>Inspiration for your next visit</h2></div><span>Swipe to explore</span></div>
 <div className={s.lookTrack}>{looks.map((l,i)=><article className={s.look} key={l.id}><Link className={s.lookImage} href={"/studio/"+l.studio_slug+"?look="+l.id}><FeedImage key={l.id} id={l.id} alt={l.title+" by "+l.studio_name} priority={i<2}/><span>{labels[l.category]??"Beauty"}</span></Link><div className={s.lookText}><h3><Link href={"/studio/"+l.studio_slug+"?look="+l.id}>{l.title}</Link></h3><p>{l.studio_name}</p><Link className={s.lookBook} href={"/start/book/"+l.studio_slug+"?look="+l.id}>Check availability <span aria-hidden="true">→</span></Link></div></article>)}</div>
 </section>}
 <section className={s.results}><div className={s.sectionHead}><div><p className={s.eyebrow}>{area?"IN YOUR AREA":"FIND YOUR PEOPLE"}</p><h2>{area?"Explore "+area:"Beauty businesses"}</h2></div></div>
 {feedFailed&&<p className={s.feedNote}>Portfolio photos couldn’t load. You can still browse business profiles.</p>}
 {failed?<div className={s.empty} role="alert"><h3>Search unavailable</h3><p>{failed}</p><Link className={s.secondary} href={route}>Try again</Link></div>:!visible.length?<div className={s.empty} data-empty={filtered?"filtered":"all"}><div className={s.emptyArt}><CategoryArt category={category||"all"}/></div><div><p className={s.eyebrow}>{filtered?"KEEP EXPLORING":"YOUR NEXT LOOK AWAITS"}</p><h3>No matching businesses yet.</h3><p>{filtered?"Try another location or treatment.":"Published salons and real portfolio photos will appear here as beauty professionals join EEZY."}</p>{filtered?<Link className={s.secondary} href={route}>Show all businesses</Link>:<Link className={s.secondary} href={"/signup?next="+encodeURIComponent(businessSetup)}>List your beauty business</Link>}</div></div>:<div className={s.grid}>{visible.map(r=>{const location=publicLocation(r),cover=r.cover_id??looks.find(l=>l.business_id===r.business_id)?.id;return <article key={r.business_id} className={s.card}>
 {cover&&<Link href={"/studio/"+r.slug} className={s.cover}><FeedImage key={cover} id={cover} alt={r.display_name+" portfolio cover"}/></Link>}
 <div className={s.cardBody}><div className={s.cardTop}><span className={s.initial}>{r.display_name.slice(0,1).toUpperCase()}</span><span>{r.mode==="mobile"?"Mobile service":"Studio"}</span>{session&&<Link aria-label={"Save "+r.display_name} className={s.save} href={"/start/customer?favorite="+encodeURIComponent(r.slug)}>{icons.heart}</Link>}</div><h3><Link href={"/studio/"+r.slug}>{r.display_name}</Link></h3>
 <p>{r.area}, {r.city}</p><div className={s.tags}>{r.categories.map(c=><span key={c}>{c}</span>)}</div>
 {r.matchedServices.length>0&&<p className={s.matches}>Matching treatments: {r.matchedServices.join(", ")}</p>}
 {r.description&&<p className={s.description}>{r.description}</p>}
 <div className={s.cardActions}><Link className={s.secondary} href={"/studio/"+r.slug}>View profile</Link><Link className={s.primary} href={"/start/book/"+r.slug}>Check availability</Link></div>
 {location&&<LocationActions location={location} label={"Get directions · "+r.area+", "+r.city}/>}
 </div></article>})}</div>}
 <nav className={s.pagination} aria-label="Search result pages">{page>0&&<Link className={s.secondary} href={link(page-1)}>Previous</Link>}{rows.length>24&&<Link className={s.secondary} href={link(page+1)}>Next</Link>}</nav></section>
 </main>
}
