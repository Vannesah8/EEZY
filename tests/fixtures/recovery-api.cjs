// Local-only auth fixture. No outside requests or real email/password changes.
const actualFetch=global.fetch;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json"}});
let requests=0,redeemed=false,reset=false,challenge="";
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==="string"||input instanceof URL?input:input.url);
 if(["localhost","127.0.0.1"].includes(url.hostname))return actualFetch(input,init);
 if(url.origin!=="https://hbzmrnwiokuzcddcspsi.supabase.co")throw Error("Unexpected external request");
 const body=init?.body?JSON.parse(init.body):{};
 if(url.pathname==="/auth/v1/recover"){if(++requests===2)return json({error_code:"over_email_send_rate_limit"},429);challenge=body.code_challenge;return json({})}
 if(url.pathname==="/auth/v1/token"&&url.searchParams.get("grant_type")==="pkce"){
  if(redeemed||!challenge||body.auth_code!=="fixture-code"||require("node:crypto").createHash("sha256").update(body.code_verifier).digest("base64url")!==challenge)return json({error_code:"flow_state_not_found"},404);
  redeemed=true;return json({access_token:"fixture-reset-token",expires_in:3600})
 }
 if(url.pathname==="/auth/v1/verify"){
  if(body.type!=="recovery"||body.email!=="test@example.invalid"||body.token!=="123456")return json({error_code:"otp_expired"},403);
  return json({access_token:"fixture-otp-token",expires_in:3600})
 }
 if(url.pathname==="/auth/v1/user"&&init.method==="PUT"){
  const token=new Headers(init.headers).get("authorization");if(!["Bearer fixture-reset-token","Bearer fixture-otp-token"].includes(token)||body.password!=="Example-only-password123")return json({error_code:"bad_jwt"},401);
  reset=true;return json({id:"fixture-user"})
 }
 if(url.pathname==="/auth/v1/logout"&&reset)return new Response(null,{status:204});
 throw Error("Unexpected fixture path "+url.pathname)
};
