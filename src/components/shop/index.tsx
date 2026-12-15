"use client"
import {Home,Offers} from "./home"
import {PickupView} from "../pickup"
import "./shop.css"
import {PartyView} from "../party/view"
import {useSearchParams} from "next/navigation"
export function Shop({section}:{section:string,id?:string}){
 const params=useSearchParams()
 if(section==="party")return <PartyView invite={params.get("room")??undefined} restaurant={params.get("restaurant")??undefined}/>
 if(section==="pickup"||section==="passes"||section==="kitchen")return <PickupView screen={section}/>
 if(section==="offers")return <Offers/>
 return <Home/>
}
