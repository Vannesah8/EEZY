"use client";
import {useFormStatus} from "react-dom";
export default function FormSubmit({label,pendingLabel,className,arrow=false}:{label:string;pendingLabel:string;className:string;arrow?:boolean}){
 const {pending}=useFormStatus();
 return <button type="submit" className={className} disabled={pending} aria-busy={pending}>{pending?pendingLabel:label}{arrow&&!pending&&<span aria-hidden="true">↗</span>}</button>;
}
