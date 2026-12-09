import{j as r}from"./vendor-query-CJfNEHEV.js";import{u as d}from"./vendor-i18n-fnf-0X_O.js";import{c as e,e as b}from"./index-D9l0SVCt.js";import{R as l,U as g}from"./user-check-4yAkb7ru.js";import{C as m}from"./circle-check-CkPnCC_j.js";import{C as h}from"./circle-help-D55aSqna.js";/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const x=e("ArrowUpRight",[["path",{d:"M7 7h10v10",key:"1tivn9"}],["path",{d:"M7 17 17 7",key:"1vkiza"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=e("CircleX",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m15 9-6 6",key:"1uzhvr"}],["path",{d:"m9 9 6 6",key:"z0biqf"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const o=e("ClipboardCheck",[["rect",{width:"8",height:"4",x:"8",y:"2",rx:"1",ry:"1",key:"tgr4d6"}],["path",{d:"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2",key:"116196"}],["path",{d:"m9 14 2 2 4-4",key:"df797q"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=e("Inbox",[["polyline",{points:"22 12 16 12 14 15 10 15 8 12 2 12",key:"o97t9d"}],["path",{d:"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",key:"oot6mr"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=e("Lock",[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 10 0v4",key:"fwvmzm"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=e("Wrench",[["path",{d:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",key:"cbrjhi"}]]),a={SUBMITTED:{icon:k,classes:"border-border-strong/40 bg-surface-muted text-ink"},WARD_ASSIGNED:{icon:b,classes:"border-indigo-signal/30 bg-indigo-bg text-indigo-signal"},ASSIGNED:{icon:g,classes:"border-indigo-signal/30 bg-indigo-bg text-indigo-signal"},IN_PROGRESS:{icon:y,classes:"border-brand/35 bg-brand-soft text-brand"},AWAITING_WARD_REVIEW:{icon:o,classes:"border-amber-signal/45 bg-amber-bg text-amber-text"},AWAITING_REVIEW:{icon:o,classes:"border-brand/40 bg-brand-soft text-brand"},AWAITING_INFO:{icon:h,classes:"border-amber-signal/45 bg-amber-bg text-amber-text"},ESCALATED:{icon:x,classes:"border-crimson/40 bg-crimson-bg text-crimson"},RESOLVED:{icon:m,classes:"border-success/40 bg-success-bg text-success"},CLOSED:{icon:E,classes:"border-border bg-surface-muted text-ink-muted"},REOPENED:{icon:l,classes:"border-urgent/40 bg-urgent-bg text-urgent"},REJECTED:{icon:p,classes:"border-crimson/40 bg-crimson-bg text-crimson"}},R=({status:s,className:c=""})=>{const{t:n}=d(),t=a[s]??a.SUBMITTED,i=t.icon;return r.jsxs("span",{className:`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t.classes} ${c}`,children:[r.jsx(i,{className:"h-3.5 w-3.5 shrink-0","aria-hidden":!0}),r.jsx("span",{children:n(`status.${s}`,s)})]})};export{o as C,E as L,R as S,y as W};
