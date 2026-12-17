"use client";
import {useEffect,useState} from "react";
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};
export default function InstallPrompt(){const [event,setEvent]=useState<InstallEvent|null>(null),[installed,setInstalled]=useState(false);
 useEffect(()=>{const standalone=()=>setInstalled(window.matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone));
 const capture=(e:Event)=>{e.preventDefault();setEvent(e as InstallEvent)},done=()=>{setInstalled(true);setEvent(null)};
 standalone();window.addEventListener("beforeinstallprompt",capture);window.addEventListener("appinstalled",done);
 return()=>{window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",done)}
 },[]);
 async function install(){if(!event)return;try{await event.prompt();await event.userChoice}catch{}finally{setEvent(null)}}
 return installed?<p className="notice" role="status">EEZY is open as an installed app.</p>:event?<button className="button" onClick={install}>Install EEZY</button>:null
}
