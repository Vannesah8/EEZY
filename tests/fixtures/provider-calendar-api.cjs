const real=global.fetch;
let tomorrow=new Date(Date.parse(new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())+"T00:00:00Z")+86400000).toISOString().slice(0,10);
if(new Date(tomorrow+"T00:00:00Z").getUTCDay()===0)tomorrow=new Date(Date.parse(tomorrow+"T00:00:00Z")+86400000).toISOString().slice(0,10);
const owner="11111111-1111-4111-8111-111111111111",staff="22222222-2222-4222-8222-222222222222",biz="33333333-3333-4333-8333-333333333333",client="44444444-4444-4444-8444-444444444444",service="55555555-5555-4555-8555-555555555555",a1="66666666-6666-4666-8666-666666666666",a2="77777777-7777-4777-8777-777777777777";
const db={
 eezy_businesses:[{id:biz,name:"QA Beauty Studio",slug:"qa-beauty"}],
 eezy_subscriptions:[{plan:"standard",status:"trial",monthly_kes:500,current_period_end:new Date(Date.parse(tomorrow+"T00:00:00Z")+10*86400000).toISOString().slice(0,10)}],
 eezy_team_members:[{user_id:staff,display_name:"QA Technician",status:"active"}],
 eezy_working_hours:[],
 eezy_tech_hours:[],
 eezy_blocked_dates:[],
 eezy_tech_days_off:[],
 eezy_appointments:[{id:a1,assigned_to:owner,starts_at:tomorrow+"T10:00:00+03:00",ends_at:tomorrow+"T11:00:00+03:00",status:"confirmed"},{id:a2,assigned_to:owner,starts_at:tomorrow+"T13:00:00+03:00",ends_at:tomorrow+"T14:30:00+03:00",status:"requested"}],
 eezy_booking_details:[{appointment_id:a1,client_id:client,service_name:"Hair braiding"},{appointment_id:a2,client_id:client,service_name:"Pedicure"}],
 eezy_clients:[{id:client,name:"QA Client",phone:"",notes:""}],
 eezy_services:[{id:service,name:"Pedicure",minutes:30,price_kes:500,required_deposit_kes:0,active:true}]
};
global.fetch=async function(input,init){
 const url=new URL(typeof input==="string"?input:input.url||input.href);
 if(url.hostname!=="hbzmrnwiokuzcddcspsi.supabase.co"){if(["127.0.0.1","localhost"].includes(url.hostname))return real(input,init);throw Error("Unexpected external request in fixture");}
 const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json"}});
 const token=new Headers(init?.headers).get("authorization");
 if(token!=="Bearer qa-provider-test")return json({},401);
 if(url.pathname==="/auth/v1/user")return json({id:owner,email_confirmed_at:"2026-12-01T00:00:00Z"});
 const table=url.pathname.split("/").pop();
 if(table==="eezy_create_team_appointment"){const b=JSON.parse(init.body);if(b.b!==biz||b.c!==client||b.s!==service||b.worker!==owner||b.starts!==tomorrow+"T09:00:00+03:00")return json({code:"invalid_fixture"},400);return json(a1)}
 if(init?.method&&init.method!=="GET")return json({},403);
 if(!db[table])return json({},404);
 let rows=db[table];
 if(table==="eezy_appointments"&&url.searchParams.get("assigned_to")==="eq."+staff)rows=[];
 for(const [key,val] of url.searchParams){
  if(val.startsWith("gt.")&&key!=="ends_at")rows=rows.filter(r=>String(r[key])>val.slice(3));
  if(val.startsWith("in.("))rows=rows.filter(r=>val.slice(4,-1).split(",").includes(String(r[key])));
 }
 if(table==="eezy_appointments"&&(process.env.EEZY_QA_FAIL==="1"||url.searchParams.get("assigned_to")==="eq."+staff))return json({code:"fixture_error"},503);
 // cap at one row, ensuring the route proves actual pagination.
 return json(rows.slice(0,table==="eezy_appointments"?1:100));
};
