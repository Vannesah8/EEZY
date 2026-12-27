// Explicit local-only business workspace fixture; never writes or fetches live Supabase.
const realFetch=global.fetch;
const owner="11111111-1111-4111-8111-111111111111",staff="22222222-2222-4222-8222-222222222222",biz="33333333-3333-4333-8333-333333333333",c1="44444444-4444-4444-8444-444444444444",c2="44444444-4444-4444-8444-444444444445",s1="55555555-5555-4555-8555-555555555555",s2="55555555-5555-4555-8555-555555555556",a1="66666666-6666-4666-8666-666666666666",a2="77777777-7777-4777-8777-777777777777";
const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const period=new Date(Date.parse(day+"T00:00:00Z")+10*86400000).toISOString().slice(0,10);
const db={
 eezy_services:[{id:s1,name:"Hair braiding",minutes:60,price_kes:1200,required_deposit_kes:0,active:true},{id:s2,name:"Gel manicure",minutes:45,price_kes:800,required_deposit_kes:200,active:true}],
 eezy_clients:[{id:c1,name:"Fixture Client One",phone:"",notes:"Neutral gel colours"},{id:c2,name:"Fixture Client Two",phone:"",notes:""}],
 eezy_appointments:[{id:a1,assigned_to:owner,starts_at:day+"T10:00:00+03:00",ends_at:day+"T11:00:00+03:00",status:"confirmed"},{id:a2,assigned_to:staff,starts_at:day+"T13:00:00+03:00",ends_at:day+"T13:45:00+03:00",status:"requested"}],
 eezy_booking_details:[{appointment_id:a1,client_id:c1,service_name:"Hair braiding",price_kes:1200,required_deposit_kes:0,deposit_kes:0,look_id:null,look_title:null},{appointment_id:a2,client_id:c2,service_name:"Gel manicure",price_kes:800,required_deposit_kes:200,deposit_kes:0,look_id:null,look_title:null}],
 eezy_cash_entries:[{id:"record-1",entry_date:day,kind:"income",description:"Fixture income",amount_kes:1800},{id:"record-2",entry_date:day,kind:"expense",description:"Fixture materials",amount_kes:500}],
 eezy_working_hours:[{weekday:1,is_open:true,opens_at:"09:00:00",closes_at:"18:00:00"}],
 eezy_blocked_dates:[],
 eezy_team_members:[{user_id:staff,display_name:"Fixture Technician",status:"active"}]
};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
global.fetch=async (input,init)=>{
 const url=new URL(typeof input==="string"||input instanceof URL?input:input.url);
 if(["127.0.0.1","localhost"].includes(url.hostname))return realFetch(input,init);
 if(url.origin!=="https://hbzmrnwiokuzcddcspsi.supabase.co")throw Error("Unexpected outside request");
 const token=new Headers(init?.headers).get("authorization"),empty=token==="Bearer qa-dashboard-empty",readonly=token==="Bearer qa-dashboard-readonly";
 const preview=token==="Bearer qa-dashboard-preview"&&!!process.env.EEZY_QA_PREVIEW_UID;
 if(!empty&&!readonly&&token!=="Bearer qa-dashboard-owner"&&!preview)return json({},401);
 if(url.pathname==="/auth/v1/user")return json({id:preview?process.env.EEZY_QA_PREVIEW_UID:owner,email_confirmed_at:"2026-12-01T00:00:00Z"});
 if(url.pathname==="/rest/v1/eezy_businesses")return json([{id:biz,name:empty?"Fixture Empty Studio":"Fixture Beauty Studio",slug:"fixture"}]);
 if(url.pathname==="/rest/v1/eezy_subscriptions")return json([{plan:"standard",status:readonly?"past_due":"trial",monthly_kes:500,current_period_end:period}]);
 if(url.pathname==="/rest/v1/rpc/eezy_daily_totals")return json(empty?{income:0,expenses:0,appointments:0}:{income:1800,expenses:500,appointments:2});
 if(url.pathname==="/rest/v1/rpc/eezy_create_team_appointment"){
  if(readonly)return json({},403);
  const b=JSON.parse(init.body);if(b.b!==biz||b.c!==c1||b.s!==s1||b.worker!==owner||!b.starts)return json({code:"invalid_fixture"},400);
  return json("88888888-8888-4888-8888-888888888888")
 }
 const table=url.pathname.split("/").pop();
 if(!Object.hasOwn(db,table))return json({},404);
 const method=init?.method??"GET";
 if(method==="PATCH"&&table==="eezy_appointments"&&!readonly){
  const body=JSON.parse(init.body),id=url.searchParams.get("id")?.slice(3);
  if(url.searchParams.get("business_id")!=="eq."+biz||!db.eezy_appointments.some(a=>a.id===id)||!body.status)return json({},400);
  return json([{id}])
 }
 if(method!=="GET")return json({},403);
 let records=empty?[]:db[table];
 for(const [key,v] of url.searchParams)if(v.startsWith("in.("))records=records.filter(row=>v.slice(4,-1).split(",").includes(String(row[key])));
 return json(records)
};
