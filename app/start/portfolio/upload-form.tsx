"use client";
import {useState} from "react";
import {uploadLook} from "./actions";
export default function UploadForm(){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 return <form onSubmit={async e=>{
 e.preventDefault();if(busy)return;setBusy(true);setError("");
 const form=new FormData(e.currentTarget),file=form.get("photo");
 try{
 if(!(file instanceof File)||!file.size||file.size>20000000)throw Error("Choose an image under 20 MB.");
 const image=await createImageBitmap(file);const scale=Math.min(1,1400/Math.max(image.width,image.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext("2d");if(!ctx)throw Error();ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();
 let blob:Blob|null=null;
 for(const quality of [.85,.7,.55,.4]){blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));if(blob&&blob.size<=750000)break;}
 if(!blob||blob.size>750000)throw Error("Image is too large after compression.");
 form.set("photo",new File([blob],"portfolio.jpg",{type:"image/jpeg"}));
 }catch(err){setError(err instanceof Error?err.message:"Unable to prepare this photo.");setBusy(false);return}
 await uploadLook(form);
 }}>
 <label>Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required/></label>
 <label>Look or treatment name<input name="title" placeholder="French tip gel manicure" maxLength={100} required/></label>
 <label>Category<select name="category">{["nails","hair","lashes","makeup","other"].map(c=><option key={c} value={c}>{c}</option>)}</select></label>
 <label>Description<input name="caption" placeholder="Shape, colours, finish or technique" maxLength={300}/></label>
 <label style={{display:"flex",alignItems:"flex-start",gap:10}}><input type="checkbox" name="consent" required/> I own or have permission to use this photo, and have consent from identifiable clients to publish it.</label>
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="button">{busy?"Preparing photo…":"Upload as draft"}</button><small>Images are resized and converted to JPEG before upload.</small>
 </form>
}
