import Link from "next/link";
import {directory,categories} from "../../lib/marketplace-api";
import {customerSession} from "../../lib/booking-api";
import {businessSetup,customerDiscovery} from "../../lib/auth-intent";
import {publicLocation} from "../../lib/location-links";
import {discoveryLooks,type Look} from "../../lib/portfolio-api";
import LocationActions from "../location/location-actions";
import MobileNav from "../start/mobile-nav";
import EditorialHeader,{EditIcon} from "./editorial-header";
import FeedImage from "./feed-image";
import s from "./discover.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Find beauty professionals | Eezy"};
const str=(v:unknown)=>typeof v==="string"?v.slice(0,80):"";
const labels:Record<string,string>={all:"All",hair:"Hair",nails:"Nails",lashes:"Lashes",makeup:"Makeup",other:"More"};
const icons={heart:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 20 4.7 12.8a5 5 0 0 1 7.3-6.7 5 5 0 0 1 7.3 6.7Z"/></svg>};
export default async function Discover({searchParams}:{searchParams:Promise<{q?:string;area?:string;category?:string;page?:string}>}){
 const p=await searchParams,q=str(p.q),area=str(p.area),category=categories.find(c=>c===p.category)??"",page=Math.max(0,Math.min(1000,Math.floor(Number(p.page)||0)));
 let rows:Awaited<ReturnType<typeof directory>>=[],failed="",feedFailed=false,looks:Look[]=[];
 const session=await customerSession();
 try{rows=await directory(q,area,category,page)}catch(err){failed=err instanceof Error&&err.message==="search_too_broad"?"Search is too broad. Try a more specific service or business name.":"Discovery is temporarily unavailable. Please try again."}
 const visible=rows.slice(0,24);
 if(visible.length)try{looks=await discoveryLooks(visible,category)}catch{feedFailed=true}
 const route=session?customerDiscovery:"/discover",filtered=!!(q||area||category);
 const link=(n:number,c:string=category)=>route+"?"+new URLSearchParams({q,area,category:c,page:String(n)}).toString();
 const authNext=encodeURIComponent(customerDiscovery+"?"+new URLSearchParams({q,area,category,page:String(page)}));
 return <main className={s.page} data-signed={!!session}>
 {session&&<MobileNav mode="customer" active="discover" variant="editorial"/>}
 <EditorialHeader key={q+":"+area+":"+category} signed={!!session} route={route} q={q} area={area} category={category} authNext={authNext}/>
 <div className={s.main}>
 {!filtered&&<section aria-label="Editorial inspiration">
  <div className={s.sectionHead}><h2>The edit</h2><small>DISCOVER</small></div>
  <Link className={s.hero} href={link(0,"hair")} aria-label="Explore hair treatments">
   <img src="/editorial/braid.webp" alt="" width={467} height={1122} className={s.heroPhoto} fetchPriority="high"/>
   <span className={s.edition}>HAIR / EDITORIAL</span>
   <div className={s.heroCopy}><div><p>THE BRAID EDIT</p><h2>Wear it<br/>your way.</h2><span>Explore braid looks</span></div><span className={s.round}><EditIcon name="arrow"/></span></div>
  </Link>
  <p className={s.disclosure}>Editorial inspiration · illustrative image</p>
 </section>}
 <nav aria-label="Service categories" className={s.categories}>{["all",...categories].map(c=><Link key={c} aria-current={(c==="all"?!category:category===c)?"page":undefined} href={link(0,c==="all"?"":c)}>{labels[c]}</Link>)}</nav>
 {filtered&&<div className={s.filterLine}><span>{[q&&"“"+q+"”",area,category&&labels[category]].filter(Boolean).join(" · ")}</span><Link href={route}>Clear filters</Link></div>}
 {looks.length>0&&<section className={s.feed} aria-label="Published salon portfolios"><div className={s.sectionHead}><div><p className={s.eyebrow}>FROM REAL PORTFOLIOS</p><h2>Inspiration for your next visit</h2></div></div>
 <div className={s.lookTrack}>{looks.map((l,i)=><article className={s.look} key={l.id}><Link className={s.lookImage} href={"/studio/"+l.studio_slug+"?look="+l.id}><FeedImage key={l.id} id={l.id} alt={l.title+" by "+l.studio_name} priority={i<2}/><span>{labels[l.category]??"Beauty"}</span></Link><div className={s.lookText}><h3><Link href={"/studio/"+l.studio_slug+"?look="+l.id}>{l.title}</Link></h3><p>{l.studio_name}</p><Link className={s.lookBook} href={"/start/book/"+l.studio_slug+"?look="+l.id}>Check availability <span aria-hidden="true">→</span></Link></div></article>)}</div>
 </section>}
 {!filtered&&<section className={s.editSection} aria-label="Illustrative beauty ideas">
  <div className={s.sectionHead}><h2>Explore looks.</h2><small>THE INSPIRATION EDIT</small></div>
  <div className={s.editGrid}>
   <Link className={s.tile} href={link(0,"nails")}><span><img src="/editorial/nails.webp" alt="" width={466} height={1122}/></span><h3>Fresh sets.</h3><p>NAILS / EDITORIAL</p></Link>
   <Link className={s.tile} href={link(0,"makeup")}><span><img src="/editorial/makeup.webp" alt="" width={467} height={1122}/></span><h3>Soft glam.</h3><p>MAKEUP / EDITORIAL</p></Link>
  </div>
  <p className={s.disclosure}>Editorial inspiration · illustrative images</p>
 </section>}
 <section className={s.results}><div className={s.sectionHead}><div><p className={s.eyebrow}>{area?"IN YOUR AREA":"FIND YOUR PEOPLE"}</p><h2>{area?"Explore "+area:"Beauty businesses"}</h2></div></div>
 {feedFailed&&<p className={s.feedNote}>Portfolio photos couldn’t load. You can still browse business profiles.</p>}
 {failed?<div className={s.empty} role="alert"><h3>Search unavailable</h3><p>{failed}</p><Link className={s.secondary} href={route}>Try again</Link></div>:!visible.length?<div className={s.empty} data-empty={filtered?"filtered":"all"}><div><p className={s.eyebrow}>{filtered?"KEEP EXPLORING":"YOUR NEXT LOOK AWAITS"}</p><h3>No matching businesses yet.</h3><p>{filtered?"Try another location or treatment.":"Published salons and real portfolio photos will appear here as beauty professionals join EEZY."}</p>{filtered?<Link className={s.secondary} href={route}>Show all businesses</Link>:<Link className={s.secondary} href={"/signup?next="+encodeURIComponent(businessSetup)}>List your beauty business</Link>}</div></div>:<div className={s.grid}>{visible.map(r=>{const location=publicLocation(r),cover=r.cover_id??looks.find(l=>l.business_id===r.business_id)?.id;return <article key={r.business_id} className={s.card}>
 {cover&&<Link href={"/studio/"+r.slug} className={s.cover}><FeedImage key={cover} id={cover} alt={r.display_name+" portfolio cover"}/></Link>}
 <div className={s.cardBody}><div className={s.cardTop}><span className={s.initial}>{r.display_name.slice(0,1).toUpperCase()}</span><span>{r.mode==="mobile"?"Mobile service":"Studio"}</span>{session&&<Link aria-label={"Save "+r.display_name} className={s.save} href={"/start/customer?favorite="+encodeURIComponent(r.slug)}>{icons.heart}</Link>}</div><h3><Link href={"/studio/"+r.slug}>{r.display_name}</Link></h3>
 <p>{r.area}, {r.city}</p><div className={s.tags}>{r.categories.map(c=><span key={c}>{c}</span>)}</div>
 {r.matchedServices.length>0&&<p className={s.matches}>Matching treatments: {r.matchedServices.join(", ")}</p>}
 {r.description&&<p className={s.description}>{r.description}</p>}
 <div className={s.cardActions}><Link className={s.secondary} href={"/studio/"+r.slug}>View profile</Link><Link className={s.primary} href={"/start/book/"+r.slug}>Check availability</Link></div>
 {location&&<LocationActions location={location} label={"Get directions · "+r.area+", "+r.city}/>}
 </div></article>})}</div>}
 <nav className={s.pagination} aria-label="Search result pages">{page>0&&<Link className={s.secondary} href={link(page-1)}>Previous</Link>}{rows.length>24&&<Link className={s.secondary} href={link(page+1)}>Next</Link>}</nav></section>
 {!session&&<footer className={s.guestFooter}><Link href={"/signup?next="+authNext}>Create account</Link><Link href={"/login?next="+authNext}>Log in</Link></footer>}
 </div>
 </main>
}
