"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export function GoalVisibilityControl({id,userId,initial}:{id:string;userId:string;initial:string}){
 const [value,setValue]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const router=useRouter();
 async function change(next:string){setBusy(true);setError("");try{
 const {data,error}=await createClient().from("goals").update({visibility:next}).eq("id",id).eq("owner_id",userId).select("visibility").single();
 if(error||!data)throw error||new Error("unknown");setValue(data.visibility);router.refresh();
 }catch{setError("공개 범위를 변경하지 못했어요.");}finally{setBusy(false);}}
 return <label className="field">목표 공개 범위<select disabled={busy} value={value} onChange={e=>void change(e.target.value)}>
 <option value="private">나만 보기</option><option value="public">회원에게 공개</option>
 {!["private","public"].includes(value)&&<option value={value}>{value}</option>}</select>
 <small>연결된 기록의 공개 범위는 기록에서 따로 관리합니다.</small>{error&&<span role="alert" className="error">{error}</span>}</label>;
}
