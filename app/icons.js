const I={
edit:'<path d="M12 20h9M16.5 3.5a2.82 2.82 0 0 1 4 4L8 20l-5 1 1-5ZM14 6l4 4"/>',
camera:'<path d="M4 6.5h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4.2"/>',
disc:'<circle cx="12" cy="12" r="9.7"/><circle cx="12" cy="12" r="2.4"/><path d="M5.7 12A6.4 6.4 0 0 1 12 5.7M18.3 12a6.4 6.4 0 0 1-6.3 6.3"/>',
home:'<path d="M3 10 12 2l9 8v10a1 1 0 0 1-1 1h-6v-6h-4v6H4a1 1 0 0 1-1-1Z"/>',
compass:'<circle cx="12" cy="12" r="9.5"/><path d="m16.2 7.8-2.6 5.8-5.8 2.6 2.6-5.8Z"/>',
library:'<path d="M4 3v18M10 3v18M14 3l7 18"/>',
search:'<circle cx="10.5" cy="10.5" r="8"/><path d="m16.5 16.5 5 5"/>',
settings:'<path d="m6.6 3 10.7.1L22 12l-4.7 8.9H6.6L2 12Z"/><circle cx="12" cy="12" r="3.3"/>',
sliders:'<path d="M4 4v8m0 4v4m8-16v3m0 4v9m8-16v8m0 4v4"/><circle cx="4" cy="14" r="2"/><circle cx="12" cy="9" r="2"/><circle cx="20" cy="14" r="2"/>',
min:'<path d="M5 12h14"/>', max:'<rect x="5" y="5" width="14" height="14" rx="2"/>', restore:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M5 15H4V4h11v1"/>',
close:'<path d="m5 5 14 14M19 5 5 19"/>',
full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
mini:'<rect x="3" y="4" width="18" height="8" rx="1.7"/><rect x="3" y="15" width="11" height="5" rx="1.2"/><rect x="17" y="15" width="4" height="5" rx="1"/>',
play:'<path d="M5 5a2.5 2.5 0 0 1 3.8-2.1l12.1 7a2.4 2.4 0 0 1 0 4.2l-12.1 7A2.5 2.5 0 0 1 5 19Z"/>',
pause:'<rect x="4" y="2" width="6.1" height="20" rx="1.6"/><rect x="13.9" y="2" width="6.1" height="20" rx="1.6"/>',
next:'<path d="M2 6.6q0-2.1 1.9-1l8 4.8v-4q0-2 1.9-.8l8.8 5.2q1.7 1.2 0 2.4l-8.8 5.3q-1.9 1-1.9-1v-4l-8 4.8Q2 19.5 2 17.4Z"/>',
more:'<circle cx="4.3" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19.7" cy="12" r="2"/>',
heart:'<path d="M12 21C7 17.6 1.5 13.4 1.5 8.4 1.5 2.6 8.4 1.1 12 5.8c3.6-4.7 10.5-3.2 10.5 2.6 0 5-5.5 9.2-10.5 12.6Z"/>',
star:'<path d="m12 1.4 3.1 6.8 7.4.9-5.4 5 1.5 7.5-6.6-3.8-6.6 3.8 1.4-7.5-5.4-5 7.5-.9Z"/>',
shuffle:'<path d="M2 6h2c6.7 0 8 12 14 12h3m-3-3 3 3-3 3M2 18h2c2.5 0 4.1-1.7 5.6-3.6m4.8-5C16 7.3 16.6 6 19 6h2m-3-3 3 3-3 3"/>',
repeat:'<path d="M3 11V9.7A3.7 3.7 0 0 1 7 6h13m-3.5-3.5L20 6l-3.5 3.5M21 13v1.3a3.7 3.7 0 0 1-4 3.7H4m3.5 3.5L4 18l3.5-3.5"/>',
sound:'<path fill="currentColor" stroke="none" d="M2 9h3.5L12 3v18l-6.5-6H2Z"/><path d="M15 8c2 2.5 2 5.5 0 8m3-11q6 7 0 14"/>',
low:'<path fill="currentColor" stroke="none" d="M5 9h3.5L15 3v18l-6.5-6H5Z"/>',
mute:'<path fill="currentColor" stroke="none" d="M2 9h3.5L12 3v18l-6.5-6H2Z"/><path d="m16 9 6 6m0-6-6 6"/>',
queue:'<path d="M3 5h18M3 11.5h18M3 18h10"/><path fill="currentColor" stroke="none" d="M16 15v7l6-3.5Z"/>',
list:'<path d="M8 5h14M8 12h14M8 19h14M2 5h1m-1 7h1m-1 7h1"/>',
quote:'<path fill-rule="evenodd" d="M5 3h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H9l-5 3v-3a3 3 0 0 1-2-3V6a3 3 0 0 1 3-3Zm2 5v4h2l-1.5 3H10l1.1-3V8Zm6 0v4h2l-1.5 3h2.4l1.2-3V8Z"/>',
plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',check:'<path d="m4 12 5 5L20 6"/>',
adjust:'<path d="M3 7h2m6 0h10M3 17h10m6 0h2"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
find:'<path d="M2 4h18M2 11h7m-7 7h7m9-2 4 4"/><circle cx="16" cy="13" r="4"/>',
folder:'<path d="M2 5q0-2 2-2h5l3 3h8q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM3 10h18"/>',
note:'<path d="M9 17V5l12-2v12M9 10l12-2"/><ellipse cx="5.5" cy="17.5" rx="3.5" ry="3"/><ellipse cx="17.5" cy="15.5" rx="3.5" ry="3"/>',
back:'<path d="m15 4-8 8 8 8"/>',down:'<path d="m5 9 7 7 7-7"/>',
time:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 3"/>',
trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6M10 10v7m4-7v7"/>',
addlist:'<path d="M2 5h18M2 12h10M2 19h8m4-2h8m-4-4v8"/>',
album:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="5"/>',
info:'<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v.2"/>',
keyboard:'<rect x="1" y="5" width="22" height="14" rx="3"/><path d="M6 10h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8"/>'
}
I.prev='<g transform="translate(24 0) scale(-1 1)">'+I.next+'</g>'
I.one=I.repeat+'<path d="m10 11 2-1v5"/>'
const filled=new Set('play pause next prev more quote'.split(' '))
export function icon(name){
 return `<svg class="ic i-${name}" viewBox="0 0 24 24" fill="${filled.has(name)?'currentColor':'none'}" stroke="${filled.has(name)?'none':'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name]||''}</svg>`
}
export function btn(id,title,name,cls=''){
 return `<button type="button" class="${cls}" data-act="${id}" aria-label="${title}" title="${title}">${icon(name||id)}</button>`
}
