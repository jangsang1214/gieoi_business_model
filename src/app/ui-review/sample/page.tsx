import type {Metadata} from "next";
import { ReviewSample } from "./review-sample";
export const metadata: Metadata = {title:"Prof. — 디자인 검토",robots:{index:false,follow:false}};
export default async function SamplePage({searchParams}:{searchParams:Promise<{style?:string}>}){
  const style=(await searchParams).style;
  return <ReviewSample polished={style!=="before"}/>;
}
