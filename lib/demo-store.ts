export type Service={id:string;name:string;minutes:number;price:number};
export type Client={id:string;name:string;phone:string;notes:string};
export type Status="Requested"|"Confirmed"|"Completed"|"Cancelled"|"No-show";
export type Booking={id:string;clientId:string;serviceId:string;serviceName:string;minutes:number;price:number;date:string;time:string;status:Status;deposit:number};
export type Entry={id:string;date:string;kind:"income"|"expense";amount:number;description:string};
export type Hours={weekday:number;open:boolean;start:string;end:string};
export const defaultHours:Hours[]=Array.from({length:7},(_,weekday)=>({weekday,open:weekday!==0,start:'09:00',end:'18:00'}));
export type Store={hours?:Hours[];blockedDates?:string[];business:string;services:Service[];clients:Client[];bookings:Booking[];entries:Entry[]};
export const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export const id=()=>crypto.randomUUID();
export const money=(n:number)=>"KES "+n.toLocaleString("en-KE",{maximumFractionDigits:2});
export const initial:Store={business:"Demo Studio",hours:defaultHours,blockedDates:[],services:[{id:"s1",name:"Gel manicure",minutes:60,price:1500},{id:"s2",name:"Builder gel",minutes:90,price:2000}],clients:[{id:"c1",name:"Demo client A",phone:"",notes:"Prefers short nails"}],bookings:[],entries:[]};
export const statuses:Status[]=["Requested","Confirmed","Completed","Cancelled","No-show"];
export function conflict(bookings:Booking[],candidate:Booking){if(["Cancelled","No-show"].includes(candidate.status))return false;const mins=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));const start=mins(candidate.time);return bookings.some(b=>b.id!==candidate.id&&b.date===candidate.date&&!["Cancelled","No-show"].includes(b.status)&&start<mins(b.time)+b.minutes&&mins(b.time)<start+candidate.minutes);}
export const storageKey="eezy-demo-v1";
export function load():Store{try{const raw=localStorage.getItem(storageKey);return raw?JSON.parse(raw) as Store:initial}catch{return initial}}
