import Link from "next/link";
import {workspaceSession,nairobiDate} from "../../../lib/workspace-api";
import {redirect} from "next/navigation";
export const dynamic="force-dynamic";
export const metadata={title:"Business reports | Eezy",robots:{index:false,follow:false}};
export default async function Reports(){const session=await workspaceSession().catch(()=>null);if(!session)redirect("/start");
 const today=nairobiDate(),from=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(Date.now()-29*86400000));
 return <main className="content eezy-launch-panel"><Link className="logo" href="/start/workspace">eezy<span>.</span></Link><p className="eyebrow">YOUR BUSINESS / REPORTS</p><h1>Download your records.</h1><p>{session.business.name} · KES · Nairobi time</p><section className="panel"><h2>Business CSV export</h2><p>Download appointments or manual cash entries, including expired-subscription read-only access. Appointment exports exclude client phone numbers and private notes. Choose up to one year and 5,000 rows per download.</p><form method="get" action="/start/export/download"><label>Report<select name="kind"><option value="appointments">Appointments</option><option value="cash">Cash ledger</option></select></label><div className="eezy-date-grid"><label>From<input type="date" name="from" defaultValue={from} required/></label><label>Through<input type="date" name="to" defaultValue={today} required/></label></div><button className="button">Download CSV</button></form></section><Link className="button secondary" href="/start/workspace">Back to workspace</Link></main>
}
