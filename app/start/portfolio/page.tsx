import Link from "next/link";
import {workspaceSession} from "../../../lib/workspace-api";
import {ownerLooks} from "../../../lib/portfolio-api";
import {changeLook} from "./actions";
import UploadForm from "./upload-form";
import s from "../../owner/owner.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Portfolio | Eezy",robots:{index:false,follow:false}};
export default async function Portfolio({searchParams}:{searchParams:Promise<{message?:string}>}){
 let session:Awaited<ReturnType<typeof workspaceSession>>;try{session=await workspaceSession()}catch{return <main className="content"><h1>Sign in to manage your portfolio</h1><Link href="/login">Log in</Link></main>}
 const q=await searchParams,looks=await ownerLooks(session.token,session.business.id);
 return <main className={s.shell}><aside className={s.sidebar}><Link className="logo" href="/">eezy<span>.</span></Link><nav><Link href="/start/workspace">Business dashboard</Link><Link href="/start/portfolio" className="nav active">Portfolio</Link><Link href="/start/team">Team</Link></nav></aside><section className={s.body}><header className={s.header}><div><p className="eyebrow">YOUR BUSINESS / PORTFOLIO</p><h1>Show your best work.</h1><p>Give customers inspiration for their next appointment.</p></div><Link className="button secondary" href={"/studio/"+session.business.slug} target="_blank">View public gallery ↗</Link></header>
 {q.message&&<p className="notice" role="status">{q.message==="uploaded"?"Photo saved as a private draft. Publish it when ready.":q.message==="saved"?"Portfolio updated.":"Unable to save. Check your subscription, file size and connection."}</p>}
 <section className={s.panel}><h2>Add a new look</h2><p>{looks.length} / 30 photos · Drafts are private until published.</p>{session.canOperate&&looks.length<30?<UploadForm/>:<p>Uploads require an active workspace and an available photo slot.</p>}</section>
 <section className={s.panel}><h2>My work</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:16}}>{looks.map(l=><article key={l.id} style={{border:"1px solid #e0e8df",borderRadius:10,overflow:"hidden"}}><img src={"/start/portfolio/image/"+l.id} alt={l.title} width={320} height={320} style={{width:"100%",height:250,objectFit:"cover",display:"block"}}/><div style={{padding:16}}><small>{l.category.toUpperCase()} · {l.published?"Published":"Private draft"}</small><h3>{l.title}</h3><p>{l.caption}</p><form action={changeLook}><input type="hidden" name="id" value={l.id}/>{(l.published||session.canOperate)&&<button className="button secondary" name="action" value={l.published?"hide":"publish"}>{l.published?"Hide from gallery":"Publish look"}</button>}<button className="button secondary" name="action" value="delete">Delete photo</button></form></div></article>)}</div>{!looks.length&&<p>No work uploaded yet.</p>}</section></section></main>
}
