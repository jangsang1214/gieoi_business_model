import Link from "next/link";
export const metadata={title:"Prof. | 비공개 베타 안내",robots:{index:false,follow:false}};
export default function BetaPolicy(){return <main className="login-shell login-shell-v16"><section className="login-entry login-entry-v16"><div className="login-entry-inner">
 <Link href="/about" className="eyebrow">Prof. YOUR LIFE.</Link><h1>비공개 베타 이용 안내</h1>
 <p className="meta">검토용 안내 · 정식 약관/개인정보처리방침 확정 전. 공개 모집용 동의 문서가 아닙니다.</p>
 <h2>기록과 공개 범위</h2><p>이메일 인증, 프로필, 목표, 기록, 성과, 메시지와 팀 활동은 서비스 기능 제공에 사용됩니다. 새 목표와 기록은 기본적으로 나만 보기입니다. 외부 공유를 직접 허용할 때만 공개 기록 본문 일부가 비회원에게 표시됩니다.</p>
 <h2>활동 측정</h2><p>서비스 개선을 위해 회원의 홈 방문일과 기록 작성일을 집계합니다. 별도 광고 추적 SDK 없이 가입·활성화·재방문을 평가할 수 있도록 설계했습니다.</p>
 <h2>데이터 관리</h2><p>설정에서 공개 범위, 내 데이터 내보내기 및 계정 삭제 요청을 확인할 수 있습니다. 삭제 요청 접수는 즉시 삭제 완료와 다릅니다.</p>
 <h2>한계 및 이용 원칙</h2><p>다른 사람의 개인정보, 허위 인증, 협박·혐오·스팸을 게시하지 마세요. 운영자 정보, 연락처, 보관기간, 위탁·국외 이전 및 삭제 절차에 대한 정식 고지가 확정되기 전에는 초대된 검증 참가자 외 공개 가입을 권장하지 않습니다.</p>
 <Link href="/login" className="btn secondary">로그인으로 돌아가기</Link>
 </div></section></main>}
