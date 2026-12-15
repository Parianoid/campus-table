import {notFound} from "next/navigation"
import {Shop} from "@/components/shop"
import {restaurants} from "@/lib/campus"
import {products} from "@/lib/products"
export default async function Page({params}:{params:Promise<{path:string[]}>}){
 const {path}=await params
 const [section,id]=path
 if(path.length>2||!["restaurant","market","cart","orders","passes","pickup","kitchen","food","offers","events","party"].includes(section)|| (section==="restaurant"?!restaurants.some(r=>r.slug===id):id&&(section!=="market"||!products.some(p=>p.id===id))))notFound()
 return <Shop section={section} id={id}/>
}
