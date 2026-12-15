import AuthScreen from "../auth-screen";
export const dynamic="force-dynamic";
export const metadata={title:"Sign up | Eezy",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{message?:string}>}){const q=await searchParams;return <AuthScreen mode="signup" message={typeof q.message==="string"?q.message:undefined}/>}
