(function(){
const R=Roast,MIN=R.MIN,$=s=>document.querySelector(s),app=$('#app'),sheet=$('#sheet');
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const K='roast.v2',FK='roastPlanner.favs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const hm=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};
const dayName=t=>{const n=Math.round((day0(t)-day0(Date.now()))/864e5);return n==0?'today':n==1?'tomorrow':n==-1?'yesterday':new Date(t).toLocaleDateString('en-GB',{weekday:'long'})};
const whenTxt=t=>(day0(t)-day0(Date.now())==0?'':(d=>d=='tomorrow'?'tomorrow ':new Date(t).toLocaleDateString('en-GB',{weekday:'short'})+' ')(dayName(t)))+hm(t);
const TICK='<svg width="16" height="16" viewBox="0 0 16 16"><path d="M2.5 8.5l3.7 3.7L13.5 4.5" fill="none" stroke="var(--c,#fff)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BIGT='<svg width="24" height="24" viewBox="0 0 16 16"><path d="M2.5 8.5l3.7 3.7L13.5 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHEV='<svg width="12" height="8" viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const set=(...a)=>Object.fromEntries(a.map(x=>[x,true]));
const PRE={'Sunday roast':{people:4,meats:['beef'],sides:set('roast','parsnips','carrots','broccoli','yorkies','gravy')},
 'Christmas dinner':{people:8,meats:['turkey'],sides:set('roast','parsnips','honeycarrots','sprouts','cabbage','stuffing','pigs','gravy','bread','cran','pud')}};

// ---------- state ----------
const meats0=()=>Object.fromEntries(R.MEATS.map(m=>[m.id,{on:false,kg:null,done:'medium',crackling:true}]));
const fresh=()=>({view:'menu',tab:'jobs',time:'14:00',day:null,people:4,meats:meats0(),sides:{},opt:{...R.OPT},kit:{...R.KIT},kitSeen:false,dayBefore:false,live:false,dinner:0,done:{},extra:{},rung:{},got:{},speak:false,id:Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('')});
let S=LS.get(K);
if(!S){S=fresh();const o=LS.get('roastPlanner.v1');applyPreset('Sunday roast');
 if(o&&o.meats){adopt(o);S.time=o.time||S.time;S.kitSeen=true}}
else S=Object.assign(fresh(),S);
S.meats=Object.assign(meats0(),S.meats);S.opt=Object.assign({},R.OPT,S.opt);S.kit=Object.assign({},R.KIT,S.kit);
if(S.live&&Date.now()-S.dinner>8*36e5){S.live=false;S.view='menu';S.done={};S.extra={}}
if(!S.live){S.view='menu';if(S.day&&S.day<iso(new Date()))S.day=null}
const save=()=>LS.set(K,S);
function adopt(x){S.people=x.people||4;S.sides={...x.sides};S.opt={...R.OPT,...x.opt};S.meats=meats0();for(const k in x.meats||{})if(S.meats[k]){const v=x.meats[k];S.meats[k]={...S.meats[k],...v,on:!!v.on,kg:parseFloat(v.kg)>0?parseFloat(v.kg):null,frozen:!!v.frozen}}}
function applyPreset(n){const p=PRE[n];S.people=p.people;S.sides={...p.sides};S.meats=meats0();p.meats.forEach(m=>S.meats[m]={...S.meats[m],on:true,kg:null});S.got={}}
const kgOf=id=>S.meats[id].kg||R.suggest(id,S.people);

// ---------- time ----------
function stamp(dayIso){const [h,m]=S.time.split(':').map(Number),d=dayIso?new Date(dayIso+'T00:00'):new Date();d.setHours(h||0,m||0,0,0);return d.getTime()}
function inputs(dinner){const sameDay=day0(dinner)-day0(Date.now())==0;const meats={};for(const k in S.meats)meats[k]={...S.meats[k],kg:kgOf(k)};
 return{...S,meats,dinner,dayBefore:S.dayBefore&&(S.live||!sameDay)}}
const firstOff=pl=>Math.max(0,...pl.steps.filter(s=>!s.far).map(s=>s.off));
function dinnerAt(){if(S.live)return S.dinner;if(S.day)return stamp(S.day);
 const t=stamp(),pl=R.plan(inputs(t));if(t-firstOff(pl)*MIN>Date.now()-5*MIN)return t;const d=new Date(t);d.setDate(d.getDate()+1);return d.getTime()}
function build(){const dinner=dinnerAt(),I=inputs(dinner),pl=R.plan(I),list=R.schedule(pl,{dinner,done:S.live?S.done:{},extra:S.extra});
 list.forEach(s=>{if(s.tasks){s.tasks=s.tasks.map(t=>({...t,done:S.live&&!!S.done[t.key]}));s.done=s.tasks.every(t=>t.done);if(S.live&&S.prepNow&&S.prepNow<s.at)s.at=S.prepNow}});list.sort((a,b)=>a.at-b.at||b.off-a.off);
 return{dinner,pl,list,mo:R.moments(list)}}

// ---------- menu ----------
const segs=(k,opts,cur)=>`<div class="seg">${opts.map(([v,l])=>`<button data-a="opt" data-k="${k}" data-v="${v}" aria-pressed="${cur==v}">${l}</button>`).join('')}</div>`;
const minBox=(k,l)=>`<label class="mins"><input type="number" inputmode="numeric" data-min="${k}" value="${esc(S.opt[k])}">${l}</label>`;
const sw=(a,on,l,x='')=>`<button class="chk" data-a="${a}" ${x} aria-pressed="${!!on}"><span class="sw"></span>${l}</button>`;
function meatRow(m){const v=S.meats[m.id],kg=kgOf(m.id),pct=(kg-m.lo)/(m.hi-m.lo)*100;
 let h=`<div class="row"><button class="tick" data-a="meat" data-k="${m.id}" aria-pressed="${v.on}"><i>${TICK}</i>${m.name}</button>`;
 if(v.on){h+='<div class="more">';
  if(m.fixed)h+=minBox('nutMins','minutes, from the pack');
  else h+=`<div class="kg"><output id="kg-${m.id}">${kg.toFixed(1)}<small>kg</small></output><small id="fd-${m.id}">${feeds(m,kg)}</small></div><div class="sl"><button data-a="kg" data-k="${m.id}" data-v="-0.1" aria-label="Lighter">−</button><input type="range" aria-label="${m.name} weight in kilograms" data-kg="${m.id}" min="${m.lo}" max="${m.hi}" step="0.1" value="${kg}" style="--v:${pct}%"><button data-a="kg" data-k="${m.id}" data-v="0.1" aria-label="Heavier">+</button></div>`;
  if(m.dn&&!v.rolled)h+=`<div class="seg">${[['rare','Rare'],['medium','Medium'],['well','Well done']].map(([d,l])=>`<button data-a="dn" data-k="${m.id}" data-v="${d}" aria-pressed="${v.done==d}">${l}</button>`).join('')}</div>`;
  if(m.roll){h+=sw('mt',v.rolled,'Rolled or stuffed joint',`data-k="${m.id}" data-v="rolled"`);if(v.rolled)h+='<small>Rolled joints have to be cooked right through, so this one’s planned well done.</small>'}
  if(m.crack)h+=sw('mt',v.crackling,'Crackling',`data-k="${m.id}" data-v="crackling"`);
  if(!m.fixed)h+=sw('mt',v.frozen,'It’s frozen',`data-k="${m.id}" data-v="frozen"`);
  h+='</div>'}
 return h+'</div>'}
function feeds(m,kg){const n=Math.round(kg*1000/m.pp);return `feeds about ${Math.max(1,n)}${n<S.people?`, and you’re ${S.people}`:''}`}
function sideRow(s){const on=!!S.sides[s.id],o=S.opt;let x='';
 if(on){const where=()=>S.kit.air?segs(s.id,[['oven','Oven'],['air','Air fryer']],o[s.id]):'';
  if(s.id=='yorkies')x=segs('yorkType',[['home','From scratch'],['frozen','Frozen']],o.yorkType)+(o.yorkType=='frozen'?minBox('yorkMins','minutes, from the pack'):'');
  else if(s.id=='stuffing')x=segs('stuffType',[['fresh','Fresh or mix'],['frozen','Frozen']],o.stuffType)+where()+(o.stuffType=='frozen'?minBox('stuffMins','minutes, from the pack'):'');
  else if(s.id=='pud')x=(S.kit.micro?segs('pudHow',[['steam','Steam'],['micro','Microwave']],o.pudHow):'')+minBox(o.pudHow=='micro'&&S.kit.micro?'pudMicro':'pudMins','minutes, from the pack');
  else if(s.air)x=where()}
 return `<div class="row"><button class="tick" data-a="side" data-k="${s.id}" aria-pressed="${on}"><i>${TICK}</i>${s.name}</button>${x?`<div class="more">${x}</div>`:''}</div>`}
function dayOpts(d){let h='';const n=new Date();n.setHours(12,0,0,0);for(let i=0;i<14;i++){const v=iso(n);h+=`<option value="${v}" ${v==d?'selected':''}>${i==0?'Today':i==1?'Tomorrow':n.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</option>`;n.setDate(n.getDate()+1)}return h}
const any=()=>R.MEATS.some(m=>S.meats[m.id].on)||R.SIDES.some(s=>S.sides[s.id]);
function menu(){const favs=LS.get(FK)||[];
 app.innerHTML=`<div class="top"><b>Roast Planner</b><span><button class="lnk" data-a="kit">Kitchen</button></span></div>
 <div class="say"><h1>We’re eating at</h1><input type="time" id="time" aria-label="Dinner time" value="${S.time}">
 <div class="when"><label class="pick"><select id="day" aria-label="Day">${dayOpts(iso(new Date(dinnerAt())))}</select>${CHEV}</label><div class="pick"><button data-a="pp" data-v="-1" aria-label="Fewer people">−</button><span id="pp">${ppl()}</span><button data-a="pp" data-v="1" aria-label="More people">+</button></div></div><p class="msg" id="msg"></p></div>
 ${S.live?'':`<div class="quick">${Object.keys(PRE).map(n=>`<button data-a="pre" data-k="${n}">${n}</button>`).join('')}${favs.map((f,i)=>`<button data-a="fav" data-k="${i}">${esc(f.name)}</button>`).join('')}</div>`}
 <h2>Meat</h2>${R.MEATS.map(meatRow).join('')}
 ${['Potatoes','Vegetables','Trimmings','After'].map(g=>`<h2>${g}</h2>${R.SIDES.filter(s=>s.g==g).map(sideRow).join('')}`).join('')}
 <div class="bar"><div><div class="sub" id="by"></div><button class="go" data-a="${S.live?'back':'plan'}">${S.live?'Back to cooking':'See the plan'}</button></div></div>`;
 foot()}
const ppl=()=>S.people+(S.people==1?' person':' people');
function foot(){const {dinner,pl}=build(),by=$('#by'),m=$('#msg'),go=$('.bar .go');if(!by)return;
 const f=firstOff(pl),t=dinner-f*MIN,none=!any();go.disabled=none&&!S.live;
 by.innerHTML=none?'':`First job<b>${whenTxt(t)}</b>`;m.className='msg';m.innerHTML='';const d=$('#day');if(d)d.value=iso(new Date(dinner));
 if(none||S.live)return;
 const thaw=pl.steps.find(s=>/thaw$/.test(s.key)&&dinner-s.off*MIN<Date.now());
 if(t<Date.now()-5*MIN){const e=Math.ceil((Date.now()+(f+3)*MIN)/(5*MIN))*5*MIN;m.className='msg bad';m.innerHTML=`That takes ${R.hrs(f)}, so ${hm(dinner)} is too soon. <button data-a="soon" data-v="${e}">Eat at ${whenTxt(e)}</button>`}
 else if(thaw){m.className='msg bad';m.textContent=`${thaw.detail.match(/(\d+) hours/)[1]} hours in the fridge needed to start ${whenTxt(dinner-thaw.off*MIN)}. Get it in there now, and don’t cook it until there’s no ice inside.`}}

// ---------- plan ----------
let open=new Set();
function gantt(pl,dinner){const ds=pl.dishes.filter(d=>d.from>0);if(!ds.length)return'';const a=Math.max(...ds.map(d=>d.from)),x=o=>(1-Math.max(0,Math.min(a,o))/a)*100;
 let ax='',t=new Date(dinner-a*MIN);t.setMinutes(0,0,0);const step=a>300?2:1;for(t=t.getTime()+36e5;t<dinner;t+=36e5*step){const p=x((dinner-t)/MIN);if(p<84&&p>4)ax+=`<span class="n" style="left:${p}%">${hm(t)}</span>`}
 return `<div class="gantt" role="img" aria-label="Each dish as a bar, all ending at ${hm(dinner)}"><div class="ax">${ax}<span class="n" style="left:100%">${hm(dinner)}</span></div>${ds.map(d=>`<div class="g"><span>${d.name.replace('Christmas pudding','Pudding').replace('Honey-roast','Honey')}</span><div>${d.rest?`<u class="rest" style="left:${x(d.to)}%;right:${100-x(5)}%"></u>`:''}<u class="${d.app.replace(' ','')}" style="left:${x(d.from)}%;right:${100-x(d.to)}%"></u></div></div>`).join('')}</div>
 <div class="key">${[['Oven','var(--rim)'],['Hob','var(--must)'],['Air fryer','light-dark(#7fa0f5,#4263c9)'],['Microwave','var(--soft)']].filter(([n])=>ds.some(d=>d.app==n)).map(([n,c])=>`<span><i style="background:${c}"></i>${n}</span>`).join('')}${ds.some(d=>d.rest)?'<span><i style="background:repeating-linear-gradient(115deg,var(--line) 0 3px,transparent 3px 6px)"></i>Resting</span>':''}</div>`}
const lines=(m,all)=>m.steps.map(s=>s.tasks?`<li class="${s.done?'done':''}"><b>${s.title}</b><p>${s.detail}</p>${s.tasks.map(t=>`<span class="ts">${t.title}, ${t.work} min${all&&t.detail?`. ${t.detail}`:''}</span>`).join('')}</li>`:`<li class="${s.done?'done':''}"><b>${s.title}</b>${all&&s.detail?`<p>${s.detail}</p>`:''}</li>`).join('');
const moment=(m,all,dinner)=>{const od=day0(m.at)-day0(dinner)!=0;return `<li class="mo" data-a="open" data-k="${m.id}"><time>${hm(m.at)}${od?`<small>${new Date(m.at).toLocaleDateString('en-GB',{weekday:'short',day:'numeric'})}</small>`:''}</time><ul>${lines(m,all||open.has(m.id))}</ul></li>`};
function planView(){const {dinner,pl,mo}=build(),f=firstOff(pl),t=dinner-f*MIN,soon=t-Date.now()<90*MIN,first=mo[0];
 const jobs=()=>`${gantt(pl,dinner)}${pl.notes.map(n=>`<p class="note">${n.x}${n.act&&day0(dinner)-day0(Date.now())>0?` <button data-a="db">Move it to ${dayName(dinner-864e5)} evening</button>`:''}</p>`).join('')}${S.dayBefore&&pl.session&&pl.session.far?`<p class="note">Prep is the evening before. <button data-a="db">Move it to the day</button></p>`:''}
 <h2>${mo.length} moments you’re needed. Tap one for the detail.</h2><ol>${mo.map(m=>moment(m,0,dinner)).join('')}</ol>`;
 const shop=()=>`<div style="padding-top:8px">${R.shopping(inputs(dinner)).map(([n,q])=>`<button class="sh" data-a="got" data-k="${esc(n)}" aria-pressed="${!!S.got[n]}"><i>${TICK}</i><span>${esc(n)}</span><em>${q}</em></button>`).join('')}</div><p style="margin-top:14px;font-size:15px;color:var(--soft)">Things without an amount are ones you may already have.</p>`;
 app.innerHTML=`<div class="top"><button class="lnk" data-a="menu">‹ Menu</button><span><button class="lnk" data-a="share">Share</button><button class="lnk" data-a="keep">Save</button></span></div>
 <div class="tabs" role="tablist"><button role="tab" data-a="tab" data-k="jobs" aria-selected="${S.tab=='jobs'}">The plan</button><button role="tab" data-a="tab" data-k="shop" aria-selected="${S.tab=='shop'}">Shopping list</button></div>
 ${S.tab=='shop'?shop():jobs()}
 <div class="bar"><div><div class="sub">First job<b>${whenTxt(Math.min(t,first?first.at:t))}</b></div><button class="go" data-a="start">${soon?'Start cooking':'Set for '+dayName(dinner)}</button></div></div>`}

// ---------- cook ----------
let B=null,sig='';
const dueOf=(b,now)=>b.mo.filter(m=>m.left.length&&m.at<=now+15e3);
function cookSig(b,now){return JSON.stringify([dueOf(b,now).map(m=>m.id),b.list.filter(s=>s.done).map(s=>s.key),b.list.filter(s=>s.tasks).map(s=>s.tasks.filter(t=>t.done).length),b.dinner,b.list.length,S.extra,Push.on,Push.ok,Push.server,onNow(b,now).map(s=>s.key)])}
const onNow=(b,now)=>b.pl.steps.filter(s=>s.dur&&S.done[s.key]&&b.list.some(e=>e.key==s.key+'.end'&&!e.done));
const jobBtn=(k,title,detail,done,x='')=>`<button class="job" data-a="do" data-k="${k}" aria-pressed="${!!done}"><i>${BIGT}</i><span><b>${title}</b>${detail?`<span>${detail}</span>`:''}${x}</span></button>`;
let showAll=false;
function cook(){const now=Date.now();B=build();const b=B,due=dueOf(b,now),next=b.mo.find(m=>m.left.length&&m.at>now+15e3),left=b.list.filter(s=>!s.done).length;
 document.body.classList.add('cook');
 let h;const top=c=>`<div class="top"><b>Dinner ${whenTxt(b.dinner)}</b><span>${left?`<button class="lnk" data-a="late">+10 min</button><button class="lnk" data-a="edit">Menu</button>`:''}</span></div>`;
 if(!left)h=`<div class="now">${top()}<div class="cd" style="font-size:88px">Done</div><h1>Enjoy it.</h1><p class="u" style="margin-top:8px">Get leftovers into the fridge within two hours.</p></div><div class="end"><button data-a="keep">Save this menu</button><button data-a="finish">Finish</button></div>`;
 else{
  if(due.length){const st=due.flatMap(m=>m.steps),jobs=st.filter(s=>!s.tasks),prep=st.filter(s=>s.tasks&&!s.done),dish=due.some(m=>m.dish),one=jobs.filter(s=>!s.done).length+prep.length;
   const latest=Math.max(0,...jobs.filter(s=>!s.done).map(s=>Math.floor((now-s.at)/MIN)));
   h=`<div class="now due">${top()}<p class="lbl">${dish?'Dish up':jobs.some(s=>!s.done)?'Do this now':'Prep'}${latest>=3?` <em>${latest} min ago</em>`:''}${prep.length&&!jobs.some(s=>!s.done)?` <em>until about ${hm(prep[0].at+prep[0].work*MIN)}</em>`:''}</p>
   ${jobs.map(s=>jobBtn(s.key,s.title,s.detail,s.done)+(s.out&&s.safe&&!s.done?`<button class="need" data-a="more" data-k="${s.item}">Not at temperature? 10 more minutes</button>`:'')).join('')}
   ${prep.map(s=>(jobs.some(x=>!x.done)?'<p class="lbl" style="margin-top:20px">Then carry on with prep</p>':'')+s.tasks.map(t=>jobBtn(t.key,t.title,(t.done?'':t.detail+` <em style="font-style:normal;opacity:.7">${t.work} min</em>`),t.done)).join('')).join('')}
   ${jobs.filter(s=>!s.done).length>1?'<button class="all" data-a="all">All done</button>':''}</div>`}
  else if(next)h=`<div class="now">${top()}<div class="cd" id="cd"></div><p class="u">until ${hm(next.at)}${next.at-now>12*36e5?' '+dayName(next.at):''}</p><h1 style="margin-top:4px">${next.steps[0].tasks?next.steps[0].title:R.headline(next)}</h1></div>`;
  h+=status();
  const on=onNow(b,now);if(on.length)h+=`<h2>Cooking now</h2>${on.map(s=>{const e=b.list.find(x=>x.key==s.key+'.end');return `<div class="on"><div><span>${b.pl.dishes.find(d=>d.key==s.key).name} <small>${s.app.toLowerCase()}</small></span><span data-end="${e.at}"></span></div><div class="pr"><u data-from="${S.done[s.key]}" data-to="${e.at}"></u></div></div>`}).join('')}`;
  const up=b.mo.filter(m=>m.left.length&&m.at>now+15e3),lst=showAll?b.mo:up.slice(due.length?0:0,3);
  if(up.length)h+=`<h2>${showAll?'Everything':'Coming up'}</h2><ol>${lst.map(m=>`<li class="mo"><time>${hm(m.at)}${day0(m.at)-day0(now)!=0?`<small>${new Date(m.at).toLocaleDateString('en-GB',{weekday:'short'})}</small>`:''}</time><ul>${m.steps.map(s=>s.tasks?`<li class="${s.done?'done':''}"><b>${s.title}</b><p>${s.detail}</p><button class="lnk" data-a="early" data-k="${s.key}">${s.done?'':'Start now'}</button></li>`:`<li class="${s.done?'done':''}" style="display:flex;justify-content:space-between;gap:12px"><b>${s.title}</b><button class="lnk" style="min-height:26px" data-a="do" data-k="${s.key}">${s.done?'Undo':'Done'}</button></li>`).join('')}</ul></li>`).join('')}</ol>${b.mo.length>3?`<button class="lnk" style="margin-top:8px" data-a="showall">${showAll?'Show less':'Show everything'}</button>`:''}`;
  h+=`<div class="end"><button data-a="stop">Stop and clear</button></div>`}
 app.innerHTML=h;sig=cookSig(b,now);beat(now)}
function status(){let t,a='';
 if(Push.on&&Push.ok!==false){t='Alerts on, even when it’s locked';a='<button class="lnk" data-a="test">Test</button>'}
 else if(Push.on){t='Couldn’t reach the alert server. Keep this open.';a='<button class="lnk" data-a="resync">Retry</button>'}
 else if(Push.server&&!Push.blocked){t='Alarms only while this is open';a='<button class="lnk" data-a="push">Turn on alerts</button>'}
 else if(Push.blocked)t='Notifications are off for Roast in your phone’s settings. Keep this open.';
 else{t='Keep this open to hear the alarms';if(Push.ios)a='<button class="lnk" data-a="shortcut">Use iPhone timers</button>'}
 return `<div class="stat"><span>${t}</span>${a}</div>`}
const count=ms=>{const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60,z=n=>String(n).padStart(2,'0');return h>=24?Math.floor(h/24)+'d '+h%24+'h':h?h+'h '+z(m):m+':'+z(s%60)};
function beat(now){const b=B;if(!b)return;const n=b.mo.find(m=>m.left.length&&m.at>now+15e3),c=$('#cd');if(c&&n)c.textContent=count(n.at-now);
 document.querySelectorAll('[data-end]').forEach(e=>{const l=+e.dataset.end-now;e.textContent=l>0?count(l)+' left':'ready'});
 document.querySelectorAll('.pr u').forEach(e=>{const f=+e.dataset.from,t=+e.dataset.to;e.style.width=Math.max(0,Math.min(100,(now-f)/(t-f)*100))+'%'})}
function tick(){if(!S.live)return;const now=Date.now();B=build();
 if(S.view=='cook'&&!sheet.open){if(cookSig(B,now)!=sig)cook();else beat(now)}
 const m=dueOf(B,now).filter(m=>!S.rung[m.id+m.at]&&now-m.at<15*MIN&&m.at-now<=0);
 if(m.length){m.forEach(x=>S.rung[x.id+x.at]=1);save();ring(m.map(R.headline).join('. '));if(S.view=='cook')window.scrollTo(0,0)}}

// ---------- sound, screen, speech ----------
let ac=null,ringer=null,lock=null;
function unlock(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
 try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!='running')ac.resume()}catch(e){}}
function chime(){if(!ac)return;try{if(ac.state!='running')ac.resume();const t=ac.currentTime+.05;[[0,784],[.18,988],[.36,1319],[.9,784],[1.08,988],[1.26,1319]].forEach(([o,f])=>[1,2].forEach(k=>{const g=ac.createGain(),s=ac.createOscillator();s.frequency.value=f*k;g.gain.setValueAtTime(.0001,t+o);g.gain.exponentialRampToValueAtTime(k==1?.7:.2,t+o+.015);g.gain.exponentialRampToValueAtTime(.0001,t+o+.7);s.connect(g).connect(ac.destination);s.start(t+o);s.stop(t+o+.75)}))}catch(e){}}
function ring(text){hush();let n=0;const go=()=>{chime();if(++n>=8)hush()};go();ringer=setInterval(go,5000);try{navigator.vibrate&&navigator.vibrate([300,150,300])}catch(e){}
 if(S.speak&&'speechSynthesis'in window)setTimeout(()=>{try{const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';u.rate=.95;speechSynthesis.speak(u)}catch(e){}},2300)}
function hush(){clearInterval(ringer);ringer=null}
async function wake(){if(!S.live){try{lock&&await lock.release()}catch(e){}lock=null;return}if(lock&&!lock.released)return;try{lock=await navigator.wakeLock.request('screen')}catch(e){lock=null}}

// ---------- alerts for a locked phone ----------
function jobs(){const now=Date.now(),b=build(),out=[],mo=b.mo.filter(m=>m.left.length);
 mo.forEach((m,i)=>{const nx=mo[i+1],l=m.left,t=m.steps[0].tasks?m.steps[0].title:R.headline(m);
  const body=[l.length>2?l.map(s=>s.title).join('. ')+'.':l.length==2?l.map(s=>s.detail?s.title+': '+s.detail:'').filter(Boolean).join('\n'):(l[0].detail||''),nx&&nx.at-m.at<3*36e5?`Next, ${hm(nx.at)}: ${nx.steps[0].tasks?nx.steps[0].title:R.headline(nx)}`:''].filter(Boolean).join('\n');
  if(m.at>now+5e3)out.push({at:m.at,title:t,body,tag:m.id});
  const lead=m.at-5*MIN;if(m.big&&!m.far&&m.id!='serve'&&!m.steps[0].tasks&&lead>now+5e3&&!mo.some(x=>x!==m&&x.at<m.at&&x.at>=lead-MIN))out.push({at:lead,title:'In 5 min: '+t,body:l.length>2?l.map(s=>s.title).join('. ')+'.':'',tag:m.id});
  if(l.some(s=>/\.(in|end)$/.test(s.key)&&s.big)){const a=Math.max(m.at,m.at)+4*MIN;if(a>now+5e3)out.push({at:a,title:'Still to do: '+t,body:'Tick it off in Roast Planner so the timings stay right.',tag:m.id})}});
 return out.sort((a,b)=>a.at-b.at).slice(0,150)}
let syncT=null;
function sync(){if(!S.live||!Push.on)return;clearTimeout(syncT);syncT=setTimeout(async()=>{const was=Push.ok;await Push.send(S.id,jobs());if(was!==Push.ok&&S.view=='cook'&&!sheet.open)cook()},700)}

// ---------- sheets ----------
function show(h){sheet.firstElementChild.innerHTML=h.replace('<h1>','<h1 tabindex="-1" autofocus>');if(!sheet.open)sheet.showModal()}
const close=()=>{if(sheet.open)sheet.close()};
sheet.addEventListener('close',()=>{render()});
sheet.addEventListener('click',e=>{if(e.target===sheet)close()});
function kitSheet(first){const k=S.kit;show(`<h1>${first?'First, your kitchen':'Your kitchen'}</h1>
 <div class="set">Oven<div class="seg"><button data-a="k" data-k="oven" data-v="fan" aria-pressed="${k.oven=='fan'}">Fan</button><button data-a="k" data-k="oven" data-v="conv" aria-pressed="${k.oven!='fan'}">No fan</button></div></div>
 <div class="set">Hob rings<div class="seg">${[3,4,5,6].map(n=>`<button data-a="k" data-k="rings" data-v="${n}" aria-pressed="${k.rings==n}">${n}</button>`).join('')}</div></div>
 <button class="set" data-a="k" data-k="air" aria-pressed="${!!k.air}">Air fryer<span class="sw"></span></button>
 <button class="set" data-a="k" data-k="micro" aria-pressed="${!!k.micro}">Microwave<span class="sw"></span></button>
 <button class="set" data-a="speak" aria-pressed="${!!S.speak}"><span>Read jobs out loud<small>While the app’s open</small></span><span class="sw"></span></button>
 ${!first&&(LS.get(FK)||[]).length?`<h2 style="margin:10px 0 0">Saved menus</h2>${LS.get(FK).map((f,i)=>`<div class="set">${esc(f.name)}<button class="lnk" data-a="unfav" data-k="${i}">Delete</button></div>`).join('')}`:''}
 <button class="go" data-a="close">${first?'That’s it':'Done'}</button>`)}
const pushSheet=()=>Push.ios&&!Push.installed()?show(`<h1>Put Roast on your Home Screen first</h1><p>iPhones only allow alerts from there.</p><ol><li>In Safari, tap Share.</li><li>Tap Add to Home Screen, then Add.</li><li>Open Roast from the new icon and press Start again.</li></ol><button class="go" data-a="close">OK</button>`):
 show(`<h1>Want alerts when your phone’s locked?</h1><p>You’ll get one for each job, saying what to do. Leave the phone in your pocket and get on.</p><button class="go" data-a="allow">Turn on alerts</button><button class="alt" data-a="close">I’ll keep the app open</button>`);
const keepSheet=()=>show(`<h1>Save this menu</h1><input type="text" id="fn" maxlength="30" placeholder="Name it, like Mum’s Sunday" aria-label="Name"><button class="go" data-a="fsave">Save</button>`);
let toastT,back=null;
function toast(t,undo){const e=$('#toast');e.hidden=false;e.firstElementChild.textContent=t;e.lastElementChild.hidden=!undo;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,6500)}
const snap=()=>{back=JSON.stringify({dinner:S.dinner,done:S.done,extra:S.extra})};

// ---------- doing a job ----------
function mark(k,t){S.done[k]=t||Date.now();const b=build(),s=b.list.find(x=>x.key==k||x.tasks&&x.tasks.some(q=>q.key==k));if(s&&s.tasks&&s.tasks.every(q=>S.done[q.key]))S.done[s.key]=Date.now()}
function doJob(k){const b=build(),s=b.list.find(x=>x.key==k),now=Date.now();
 if(S.done[k]){delete S.done[k];if(/^prep\./.test(k))delete S.done.prep;after();return}
 snap();
 if(s&&s.dur&&b.list.some(x=>x.dep==k)&&now-s.at>5*MIN){const nm=(b.pl.dishes.find(d=>d.key==k)||{name:'it'}).name.toLowerCase(),mid=s.at+(now-s.at)/2;
  show(`<h1>When did the ${esc(nm)} go in?</h1><p>The rest of the timings follow from this.</p><button class="go" data-a="went" data-k="${k}" data-v="${s.at}">On time, ${hm(s.at)}</button>${now-s.at>14*MIN?`<button class="go" data-a="went" data-k="${k}" data-v="${mid}">About ${hm(mid)}</button>`:''}<button class="go" data-a="went" data-k="${k}" data-v="${now}">Just now, ${hm(now)}</button>`);return}
 mark(k);after();const e=build().list.find(x=>x.key==k+'.end');
 toast(e?`In at ${hm(now)}. Out at ${hm(e.at)}`:'Done',true)}
function went(k,t){const b0=build(),s=b0.list.find(x=>x.key==k),late=Math.round((t-s.at)/MIN);mark(k,t);after(true);
 if(late>=5){const add=Math.ceil(late/5)*5,to=S.dinner+add*MIN,e=build().list.find(x=>x.key==k+'.end');
  show(`<h1>That’s ${late} min behind. Eat at ${hm(to)}?</h1><p>${e?`${esc((build().pl.dishes.find(d=>d.key==k)||{name:'It'}).name)} will be out at ${hm(e.at)}. `:''}Moving dinner shifts every job you haven’t started.</p><button class="go" data-a="push10" data-v="${add}">Move dinner to ${hm(to)}</button><button class="alt" data-a="close">Leave it at ${hm(S.dinner)}</button>`)}
 else close()}
function after(quiet){save();sync();if(!quiet&&!sheet.open)render()}
function shift(n){S.dinner+=n*MIN;S.time=hm(S.dinner)}

// ---------- events ----------
const A={
 menu(){S.view='menu'},plan(){S.view='plan';S.tab='jobs';open.clear()},back(){S.view='cook'},edit(){S.view='menu'},
 kit(){kitSheet();return 1},close(){close();return 1},
 k(d){const v=d.v;S.kit[d.k]=d.k=='rings'?+v:d.k=='oven'?v:!S.kit[d.k];S.kitSeen=true;save();kitSheet(sheet.querySelector('h1').textContent[0]=='F');return 1},
 speak(){S.speak=!S.speak;save();kitSheet(sheet.querySelector('h1').textContent[0]=='F');return 1},
 unfav(d){const f=LS.get(FK)||[];f.splice(+d.k,1);LS.set(FK,f);kitSheet();return 1},
 pp(d){S.people=Math.max(1,Math.min(20,S.people+ +d.v))},
 meat(d){const m=S.meats[d.k];m.on=!m.on},side(d){S.sides[d.k]=!S.sides[d.k]},
 kg(d){const m=R.meat(d.k),v=S.meats[d.k];v.kg=Math.round(Math.min(m.hi,Math.max(m.lo,kgOf(d.k)+ +d.v))*10)/10},
 dn(d){S.meats[d.k].done=d.v},mt(d){S.meats[d.k][d.v]=!S.meats[d.k][d.v]},opt(d){S.opt[d.k]=d.v},
 pre(d){applyPreset(d.k)},fav(d){adopt((LS.get(FK)||[])[+d.k]);S.got={};toast('Loaded')},
 soon(d){const t=+d.v;S.time=hm(t);S.day=iso(new Date(t))},db(){S.dayBefore=!S.dayBefore},
 tab(d){S.tab=d.k},open(d){open.has(d.k)?open.delete(d.k):open.add(d.k)},got(d){S.got[d.k]=!S.got[d.k]},
 share(){const b=build(),t=`Dinner ${whenTxt(b.dinner)} for ${S.people}\n\n`+(S.tab=='shop'?R.shopping(inputs(b.dinner)).map(([n,q])=>'- '+n+(q?': '+q:'')).join('\n'):b.mo.map(m=>whenTxt(m.at)+'  '+m.steps.map(s=>s.title).join(', ')).join('\n'));
  if(navigator.share)navigator.share({text:t}).catch(()=>{});else Promise.resolve().then(()=>navigator.clipboard.writeText(t)).then(()=>toast('Copied'),()=>toast('Couldn’t copy that here'));return 1},
 keep(){keepSheet();setTimeout(()=>$('#fn')&&$('#fn').focus(),50);return 1},
 fsave(){const n=$('#fn').value.trim()||'My roast',f=LS.get(FK)||[];f.unshift({name:n,people:S.people,meats:S.meats,sides:S.sides,opt:S.opt});LS.set(FK,f.slice(0,20));close();toast('Saved. It’s on the menu screen');return 1},
 start(){const b=build();S.dinner=b.dinner;S.time=hm(b.dinner);S.dayBefore=!!(b.pl.session&&b.pl.session.far);S.live=true;S.view='cook';S.done={};S.extra={};S.rung={};S.prepNow=0;showAll=false;
  // Starting late by choice: anything already past is still shown, so it can be ticked with the real time
  save();wake();render();window.scrollTo(0,0);if(Push.server&&!Push.blocked&&!Push.on&&(Push.able||Push.ios))pushSheet();else sync();return 1},
 do(d){doJob(d.k);return 1},went(d){went(d.k,+d.v);return 1},
 all(){snap();const now=Date.now(),b=build(),js=dueOf(b,now).flatMap(m=>m.steps).filter(s=>!s.tasks&&!s.done);
  js.forEach(s=>{S.done[s.key]=now-s.at<=5*MIN?now:null});const ask=js.filter(s=>S.done[s.key]===null);ask.forEach(s=>{if(s.dur&&b.list.some(x=>x.dep==s.key))delete S.done[s.key];else S.done[s.key]=now});
  after();const q=ask.find(s=>!S.done[s.key]);if(q)doJob(q.key);else toast('All done',true);return 1},
 early(){S.prepNow=Date.now();showAll=false;save();sync();render();window.scrollTo(0,0);return 1},
 more(d){snap();S.extra[d.k]=(S.extra[d.k]||0)+10;shift(10);after();toast(`10 more minutes. Dinner’s now ${hm(S.dinner)}`,true);return 1},
 late(){snap();shift(10);after();toast(`Dinner’s now ${hm(S.dinner)}. What’s already cooking stays put`,true);return 1},
 push10(d){shift(+d.v);save();sync();close();toast(`Dinner’s now ${hm(S.dinner)}`,true);return 1},
 undo(){if(back){Object.assign(S,JSON.parse(back));S.time=hm(S.dinner);back=null;$('#toast').hidden=true;after()}return 1},
 showall(){showAll=!showAll},
 push(){pushSheet();return 1},async allow(){const ok=await Push.ask();close();if(ok){await Push.send(S.id,jobs());toast(Push.ok?'Alerts are on. Tap Test to try one':'Alerts are on, but the server didn’t answer')}render()},
 async test(){const now=Date.now();if(await Push.send(S.id,[{at:now+8000,title:'This is how a job looks',body:'Your roast alerts are working.',tag:'test'},...jobs()]))toast('Lock your phone now. One’s coming in 8 seconds');else toast('Couldn’t reach the alert server');return 1},
 resync(){sync();return 1},
 shortcut(){const now=Date.now(),l=[...new Set(build().mo.filter(m=>m.left.length&&m.at>now+MIN&&m.at-now<864e5).map(m=>Math.round((m.at-now)/MIN)))];location.href='shortcuts://run-shortcut?name=Roast%20Timers&input=text&text='+encodeURIComponent(l.join('\n'));return 1},
 stop(){show(`<h1>Stop and clear this plan?</h1><p>Your ticks and alerts go. The menu stays.</p><button class="go" data-a="finish">Stop</button><button class="alt" data-a="close">Keep cooking</button>`);return 1},
 finish(){Push.stop(S.id);S.live=false;S.view='menu';S.day=null;S.done={};S.extra={};S.rung={};S.prepNow=0;hush();save();wake();close();render();window.scrollTo(0,0);return 1}
};
document.addEventListener('click',e=>{unlock();hush();const b=e.target.closest('[data-a]');if(!b)return;const v=S.view,r=A[b.dataset.a](b.dataset,b);if(r)return;save();if(S.live)sync();render();if(v!=S.view)window.scrollTo(0,0)});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;
 if(d.kg){const m=R.meat(d.kg),kg=+t.value;S.meats[d.kg].kg=kg;t.style.setProperty('--v',(kg-m.lo)/(m.hi-m.lo)*100+'%');$('#kg-'+d.kg).firstChild.data=kg.toFixed(1);$('#fd-'+d.kg).textContent=feeds(m,kg);save();foot()}
 else if(d.min){S.opt[d.min]=t.value;save();foot()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id=='time'){if(!t.value)return;S.time=t.value;if(S.live)S.dinner=stamp(iso(new Date(S.dinner)));save();sync();foot()}
 else if(t.id=='day'){S.day=t.value;if(S.live)S.dinner=stamp(t.value);save();sync();foot()}
 else if(t.dataset.kg||t.dataset.min){save();sync()}});
function render(){document.body.classList.toggle('cook',S.view=='cook');const y=scrollY;if(S.view=='cook'&&S.live)cook();else if(S.view=='plan')planView();else menu();if(scrollY!=y)window.scrollTo(0,y)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible'){wake();if(S.live){tick();sync()}else render()}});
addEventListener('online',sync);
render();wake();setInterval(tick,1000);
Push.init().then(()=>{if(S.live){sync();if(S.view=='cook'&&!sheet.open)cook()}});
if(!S.kitSeen){S.kitSeen=true;save();kitSheet(true)}
})();
