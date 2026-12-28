// A navigation preference only. It never grants a business or platform role.
export const businessSetup="/start?onboarding=business";
export const customerHome="/start/customer";
export const customerDiscovery="/start/discover";
export type SignupIntent="customer"|"business";
export function safeNext(v:string):string{
 try{
  const u=new URL(v,"https://eezy.invalid");
  if(!v.startsWith("/")||u.origin!=="https://eezy.invalid"||u.hash)return "";
  if(u.pathname==="/start"&&u.search==="?onboarding=business")return businessSetup;
  if(u.pathname==="/discover")return customerDiscovery+u.search;
  if(u.pathname===customerDiscovery||u.pathname===customerHome||/^\/start\/book\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(u.pathname))return u.pathname+u.search;
  return "";
 }catch{return ""}
}
export function signupIntent(next:string):SignupIntent|undefined{
 const checked=safeNext(next);
 if(checked===businessSetup)return "business";
 if(checked)return "customer";
 return undefined;
}
export function intentDestination(intent:unknown):string{
 return intent==="business"?businessSetup:intent==="customer"?customerDiscovery:"";
}

// Resolve only navigation. Verified provider ownership and staff membership
// take precedence over mutable signup metadata.
export function startLanding(input:{signed:boolean;loadFailed:boolean;business:boolean;staff:boolean;businessOnboarding:boolean;account:boolean;intent:unknown}){
 if(!input.signed||input.loadFailed||input.business||input.businessOnboarding||input.account)return "";
 if(input.staff)return "/start/team";
 if(input.intent==="customer")return customerDiscovery;
 return "";
}
