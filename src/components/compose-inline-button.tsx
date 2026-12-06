"use client";

export function ComposeInlineButton({ label = "Journey 기록하기" }: { label?: string }) {
  return <button type="button" className="prof-v20-inline-cta"
    onClick={() => window.dispatchEvent(new CustomEvent("gieoi:compose",{detail:{type:"journey"}}))}>
    {label}<span aria-hidden="true">↗</span>
  </button>;
}
