// Explicit local-only Next server fixture, loaded by tests/customer-calendar-browser.cjs.
// No test traffic may reach Supabase or another external service.
const realFetch=globalThis.fetch;
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dayOffset=n=>new Date(Date.parse(today+"T00:00:00Z")+86400000*n).toISOString().slice(0,10);
const first="00000000-0000-4000-8000-000000000001",second="00000000-0000-4000-8000-000000000002";
let reservation=null;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==="string"||input instanceof URL?input:input.url);
 if(["127.0.0.1","localhost"].includes(url.hostname))return realFetch(input,init);
 if(url.origin!=="https://hbzmrnwiokuzcddcspsi.supabase.co")throw Error("Unexpected fixture network access: "+url.origin);
 if(url.pathname==="/rest/v1/eezy_storefronts")return json([{business_id:first,slug:"calendar-fixture",display_name:"Fixture Beauty Studio",description:"Fixture only",city:"Nairobi",area:"Westlands",mode:"studio",categories:["hair","nails"],address:"Fixture",latitude:null,longitude:null,whatsapp:"",cover_id:null,published:true}]);
 if(url.pathname==="/rest/v1/eezy_portfolio")return json([]);
 if(url.pathname==="/rest/v1/rpc/eezy_public_booking_roster")return json([{id:first,service_id:first,name:"Alice",service:"Pedicure",minutes:45,price:1200,deposit:0},{id:second,service_id:second,name:"Angela",service:"Braids",minutes:90,price:2500,deposit:0}]);
 if(url.pathname==="/auth/v1/user")return json({id:first,email_confirmed_at:"2026-01-01T00:00:00Z"});
 if(url.pathname==="/rest/v1/rpc/eezy_booking_slots"){
  const data=JSON.parse(init.body);
  if(data.day===dayOffset(2))return json({code:"unavailable"},503);
  if(data.day===dayOffset(3))return json([]);
  if(data.roster===second)return json([{starts:data.day+"T10:00:00+00:00",state:"open"}]);
  return json([{starts:data.day+"T06:00:00+00:00",state:data.day===dayOffset(1)?"hair":"open"},{starts:data.day+"T06:15:00+00:00",state:"hair"},{starts:data.day+"T06:30:00+00:00",state:"beauty"},{starts:data.day+"T06:45:00+00:00",state:"unavailable"},{starts:data.day+"T10:00:00+00:00",state:"open"},{starts:data.day+"T14:00:00+00:00",state:"open"}]);
 }
 if(url.pathname==="/rest/v1/rpc/eezy_request_booking"){
  const body=JSON.parse(init.body);
  if(body.roster===second&&body.starts===dayOffset(1)+"T10:00:00+00:00"&&body.consent===true&&body.customer_name==="Local fixture"&&body.phone==="+15550100000"){
   reservation={id:first,starts_at:body.starts,ends_at:dayOffset(1)+"T11:30:00Z",status:"requested",business:"Fixture Beauty Studio",slug:"calendar-fixture",service_name:"Braids",price_kes:2500,look_title:null,approved_paid:0,required_deposit_kes:0,reviewed:false};
   return json(first);
  }
  return json({code:"invalid_test_request"},400);
 }
 if(url.pathname==="/rest/v1/rpc/eezy_my_reservations")return json(reservation?[reservation]:[]);
 if(["/rest/v1/rpc/eezy_my_whatsapp","/rest/v1/rpc/eezy_customer_updates","/rest/v1/eezy_favourites"].includes(url.pathname))return json([]);
 return json({code:"unexpected_test_endpoint"},500);
};
