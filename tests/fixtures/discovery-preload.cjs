// Test-only fixture. Next server reads and auth calls never leave localhost except
// for the dedicated Supabase project's intercepted requests below.
const realFetch=globalThis.fetch;
const id="00000000-0000-4000-8000-000000000001",studioId="00000000-0000-4000-8000-000000000002";
const studio={business_id:studioId,slug:"fixture-studio",display_name:"Studio One",description:"Appointments",city:"Nairobi",area:"Kilimani",mode:"studio",categories:["nails"],address:"Fixture Building",latitude:null,longitude:null,whatsapp:"",cover_id:null,published:true};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json"}});
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==="string"||input instanceof URL?input:input.url);
 if(["127.0.0.1","localhost"].includes(url.hostname))return realFetch(input,init);
 if(url.origin!=="https://hbzmrnwiokuzcddcspsi.supabase.co")throw Error("Unexpected fixture network access: "+url.origin);
 const token=new Headers(init?.headers).get("authorization")?.replace(/^Bearer /,"");
 if(url.pathname==="/auth/v1/user")return json({id,email_confirmed_at:"2026-01-01T00:00:00Z",user_metadata:token==="legacy"?{}:{eezy_onboarding:"customer"}});
 if(url.pathname==="/rest/v1/eezy_businesses")return json(token==="provider"?[{id:studioId,name:"Provider fixture",slug:"fixture-studio"}]:[]);
 if(url.pathname==="/rest/v1/eezy_team_members")return json(token==="staff"?[{status:"active"}]:[]);
 if(url.pathname==="/rest/v1/eezy_subscriptions")return json([{plan:"standard",status:"active",monthly_kes:500,current_period_end:"2027-12-31"}]);
 if(url.pathname==="/rest/v1/eezy_services")return json(url.searchParams.get("name")==="ilike.*gel pedicure*"?[{business_id:studioId,name:"Gel pedicure"}]:[]);
 if(url.pathname==="/rest/v1/eezy_storefronts"){
  const or=url.searchParams.get("or"),location=url.searchParams.get("and"),category=url.searchParams.get("categories");
  return json((!or||or.includes("business_id.in.("+studioId+")"))&&(!location||location.includes("Kilimani"))&&(!category||category==="cs.{nails}")?[studio]:[]);
 }
 if(url.pathname==="/rest/v1/eezy_portfolio"||url.pathname==="/rest/v1/rpc/eezy_public_booking_roster")return json([]);
 return json({code:"unexpected_fixture_endpoint"},500);
};
