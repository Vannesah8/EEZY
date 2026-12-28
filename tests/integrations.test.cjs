const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),{createRequire}=require("node:module"),{createHmac}=require("node:crypto");
const root=path.resolve(__dirname,"..");
// Execute the actual TS modules with isolated test doubles and no live network.
function load(file,mocks={}){
 const full=path.join(root,file),source=fs.readFileSync(full,"utf8");
 const result=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX},reportDiagnostics:true,fileName:full});
 assert.equal(result.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length??0,0);
 const mod={exports:{}},local=createRequire(full);
 new Function("module","exports","require",result.outputText)(mod,mod.exports,id=>id==="server-only"?{}:Object.hasOwn(mocks,id)?mocks[id]:local(id));
 return mod.exports;
}
async function isolated(env,fn){
 const original=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]])),fetch=global.fetch;
 for(const [k,v] of Object.entries(env)){if(v===null)delete process.env[k];else process.env[k]=v}
 global.fetch=async()=>{throw Error("Unexpected network request")};
 try{return await fn()}finally{global.fetch=fetch;for(const [k,v] of Object.entries(original)){if(v===undefined)delete process.env[k];else process.env[k]=v}}
}
const mockResponse=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
test("CSV quotes fields and prevents formula injection; dates are validated",()=>{
 const {csvCell,csv,exportDate,exportRange,nextDay}=load("lib/csv.ts");
 for(const value of ["=HYPERLINK()"," +1","-1","@SUM(1)","\tvalue","\nvalue"])assert.ok(csvCell(value).startsWith("\"'"));
 assert.equal(csvCell(-1),'"-1"');assert.equal(csvCell('a,"b"'),'"a,""b"""');
 assert.ok(csv([["one","two"]]).includes('"one","two"\r\n'));
 assert.equal(exportDate("2026-02-30"),false);assert.equal(exportDate("2024-02-29"),true);assert.equal(nextDay("2026-12-31"),"2027-01-01");assert.equal(exportRange("2026-01-01","2027-01-02"),false);
});
test("Daraja sandbox sends only the configured test number and checks matching IDs",()=>isolated({EEZY_DARAJA_SANDBOX_KEY:"mock-key",EEZY_DARAJA_SANDBOX_SECRET:"mock-secret",EEZY_DARAJA_SANDBOX_PASSKEY:"mock-passkey",EEZY_DARAJA_TEST_PHONE:"254700000001",EEZY_DARAJA_TESTER_EMAIL:"test@example.invalid",EEZY_SITE_URL:"https://eezy-venntech.vercel.app"},async()=>{
 const d=load("lib/daraja-test.ts");let checkoutBody;
 global.fetch=async(url,init)=>{assert.ok(String(url).startsWith("https://sandbox.safaricom.co.ke/"));if(String(url).includes("/oauth/"))return mockResponse({access_token:"mock-token"});checkoutBody=JSON.parse(init.body);return mockResponse({ResponseCode:"0",CheckoutRequestID:"test-checkout",MerchantRequestID:"test-merchant"})};
 const i=await d.initializeDaraja("business","user",500);assert.equal(i.amount,500);assert.equal(checkoutBody.Amount,500);assert.equal(checkoutBody.PartyA,"254700000001");assert.equal(checkoutBody.PartyB,"174379");assert.equal(checkoutBody.TransactionType,"CustomerPayBillOnline");assert.equal(d.isDarajaTester("other@example.invalid"),false);
 assert.equal(d.decodeDaraja(d.encodeDaraja(i)).checkoutId,i.checkoutId);assert.equal(d.decodeDaraja(d.encodeDaraja(i)+"x"),null);
 global.fetch=async(url)=>String(url).includes("/oauth/")?mockResponse({access_token:"mock-token"}):mockResponse({ResponseCode:"0",CheckoutRequestID:i.checkoutId,MerchantRequestID:"wrong",ResultCode:"0"});
 assert.equal(await d.queryDaraja(i),"pending");
 global.fetch=async(url)=>String(url).includes("/oauth/")?mockResponse({access_token:"mock-token"}):mockResponse({ResponseCode:"0",CheckoutRequestID:i.checkoutId,MerchantRequestID:i.merchantId,ResultCode:"0"});
 assert.equal(await d.queryDaraja(i),"verified");
 await assert.rejects(()=>d.initializeDaraja("b","u",1));
}));
test("Paystack checks exact test domain, reference, amount and currency",()=>isolated({EEZY_PAYSTACK_TEST_SECRET_KEY:"sk_test_mockkey",EEZY_SITE_URL:"https://eezy-venntech.vercel.app"},async()=>{
 const p=load("lib/paystack-test.ts");
 global.fetch=async(url,init)=>{const data=JSON.parse(init.body);assert.equal(data.amount,50000);return mockResponse({status:true,data:{authorization_url:"https://checkout.paystack.com/mock",reference:data.reference}})};
 const start=await p.initializeTest("b","u","test@example.invalid",500),i=p.decodeIntent(start.intent);assert.ok(i);assert.equal(p.decodeIntent(start.intent+"x"),null);
 const reply={domain:"test",reference:i.reference,amount:i.amount,currency:"KES",status:"success"};
 global.fetch=async()=>mockResponse({status:true,data:{...reply,domain:"live"}});await assert.rejects(()=>p.verifyTest(i));
 global.fetch=async()=>mockResponse({status:true,data:{...reply,amount:1}});await assert.rejects(()=>p.verifyTest(i));
 global.fetch=async()=>mockResponse({status:true,data:reply});assert.equal(await p.verifyTest(i),true);
}));
test("Private integration API rejects public key and arbitrary RPC; secret stays server-side",()=>isolated({EEZY_SERVER_SECRET_KEY:"sb_publishable_mock_public_key"},async()=>{
 const api=load("lib/service-api.ts");assert.equal(api.serviceConfigured(),false);await assert.rejects(()=>api.serviceRpc("eezy_claim_whatsapp"));
 process.env.EEZY_SERVER_SECRET_KEY="sb_secret_mock_test_only_key_1234567890";
 assert.equal(api.serviceConfigured(),true);await assert.rejects(()=>api.serviceRpc("unlisted_rpc"));
 global.fetch=async(url,init)=>{assert.match(String(url),/^https:\/\/hbzmrnwiokuzcddcspsi\.supabase\.co\/rest\/v1\/rpc\/eezy_claim_whatsapp$/);assert.equal(init.headers.apikey,process.env.EEZY_SERVER_SECRET_KEY);assert.equal(init.headers.Authorization,undefined);assert.equal(init.redirect,"error");return mockResponse([])};
 assert.deepEqual(await api.serviceRpc("eezy_claim_whatsapp"),[]);
}));
test("WhatsApp requires activation, validates recipient and sends an approved template shape",()=>isolated({EEZY_WHATSAPP_ENABLED:"false",EEZY_WHATSAPP_API_VERSION:"v27.0",EEZY_WHATSAPP_PHONE_NUMBER_ID:"123456789",EEZY_WHATSAPP_ACCESS_TOKEN:"mock-token",EEZY_WHATSAPP_TEMPLATE_LANGUAGE:"en_US",EEZY_WHATSAPP_CONFIRM_TEMPLATE:"eezy_booking_confirmed",EEZY_WHATSAPP_REMINDER_TEMPLATE:"eezy_appointment_reminder"},async()=>{
 const w=load("lib/whatsapp-dispatch.ts");assert.throws(()=>w.whatsappConfig());const raw='{"object":"whatsapp_business_account"}',secret="mock-secret";
 const sig="sha256="+createHmac("sha256",secret).update(raw).digest("hex");assert.equal(w.signatureValid(raw,sig,secret),true);assert.equal(w.signatureValid(raw+" ",sig,secret),false);
 process.env.EEZY_WHATSAPP_ENABLED="true";
 const dest={phone:"+15550100000",business:"Test salon",startsAt:"2026-12-20T07:00:00Z",kind:"appointment_reminder"};
 await assert.rejects(()=>w.sendTemplate({...dest,phone:"wrong"}));
 global.fetch=async(url,init)=>{assert.equal(url,"https://graph.facebook.com/v27.0/123456789/messages");const body=JSON.parse(init.body);assert.equal(body.to,"15550100000");assert.equal(body.template.name,"eezy_appointment_reminder");assert.equal(body.template.components[0].parameters.length,2);return mockResponse({messages:[{id:"mock-message-id"}]})};
 assert.equal(await w.sendTemplate(dest),"mock-message-id");
}));
test("WhatsApp dispatch rejects unauthorized callers without claiming jobs",()=>isolated({EEZY_WHATSAPP_DISPATCH_SECRET:"x".repeat(40)},async()=>{
 let claims=0;const route=load("app/api/internal/whatsapp/dispatch/route.ts",{"../../../../../lib/service-api":{serviceConfigured:()=>true,serviceRpc:async()=>{claims++;return []}},"../../../../../lib/whatsapp-dispatch":{equalSecret:(a,b)=>a===b,whatsappConfig:()=>{throw Error()},sendTemplate:async()=>{throw Error()}}});
 assert.equal((await route.POST(new Request("https://eezy.invalid",{method:"POST"}))).status,401);
 assert.equal((await route.POST(new Request("https://eezy.invalid",{method:"POST",headers:{authorization:"Bearer "+"x".repeat(40)}}))).status,503);assert.equal(claims,0);
}));
test("Webhook checks HMAC and ignores status events from another phone ID",()=>isolated({EEZY_WHATSAPP_APP_SECRET:"mock-secret",EEZY_WHATSAPP_PHONE_NUMBER_ID:"123456789"},async()=>{
 const w=load("lib/whatsapp-dispatch.ts");const calls=[];
 const route=load("app/api/webhooks/whatsapp/route.ts",{"../../../../lib/service-api":{serviceConfigured:()=>true,serviceRpc:async(name,args)=>calls.push({name,args})},"../../../../lib/whatsapp-dispatch":w});
 const raw=JSON.stringify({object:"whatsapp_business_account",entry:[{changes:[{field:"messages",value:{metadata:{phone_number_id:"other"},statuses:[{id:"wrong",status:"read"}]}},{field:"messages",value:{metadata:{phone_number_id:"123456789"},statuses:[{id:"right",status:"delivered"}]}}]}]});
 assert.equal((await route.POST(new Request("https://eezy.invalid",{method:"POST",body:raw}))).status,403);
 const sig="sha256="+createHmac("sha256","mock-secret").update(raw).digest("hex");assert.equal((await route.POST(new Request("https://eezy.invalid",{method:"POST",body:raw,headers:{"x-hub-signature-256":sig}}))).status,200);
 assert.deepEqual(calls,[{name:"eezy_record_whatsapp_status",args:{message_id:"right",outcome:"delivered"}}]);
}));
test("Workspace only requests details for the selected appointments and loads missing clients",async()=>{
 const requests=[];const rows={eezy_services:[],eezy_clients:[{id:"known",name:"Known"}],eezy_appointments:[{id:"booking-id"}],eezy_booking_details:[{appointment_id:"booking-id",client_id:"missing"}],eezy_cash_entries:[],eezy_working_hours:[],eezy_blocked_dates:[],eezy_team_members:[]};
 const ws=load("lib/workspace-api.ts",{"next/headers":{},"./owner-api":{api:async(url)=>{requests.push(url);const table=url.split("?")[0].split("/").pop();if(table==="eezy_daily_totals")return {income:0,expenses:0,appointments:1};if(table==="eezy_clients"&&url.includes("id=in."))return [{id:"missing",name:"Missing"}];return rows[table]??[]}}});
 const data=await ws.workspaceData({business:{id:"tenant"},token:"test"});assert.equal(data.clients.length,2);
 const query=new URL("https://test.invalid"+requests.find(x=>x.includes("eezy_booking_details"))).searchParams;assert.equal(query.get("appointment_id"),"in.(booking-id)");assert.equal(query.get("business_id"),"eq.tenant");
});

function actionForm(fields){const f=new FormData();for(const [k,v] of Object.entries(fields))f.set(k,v);return f}
function authHarness(api,token){
 const written=[];class ApiError extends Error{constructor(status,code){super(code);this.status=status;this.code=code}}
 const auth=load("app/start/actions.ts",{"next/headers":{cookies:async()=>({get:()=>token?{value:token}:undefined,set:(...args)=>written.push(args)})},"next/navigation":{redirect:(destination)=>{throw Object.assign(Error("redirect"),{destination})}},"../../lib/owner-api":{api,ApiError,OWNER_COOKIE:"eezy_owner_session"},"../../lib/auth-intent":load("lib/auth-intent.ts"),"../../lib/session":load("lib/session.ts",{"./supabase-api":{api,ApiError}})});
 return {auth,written,ApiError};
}
const redirects=(fn,destination)=>assert.rejects(fn,error=>error.destination===destination);
test("Signup validates input, preserves the intended booking and rejects external redirects",async()=>{
 const requests=[];const {auth}=authHarness(async(...args)=>requests.push(args));
 const fields={email:" TEST@EXAMPLE.INVALID ",password:"example-password-1",next:"/start/book/demo-salon?day=2026-12-20"};
 await redirects(()=>auth.register(actionForm(fields)),"/login?message=registered&next="+encodeURIComponent(fields.next));
 assert.equal(requests.length,1);assert.equal(requests[0][0],"/auth/v1/signup");assert.equal(JSON.parse(requests[0][2].body).email,"test@example.invalid");
 await redirects(()=>auth.register(actionForm({...fields,email:"not-an-email"})),"/signup?message=register_failed&next="+encodeURIComponent(fields.next));
 await redirects(()=>auth.register(actionForm({...fields,password:"x".repeat(129)})),"/signup?message=register_failed&next="+encodeURIComponent(fields.next));
 assert.equal(requests.length,1);
 await redirects(()=>auth.register(actionForm({...fields,next:"//outside.invalid/start/customer"})),"/login?message=registered");
});
test("Login blocks unconfirmed users and keeps session cookies private and role-scoped",async()=>{
 let confirmed=false,owner=false;
 const {auth,written}=authHarness(async(path)=>path.includes("grant_type")?{access_token:"mock-session",expires_in:7200}:path==="/auth/v1/user"?{id:"user",email_confirmed_at:confirmed?"2026-12-18":undefined}:owner?[{user_id:"user"}]:[]);
 const form=actionForm({email:"test@example.invalid",password:"example-password-1",next:"/start/customer"});
 await redirects(()=>auth.login(form),"/login?message=email_unconfirmed&next=%2Fstart%2Fcustomer");assert.equal(written.length,0);
 confirmed=true;await redirects(()=>auth.login(form),"/start/customer");assert.equal(written[0][0],"eezy_technician_session");assert.equal(written[0][2].httpOnly,true);assert.equal(written[0][2].path,"/start");assert.equal(written[0][2].maxAge,3600);
 owner=true;await redirects(()=>auth.login(form),"/owner");assert.equal(written[1][0],"eezy_technician_refresh");assert.equal(written[1][2].maxAge,0);assert.equal(written[2][0],"eezy_owner_session");assert.equal(written[2][2].path,"/owner");
});
test("Business setup requires a session and routes a successful registration to onboarding",async()=>{
 const requests=[];const api=async(...args)=>requests.push(args);
 const form=actionForm({name:"Test salon",slug:"test-salon"});
 await redirects(()=>authHarness(api).auth.setup(form),"/start?message=setup_failed");assert.equal(requests.length,0);
 await redirects(()=>authHarness(api,"mock-session").auth.setup(actionForm({name:"Test salon",slug:"../other"})),"/start?message=setup_failed");assert.equal(requests.length,0);
 await redirects(()=>authHarness(api,"mock-session").auth.setup(form),"/start/onboarding?created=1");
 assert.equal(requests.length,1);assert.equal(requests[0][0],"/rest/v1/rpc/eezy_register_business");assert.deepEqual(JSON.parse(requests[0][2].body),{business_name:"Test salon",business_slug:"test-salon"});
});
test("Appointment availability excludes overlaps, closed days, invalid dates and blocked days",()=>{
 const demo=load("lib/demo-store.ts"),{slots}=load("lib/availability.ts",{"./demo-store":demo});
 const date="2099-01-05",service={id:"s1",name:"Gel manicure",price:1500,minutes:60};
 const store={...demo.initial,hours:Array.from({length:7},(_,weekday)=>({weekday,open:true,start:"09:00",end:"12:00"})),bookings:[{id:"busy",clientId:"test",serviceId:"s1",serviceName:"Gel manicure",minutes:60,price:1500,date,time:"10:00",status:"Confirmed",deposit:0}]};
 assert.deepEqual(slots(store,date,service),["09:00","11:00"]);
 assert.deepEqual(slots({...store,blockedDates:[date]},date,service),[]);
 assert.deepEqual(slots({...store,hours:store.hours.map(h=>({...h,open:false}))},date,service),[]);
 assert.deepEqual(slots(store,"2099-02-30",service),[]);
 assert.ok(slots({...store,bookings:store.bookings.map(b=>({...b,status:"Cancelled"}))},date,service).includes("10:00"));
});
test("An expired subscription cannot operate even if its stored status is active",async()=>{
 let subscription={plan:"standard",status:"active",monthly_kes:500,current_period_end:"2000-01-01"};
 const ws=load("lib/workspace-api.ts",{"next/headers":{cookies:async()=>({get:()=>({value:"mock-session"})})},"./owner-api":{api:async(path)=>path==="/auth/v1/user"?{id:"user",email_confirmed_at:"2026-12-18"}:path.includes("eezy_businesses")?[{id:"tenant",name:"Test Salon",slug:"test-salon"}]:[subscription]}});
 assert.equal((await ws.workspaceSession()).canOperate,false);
 subscription={...subscription,current_period_end:"2099-01-01"};assert.equal((await ws.workspaceSession()).canOperate,true);
 subscription={...subscription,status:"past_due"};assert.equal((await ws.workspaceSession()).canOperate,false);
});

test("signup intent preserves safe internal customer and business paths without assigning roles",async()=>{
 const {businessSetup,customerHome,safeNext,signupIntent,intentDestination}=load("lib/auth-intent.ts");
 assert.equal(safeNext(businessSetup),businessSetup);
 assert.equal(signupIntent(businessSetup),"business");
 assert.equal(signupIntent(customerHome),"customer");
 assert.equal(signupIntent("/start/book/test-studio"),"customer");
 for(const unsafe of ["//outside.invalid/start/customer","https://outside.invalid/start/customer","/owner","/start?onboarding=admin","/start?onboarding=business&next=//outside.invalid","/start/customer#x"])assert.equal(safeNext(unsafe),"");
 assert.equal(intentDestination("admin"),"");
 const requests=[];const {auth}=authHarness(async(...args)=>requests.push(args));
 for(const [next,intent] of [[businessSetup,"business"],[customerHome,"customer"]]){
  await redirects(()=>auth.register(actionForm({email:"tester@example.invalid",password:"test-password-123",next})),"/login?message=registered&next="+encodeURIComponent(next));
  assert.deepEqual(JSON.parse(requests.at(-1)[2].body).data,{eezy_onboarding:intent});
 }
});
test("generic login resolves verified roles at start; explicit destination and administrator are preserved",async()=>{
 const {businessSetup,customerHome}=load("lib/auth-intent.ts");
 let intent="business",owner=false;
 const {auth}=authHarness(async(path)=>path.includes("grant_type")?{access_token:"mock-session",expires_in:3600}:path==="/auth/v1/user"?{id:"user",email_confirmed_at:"2026-12-18",user_metadata:{eezy_onboarding:intent}}:owner?[{user_id:"user"}]:[]);
 const form=actionForm({email:"test@example.invalid",password:"test-password-123"});
 await redirects(()=>auth.login(form),"/start");
 intent="customer";await redirects(()=>auth.login(form),"/start");
 await redirects(()=>auth.login(actionForm({email:"test@example.invalid",password:"test-password-123",next:"/start/book/fixture-studio?day=2027-01-01"})),"/start/book/fixture-studio?day=2027-01-01");
 intent="admin";await redirects(()=>auth.login(form),"/start");
 owner=true;await redirects(()=>auth.login(form),"/owner");
});


test("Remembered business login is opt-in, private, and never persists the platform administrator",async()=>{
 let owner=false;
 const {auth,written}=authHarness(async(path)=>path.includes("grant_type")?{access_token:"mock-access",refresh_token:"mock-refresh",expires_in:3600}:path==="/auth/v1/user"?{id:"user",email_confirmed_at:"2026-12-22"}:owner?[{user_id:"user"}]:[]);
 const form=actionForm({email:"test@example.invalid",password:"mock-test-password",remember:"on"});
 await redirects(()=>auth.login(form),"/start");
 assert.equal(written[0][2].maxAge,3570);
 assert.deepEqual(written[1].slice(0,2),["eezy_technician_refresh","mock-refresh"]);
 assert.equal(written[1][2].httpOnly,true);assert.equal(written[1][2].sameSite,"lax");
 assert.equal(written[1][2].path,"/start");assert.equal(written[1][2].maxAge,2592000);
 owner=true;written.length=0;await redirects(()=>auth.login(form),"/owner");assert.equal(written.length,1);assert.equal(written[0][0],"eezy_owner_session");
});
test("Session refresh validates the confirmed user, rotates tokens and handles outages without revocation",async()=>{
 class FakeError extends Error{constructor(status,code){super(code);this.status=status;this.code=code}}
 let mode="ok";const calls=[];
 const api=async(path,token,init)=>{calls.push({path,token,init});if(path.includes("grant_type")){if(mode==="expired")throw new FakeError(400,"refresh_token_not_found");if(mode==="outage")throw new FakeError(503,"network_unavailable");return {access_token:"new-access",refresh_token:"new-refresh",expires_in:3600}}
 if(path==="/auth/v1/user")return {id:"user",email_confirmed_at:mode==="unconfirmed"?null:"2026-12-22"};
 return mode==="owner"?[{user_id:"user"}]:[]};
 const s=load("lib/session.ts",{"./supabase-api":{api,ApiError:FakeError}});
 assert.equal((await s.refreshBusinessSession("x/../")).kind,"invalid");assert.equal(calls.length,0);
 const refreshed=await s.refreshBusinessSession("old-refresh");assert.equal(refreshed.kind,"renewed");assert.equal(refreshed.session.refresh_token,"new-refresh");assert.equal(JSON.parse(calls[0].init.body).refresh_token,"old-refresh");
 for(const [m,expected] of [["owner","invalid"],["unconfirmed","invalid"],["expired","invalid"],["outage","unavailable"]]){mode=m;assert.equal((await s.refreshBusinessSession("old-refresh")).kind,expected)}
});
test("Middleware restores expired sessions without exposing refresh tokens through a redirect",async()=>{
 const {NextRequest}=require("next/server");const calls=[];
 const session=load("lib/session.ts",{"./supabase-api":{api:async()=>{throw Error()},ApiError:class extends Error{}}});
 const {middleware}=load("middleware.ts",{"./lib/session":{...session,refreshBusinessSession:async(token)=>{calls.push(token);return {kind:"renewed",session:{access_token:"fresh-access",refresh_token:"fresh-refresh",expires_in:3600}}}}});
 const req=new NextRequest("https://eezy.example/start/billing",{headers:{cookie:"eezy_technician_refresh=old-refresh"}});
 const res=await middleware(req);assert.deepEqual(calls,["old-refresh"]);assert.equal(res.cookies.get("eezy_technician_session").value,"fresh-access");assert.equal(res.cookies.get("eezy_technician_refresh").value,"fresh-refresh");
 assert.equal(res.headers.get("location"),null);assert.equal(res.headers.get("cache-control"),"private, no-store");
 assert.match(res.headers.get("x-middleware-request-cookie"),/eezy_technician_session=fresh-access/);
 await middleware(new NextRequest("https://eezy.example/start/billing",{headers:{cookie:"eezy_technician_refresh=old-refresh","next-router-prefetch":"1"}}));
 assert.equal(calls.length,1);
});
test("Google sign-in uses PKCE, safe redirects, and is disabled unless explicitly configured",()=>isolated({EEZY_GOOGLE_AUTH_ENABLED:"false"},async()=>{
 const g=load("lib/google-auth.ts",{"./auth-intent":load("lib/auth-intent.ts")});
 assert.equal(g.googleEnabled(),false);
 const a=g.makeGoogleRequest("https://test.supabase.co","https://eezy.example","//other.invalid/");
 assert.equal(a.next,"");assert.equal(a.url.origin,"https://test.supabase.co");assert.equal(a.url.pathname,"/auth/v1/authorize");
 assert.equal(a.url.searchParams.get("provider"),"google");assert.equal(a.url.searchParams.get("redirect_to"),"https://eezy.example/auth/google/callback");
 const {createHash}=require("node:crypto");assert.equal(a.url.searchParams.get("code_challenge"),createHash("sha256").update(a.verifier).digest("base64url"));
 assert.equal(a.url.searchParams.get("code_challenge_method"),"s256");assert.notEqual(a.verifier,g.makeGoogleRequest("https://test.supabase.co","https://eezy.example","/start/customer").verifier);
 process.env.EEZY_GOOGLE_AUTH_ENABLED="true";assert.equal(g.googleEnabled(),true);
}));
test("Daraja verification distinguishes success, cancellation, timeout and unknown outcomes",()=>isolated({EEZY_DARAJA_SANDBOX_KEY:"mock-key",EEZY_DARAJA_SANDBOX_SECRET:"mock-secret",EEZY_DARAJA_SANDBOX_PASSKEY:"mock-passkey",EEZY_DARAJA_TEST_PHONE:"254700000001",EEZY_DARAJA_TESTER_EMAIL:"test@example.invalid",EEZY_SITE_URL:"https://eezy-venntech.vercel.app"},async()=>{
 const d=load("lib/daraja-test.ts");
 const intent={business:"b",user:"u",checkoutId:"checkout",merchantId:"merchant",amount:500,expires:Date.now()+60000,state:"pending"};
 for(const [code,expected] of [[0,"verified"],[1032,"failed"],[1037,"failed"],[1,"failed"],[2001,"failed"],[9999,"pending"],[null,"pending"]]){
  global.fetch=async(url)=>String(url).includes("/oauth/")?mockResponse({access_token:"mock-token"}):mockResponse({ResponseCode:"0",CheckoutRequestID:intent.checkoutId,MerchantRequestID:intent.merchantId,ResultCode:code});
  assert.equal(await d.queryDaraja(intent),expected);
 }
}));
test("Password reset clears both ordinary access and remembered refresh cookies",async()=>{
 const writes=[],calls=[];
 const recovery={resetCookie:"eezy_recovery_session",verifierCookie:"eezy_recovery_verifier",cookieOptions:{httpOnly:true,secure:true,sameSite:"lax",path:"/recover"}};
 const session=load("lib/session.ts",{"./supabase-api":{api:async()=>{throw Error()},ApiError:class extends Error{}}});
 const r=load("app/recover/actions.ts",{"next/headers":{cookies:async()=>({get:()=>({value:"mock-reset-token"}),set:(...args)=>writes.push(args)})},"next/navigation":{redirect:destination=>{throw Object.assign(Error("redirect"),{destination})}},"../../lib/session":session,"../../lib/owner-api":{api:async(...args)=>calls.push(args),OWNER_COOKIE:"eezy_owner_session"},"../../lib/recovery":recovery});
 await redirects(()=>r.resetPassword(actionForm({password:"new-test-password",confirm:"new-test-password"})),"/login?message=password_reset");
 assert.equal(calls[0][0],"/auth/v1/user");assert.equal(calls[1][0],"/auth/v1/logout?scope=global");
 assert.ok(writes.some(([name,value,options])=>name==="eezy_technician_refresh"&&value===""&&options.maxAge===0));
});


test("Local fixture routes are disabled by default and cannot opt in on Vercel",()=>{
 const {localDemoEnabled}=load("lib/launch-mode.ts");
 assert.equal(localDemoEnabled({}),false);
 assert.equal(localDemoEnabled({EEZY_LOCAL_DEMO_ENABLED:"false"}),false);
 assert.equal(localDemoEnabled({EEZY_LOCAL_DEMO_ENABLED:"true"}),true);
 for(const deployment of [{VERCEL:"1"},{VERCEL_ENV:"preview"},{VERCEL_ENV:"production"},{VERCEL_URL:"eezy-venntech.vercel.app"}]){
  assert.equal(localDemoEnabled({EEZY_LOCAL_DEMO_ENABLED:"true",...deployment}),false);
 }
 for(const [route,target] of [["book","/discover"],["dashboard","/start"]]){
  const mocks={"../../lib/launch-mode":{localDemoEnabled:()=>false},"next/navigation":{redirect:destination=>{throw Object.assign(Error("redirect"),{destination})}},"./demo":{default:()=>null}};
  const Page=load("app/"+route+"/page.tsx",mocks).default;
  assert.throws(()=>Page(),error=>error.destination===target);
  mocks["../../lib/launch-mode"].localDemoEnabled=()=>true;
  assert.ok(Page());
 }
});
test("Payment sandbox UI only renders for the designated authenticated account",()=>isolated({EEZY_DARAJA_TESTER_EMAIL:"tester@example.invalid"},async()=>{
 const {renderToStaticMarkup}=require("react-dom/server"),React=require("react");
 const mode=load("lib/launch-mode.ts");
 assert.equal(mode.paymentSandboxTester({id:"user",email:"TESTER@example.invalid"},"user"),true);
 assert.equal(mode.paymentSandboxTester({id:"other",email:"tester@example.invalid"},"user"),false);
 assert.equal(mode.paymentSandboxTester({id:"user",email:"customer@example.invalid"},"user"),false);
 assert.equal(mode.paymentSandboxTester(null,"user"),false);
 let user={id:"user",email:"customer@example.invalid"},ledgerReads=0;
 const Page=load("app/start/billing/page.tsx",{
  "next/link":{default:props=>React.createElement("a",{href:props.href},props.children)},
  "next/headers":{cookies:async()=>({get:()=>undefined})},
  "../mobile-nav":{default:()=>null},
  "../../../lib/workspace-api":{workspaceSession:async()=>({userId:"user",business:{id:"business",name:"My business"},subscription:{monthly_kes:500,status:"trial",plan:"standard"},token:"mock"}),money:n=>"KES "+n},
  "../../../lib/owner-api":{api:async()=>user},
  "../../../lib/paystack-test":{checkoutCookie:"checkout",decodeIntent:()=>null,testConfigured:()=>true},
  "../../../lib/daraja-test":{isDarajaTester:()=>true},
  "../../../lib/launch-mode":mode,
  "../../../lib/daraja-ledger":{durableDarajaConfigured:()=>true,loadDaraja:async()=>{ledgerReads++;return null}},
  "./actions":{beginTest:()=>{},verifyCheckout:()=>{}},
  "./daraja-actions":{startDaraja:()=>{},verifyDaraja:()=>{}},
  "../../owner/owner.module.css":{default:{}}
 }).default;
 const display=async()=>renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));
 let html=await display();
 assert.match(html,/Your plan/);assert.doesNotMatch(html,/sandbox|Test M-Pesa|Paystack/);assert.equal(ledgerReads,0);
 user={id:"user",email:"tester@example.invalid"};
 html=await display();assert.match(html,/M-Pesa · Daraja sandbox/);assert.match(html,/Test M-Pesa/);assert.match(html,/Paystack · optional sandbox/);assert.equal(ledgerReads,1);
 process.env.EEZY_DARAJA_TESTER_EMAIL="";
 assert.equal(mode.paymentSandboxTester(user,"user"),false);
 html=await display();assert.doesNotMatch(html,/sandbox|Paystack/);assert.equal(ledgerReads,1);
}));
test("Paystack sandbox server actions reject ordinary accounts before contacting the provider",()=>isolated({EEZY_DARAJA_TESTER_EMAIL:"tester@example.invalid"},async()=>{
 let initialized=0,verified=0;
 const actions=load("app/start/billing/actions.ts",{
  "next/navigation":{redirect:destination=>{throw Object.assign(Error("redirect"),{destination})}},
  "next/headers":{cookies:async()=>({get:()=>({value:"mock-intent"}),set:()=>{}})},
  "../../../lib/workspace-api":{workspaceSession:async()=>({userId:"user",business:{id:"business"},subscription:{monthly_kes:500},token:"mock"})},
  "../../../lib/owner-api":{api:async()=>({id:"user",email:"customer@example.invalid"})},
  "../../../lib/launch-mode":load("lib/launch-mode.ts"),
  "../../../lib/paystack-test":{checkoutCookie:"checkout",testConfigured:()=>true,decodeIntent:()=>({business:"business",user:"user",verified:false}),initializeTest:async()=>{initialized++;return {}},verifyTest:async()=>{verified++;return true}}
 });
 await redirects(()=>actions.beginTest(),"/start/billing?message=failed");
 await redirects(()=>actions.verifyCheckout(),"/start/billing?message=failed");
 assert.equal(initialized,0);assert.equal(verified,0);
}));

test("Recovery preserves the previous link on throttling and verifies OTP only as recovery",async()=>{
 const recovery=load("lib/recovery.ts",{"next/headers":{headers:async()=>new Headers({host:"eezy-venntech.vercel.app"})}}),store=new Map([[recovery.verifierCookie,"a".repeat(43)]]),calls=[];
 const jar={get:n=>store.has(n)?{value:store.get(n)}:undefined,set:(n,v,o)=>{if(o.maxAge===0)store.delete(n);else store.set(n,v)}};
 const session=load("lib/session.ts",{"./supabase-api":{api:async()=>{throw Error()},ApiError:class extends Error{}}});
 const r=load("app/recover/actions.ts",{"next/headers":{cookies:async()=>jar},"next/navigation":{redirect:destination=>{throw Object.assign(Error("redirect"),{destination})}},"../../lib/session":session,"../../lib/owner-api":{api:async(...args)=>{calls.push(args);if(args[0].startsWith("/auth/v1/recover"))throw Object.assign(Error("rate"),{status:429});return {access_token:"reset-test",expires_in:3600}},OWNER_COOKIE:"eezy_owner_session"},"../../lib/recovery":recovery});
 await redirects(()=>r.sendRecovery(actionForm({email:"local@example.invalid"})),"/recover?sent=1&error=rate");
 assert.equal(store.get(recovery.verifierCookie),"a".repeat(43),"failed resend must preserve original verifier");
 await redirects(()=>r.verifyRecoveryCode(actionForm({email:"local@example.invalid",code:"123456",type:"magiclink"})),"/recover?ready=1");
 assert.deepEqual(JSON.parse(calls.at(-1)[2].body),{email:"local@example.invalid",token:"123456",type:"recovery"});
 assert.equal(store.get(recovery.resetCookie),"reset-test");
 assert.equal(store.has(recovery.verifierCookie),false);
 const n=calls.length;await redirects(()=>r.confirmRecoveryLink(),"/recover?ready=1");assert.equal(calls.length,n,"duplicate confirmation does not consume a second code");
});
test("Opening recovery links never exchanges codes on GET and duplicates preserve reset session",async()=>{
 const recovery=load("lib/recovery.ts",{"next/headers":{headers:async()=>new Headers({host:"eezy-venntech.vercel.app"})}});
 const c=load("app/recover/callback/route.ts",{"../../../lib/recovery":recovery});
 const req=(url,values)=>({nextUrl:new URL(url,"https://eezy-venntech.vercel.app"),cookies:{get:n=>values[n]?{value:values[n]}:undefined}});
 const res=await c.GET(req("/recover/callback?code=fixture-code",{[recovery.verifierCookie]:"a".repeat(43)}));
 assert.equal(res.status,303);assert.match(res.headers.get("location"),/\/recover\?continue=1$/);assert.equal(res.cookies.get(recovery.pendingCookie).value,"fixture-code");assert.equal(res.headers.get("cache-control"),"no-store");
 const again=await c.GET(req("/recover/callback?error=expired",{[recovery.resetCookie]:"already-verified"}));assert.match(again.headers.get("location"),/\/recover\?ready=1$/);
 const mobile=await c.GET(req("/recover/callback?code=fixture-code",{}));assert.match(mobile.headers.get("location"),/error=browser$/);
});
