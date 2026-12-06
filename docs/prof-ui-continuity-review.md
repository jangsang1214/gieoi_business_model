# Prof. continuity polish — review only

Owner rejected v21's visual redesign. Start from production main instead. Do not merge v21; keep the existing palette, brand, home momentum, appbar, mobile Home / Explore / TEAM / Messages / My Life, desktop destinations, FAB, and every Goal / Journey / Proof / TEAM / Opportunity function.

What changes on the actual app:
- consistent readable secondary text and active/pressed/focus colors, 5-column navigation at all mobile widths; mobile body and input sizes and touch controls, reduced-motion support
- compact mobile spacing of the existing home hero and prompt (not new content); multiline and long-word wrapping, matching reaction icons, explicit Journey/Proof marks, localized dates
- image viewer: existing authorized media route and grid retained; regular taps open a keyboard-accessible native dialog, with prev/next and close; link fallback
- record editor: existing upload/post/rollback unchanged; sticky save actions, safe-area sizing, explicit close, keyboard focus and body scroll lock
- conversation: real display name where the same auth client can read profile, avoid obscuring composer with floating recording action on thread only, sticky composer and duplicate-send protection; no DB schema or permission change

/ui-review is a review-only before/after comparison with the same synthetic posts and original markup/style classes, shared HomeMomentum, FeedPrompt, ProfileAvatar, ProfileTabs, navigation icons, reaction icons, and new viewer. Sample interactions (record, like, conversation) live only in browser state; no real writes. Team, opportunity, goal and settings sample screens demonstrate navigation, not full functional copies. Browser resize widths and device safe-area, keyboard scrolling, real media and auth must still be tested on a dedicated QA target. Remove all /ui-review routes and artwork and the review-only CSS + prop/smoke before merging. Do not provision paid resources or modify production pending owner review.
