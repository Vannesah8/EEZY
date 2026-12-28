"use client";
import {useEffect,useRef,useState} from "react";
import s from "./discover.module.css";
export default function FeedImage({id,alt,priority=false}:{id:string;alt:string;priority?:boolean}){
 const [state,setState]=useState("loading"),imgRef=useRef<HTMLImageElement>(null);
 useEffect(()=>{const img=imgRef.current;if(img?.complete)setState(img.naturalWidth>0?"ready":"error")},[id]);
 return <span className={s.media} data-state={state}>
  {state!=="error"&&<img ref={imgRef} src={"/portfolio-image/"+id} alt={alt} width={480} height={600} loading={priority?"eager":"lazy"} onLoad={()=>setState("ready")} onError={()=>setState("error")}/>}
  {state==="error"&&<span className={s.mediaFallback}>Photo unavailable</span>}
 </span>
}
