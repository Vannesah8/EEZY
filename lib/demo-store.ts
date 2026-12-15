export type Category="hair"|"beauty";
export type Service={id:string;name:string;minutes:number;price:number;category?:Category};
export function serviceCategory(service:Pick<Service,"name"|"category">):Category{return service.category??(/hair|braid|cornrow|locs|weave|wig|blow.?dry|silk press|twist|barber/i.test(service.name)?"hair":"beauty");}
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
export const initial:Store={business:"Demo Studio",hours:defaultHours,blockedDates:[],services:[{id:"s1",name:"Gel manicure",minutes:60,price:1500,category:"beauty"},{id:"s2",name:"Builder gel",minutes:90,price:2000,category:"beauty"},{id:"s3",name:"Pedicure",minutes:45,price:1200,category:"beauty"},{id:"s4",name:"Wash & blow-dry",minutes:60,price:1000,category:"hair"},{id:"s5",name:"Braids",minutes:120,price:3000,category:"hair"}],clients:[{id:"c1",name:"Demo client A",phone:"",notes:"Prefers short nails"}],bookings:[],entries:[]};
export const statuses:Status[]=["Requested","Confirmed","Completed","Cancelled","No-show"];
export function conflict(bookings:Booking[],candidate:Booking){if(["Cancelled","No-show"].includes(candidate.status))return false;const mins=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));const start=mins(candidate.time);return bookings.some(b=>b.id!==candidate.id&&b.date===candidate.date&&!["Cancelled","No-show"].includes(b.status)&&start<mins(b.time)+b.minutes&&mins(b.time)<start+candidate.minutes);}
export const storageKey="eezy-demo-v1";
export function demoDate(){const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+1);if(d.getUTCDay()===0)d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)}
function sampleStore():Store{const date=demoDate();return {...initial,clients:[...initial.clients,{id:"sample-c2",name:"Demo client B",phone:"",notes:""}],bookings:[{id:"sample-b1",clientId:"c1",serviceId:"s3",serviceName:"Pedicure",minutes:45,price:1200,date,time:"09:15",status:"Confirmed",deposit:0},{id:"sample-b2",clientId:"sample-c2",serviceId:"s4",serviceName:"Wash & blow-dry",minutes:60,price:1000,date,time:"11:00",status:"Confirmed",deposit:0}]}}
export function load():Store{try{const raw=localStorage.getItem(storageKey);return raw?JSON.parse(raw) as Store:sampleStore()}catch{return sampleStore()}}
