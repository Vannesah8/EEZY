import Link from "next/link";
import {directory,categories} from "../../lib/marketplace-api";
import s from "../beauty.module.css";
import {publicLocation} from "../../lib/location-links";
import LocationActions from "../location/location-actions";
export const dynamic="force-dynamic";
export const metadata={title:"Find beauty professionals | Eezy"};
const str=(v:unknown)=>typeof v==="string"?v.slice(0,80):"";
export default async function Discover({searchParams}:{searchParams:Promise<{q?:string;area?:string;category?:string;page?:string}>}){
 const p=await searchParams,q=str(p.q),area=str(p.area),category=str(p.category),page=Math.max(0,Math.min(1000,Math.floor(Number(p.page)||0)));
 let rows:Awaited<ReturnType<typeof directory>>=[],failed=false;
 try{rows=await directory(q,area,category,page)}catch{failed=true}
 const link=(n:number)=>"/discover?"+new URLSearchParams({q,area,category,page:String(n)}).toString();
 return <main className={s.site}><header className={s.top}><Link className={s.brand} href="/">eezy<span>.</span></Link><div className={s.navActions}><Link href="/start">Log in</Link><Link className={s.secondary} href="/signup">List your business ↗</Link></div></header>
 <section className={s.discoveryIntro}><h1>Find a beauty <em>professional.</em></h1><p>Search by service or location.</p>
 <form className={s.discoverySearch} action="/discover"><label>Business or specialty<input name="q" placeholder="e.g. braids, nail studio" defaultValue={q}/></label><label>Location<input name="area" placeholder="e.g. Nairobi, Kilimani" defaultValue={area}/></label><label>Service<select name="category" defaultValue={category}><option value="">All services</option>{categories.map(c=><option key={c} value={c}>{c[0].toUpperCase()+c.slice(1)}</option>)}</select></label><button className={s.primary}>Search ↗</button></form></section>
 <section className={s.discoveryResults}><div className={s.discoveryHead}><h2>{area?"Explore "+area:"Beauty businesses"}</h2><Link href="/discover">Clear filters</Link></div>{failed?<p role="alert">Discovery is temporarily unavailable. Please try again.</p>:!rows.length?<div className={s.discoveryEmpty}><h3>No matching businesses yet.</h3><p>Try a different area or service.</p><Link className={s.primary} href="/signup">List your business ↗</Link></div>:<div className={s.discoveryGrid}>{rows.slice(0,24).map(r=>{const location=publicLocation(r);return <article className={s.discoveryCard} key={r.business_id}>{r.cover_id&&<Link href={"/studio/"+r.slug}><img src={"/portfolio-image/"+r.cover_id} alt={r.display_name+" portfolio cover"} width={480} height={300} loading="lazy" style={{width:"100%",height:200,objectFit:"cover",borderRadius:8}}/></Link>}<div className={s.discoveryCardTop}><span className={s.discoveryInitial}>{r.display_name.slice(0,1).toUpperCase()}</span><small>{r.mode==="mobile"?"Mobile service":"Studio"}</small></div><h3><Link href={"/studio/"+r.slug}>{r.display_name}</Link></h3>{!location&&<p>{r.area}, {r.city}</p>}<div className={s.discoveryTags}>{r.categories.map(c=><span key={c} data-category={c}>{c}</span>)}</div><p className={s.discoveryDescription}>{r.description||"View services and portfolio."}</p><div className={s.discoveryActions}><Link className={s.primary} href={"/studio/"+r.slug}>View profile ↗</Link>{location&&<LocationActions location={location} label={"Get directions · "+r.area+", "+r.city}/>}</div></article>})}</div>}
 <div className={s.discoveryActions}>{page>0&&<Link className={s.secondary} href={link(page-1)}>Previous</Link>}{rows.length>24&&<Link className={s.secondary} href={link(page+1)}>Next</Link>}</div></section><footer className={s.footer}><Link href="/" className={s.brand}>eezy<span>.</span></Link><p>A VENN TECH product · Kenya</p></footer></main>
}

