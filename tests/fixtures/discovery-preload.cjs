// Test-only fixture. Next server reads and auth calls never leave localhost except
// for the dedicated Supabase project's intercepted requests below.
const realFetch=globalThis.fetch;
const id="00000000-0000-4000-8000-000000000001",studioId="00000000-0000-4000-8000-000000000002";
const lookId="00000000-0000-4000-8000-000000000003";
const look={id:lookId,business_id:studioId,studio_slug:"fixture-studio",studio_name:"Studio One",title:"Rose manicure",category:"nails",caption:"Local fixture",published:true,consent:true,created_at:"2026-01-01T00:00:00Z"};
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
  if(process.env.EEZY_DISCOVERY_FIXTURE_EMPTY==="1")return json([]);
  const or=url.searchParams.get("or"),location=url.searchParams.get("and"),category=url.searchParams.get("categories");
  return json((!or||or.includes("business_id.in.("+studioId+")"))&&(!location||location.includes("Kilimani"))&&(!category||category==="cs.{nails}")?[studio]:[]);
 }
 if(url.pathname==="/rest/v1/eezy_portfolio")return json(url.searchParams.get("business_id")?.includes(studioId)||url.searchParams.get("id")==="eq."+lookId?[look]:[]);
 if(url.pathname.startsWith("/storage/v1/"))return new Response(Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAoACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD0uiiiqPTCiiigAooooAKKKKACiiigAooooA//2Q==","base64"),{headers:{"Content-Type":"image/jpeg"}});
 if(url.pathname==="/rest/v1/rpc/eezy_public_booking_roster")return json([]);
 return json({code:"unexpected_fixture_endpoint"},500);
};
