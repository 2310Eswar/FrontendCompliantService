import{c as n,f as p,S as U}from"./index-D9l0SVCt.js";import{j as e}from"./vendor-query-CJfNEHEV.js";import{r as a}from"./vendor-react-DKFpmBjv.js";import{l as L}from"./Dialog-CXGS09d9.js";import{u as S}from"./vendor-i18n-fnf-0X_O.js";/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const R=n("ImageOff",[["line",{x1:"2",x2:"22",y1:"2",y2:"22",key:"a6p6uj"}],["path",{d:"M10.41 10.41a2 2 0 1 1-2.83-2.83",key:"1bzlo9"}],["line",{x1:"13.5",x2:"6",y1:"13.5",y2:"21",key:"1q0aeu"}],["line",{x1:"18",x2:"21",y1:"12",y2:"15",key:"5mozeu"}],["path",{d:"M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59",key:"mmje98"}],["path",{d:"M21 15V5a2 2 0 0 0-2-2H9",key:"43el77"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=n("Maximize2",[["polyline",{points:"15 3 21 3 21 9",key:"mznyad"}],["polyline",{points:"9 21 3 21 3 15",key:"1avn1i"}],["line",{x1:"21",x2:"14",y1:"3",y2:"10",key:"ota7mn"}],["line",{x1:"3",x2:"10",y1:"21",y2:"14",key:"1atl0r"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const F=n("MessageSquare",[["path",{d:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",key:"1lielz"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=n("Send",[["path",{d:"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z",key:"1ffxy3"}],["path",{d:"m21.854 2.147-10.94 10.939",key:"12cjpa"}]]),q=({complaintId:l,attachmentId:i,alt:o,className:c="h-24 w-24 rounded-md object-cover",allowEnlarge:h=!0})=>{const{t:x}=S(),[u,j]=a.useState(null),[r,k]=a.useState(null),[v,f]=a.useState(!0),[g,y]=a.useState(!1),[d,b]=a.useState(!1);return a.useEffect(()=>{let s=!0,t=null;return f(!0),y(!1),p.fetchAttachmentBlob(l,i,!0).then(m=>{s&&(t=URL.createObjectURL(m),j(t),f(!1))}).catch(()=>{s&&(y(!0),f(!1))}),()=>{s=!1,t&&URL.revokeObjectURL(t)}},[l,i]),a.useEffect(()=>{if(!d||r)return;let s=!0,t=null;return p.fetchAttachmentBlob(l,i,!1).then(m=>{s&&(t=URL.createObjectURL(m),k(t))}).catch(()=>{}),()=>{s=!1,t&&URL.revokeObjectURL(t)}},[d,r,l,i]),a.useEffect(()=>()=>{r&&URL.revokeObjectURL(r)},[r]),v?e.jsx(U,{className:c}):g||!u?e.jsx("div",{className:`flex items-center justify-center border border-border bg-surface-muted text-ink-muted ${c}`,"aria-label":x("attachments.loadFailed","Photo unavailable"),children:e.jsx(R,{className:"h-5 w-5","aria-hidden":"true"})}):e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"group relative inline-block",children:[e.jsx("img",{src:u,alt:o,className:`border border-border ${c}`}),h&&e.jsx("button",{type:"button",onClick:()=>b(!0),"aria-label":x("attachments.enlarge","View full-size photo"),className:"absolute bottom-1.5 right-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md bg-ink/80 text-white opacity-90 transition hover:opacity-100 focus-visible:opacity-100",children:e.jsx(M,{className:"h-3.5 w-3.5","aria-hidden":"true"})})]}),h&&e.jsx(L,{open:d,onOpenChange:b,title:o,children:e.jsx("div",{className:"flex max-h-[70vh] items-center justify-center overflow-auto",children:e.jsx("img",{src:r||u,alt:o,className:"max-h-[65vh] max-w-full rounded-md object-contain"})})})]})};export{q as A,F as M,E as S};
