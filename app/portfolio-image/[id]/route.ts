import {lookImage} from "../../../lib/portfolio-api";
export const dynamic="force-dynamic";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){return lookImage((await params).id)}
