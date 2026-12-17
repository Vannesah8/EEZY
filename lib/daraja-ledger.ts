import "server-only";
import {serviceConfigured,serviceRpc} from "./service-api";
import {darajaConfigured} from "./daraja-test";
export type DarajaRecord={id:string;checkoutId:string;merchantId:string|null;amount:number;expires:number;state:"pending"|"verified"|"failed"|"review"|"expired"};
type Account={business:{id:string};userId:string};
export const durableDarajaConfigured=()=>serviceConfigured()&&darajaConfigured();
const account=(s:Account)=>({b:s.business.id,u:s.userId});
export async function loadDaraja(s:Account){return serviceRpc<DarajaRecord|null>("eezy_get_daraja_sandbox",account(s))}
export async function reserveDaraja(s:Account,amount:number){return serviceRpc<string>("eezy_reserve_daraja_sandbox",{...account(s),amount})}
export async function bindDaraja(s:Account,i:string,checkout:string,merchant:string){return serviceRpc<boolean>("eezy_bind_daraja_sandbox",{...account(s),i,checkout,merchant})}
export async function finishDaraja(s:Account,i:string,checkout:string,merchant:string,outcome:"verified"|"failed"|"review"){return serviceRpc<boolean>("eezy_finish_daraja_sandbox",{...account(s),i,checkout,merchant,outcome})}
