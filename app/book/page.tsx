import {redirect} from "next/navigation";
import {localDemoEnabled} from "../../lib/launch-mode";
import LocalBookingDemo from "./demo";

// Runtime gate: local fixtures are never served by a Vercel deployment.
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export default function Page(){
 if(!localDemoEnabled())redirect("/discover");
 return <LocalBookingDemo/>;
}
