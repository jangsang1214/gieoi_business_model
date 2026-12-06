import type { Metadata } from "next";
import { ReviewCompare } from "./review-compare";
export const metadata: Metadata = {title:"Prof. — 기존 UI / 개선 UI 비교",robots:{index:false,follow:false}};
export default function ReviewPage(){return <ReviewCompare/>;}
