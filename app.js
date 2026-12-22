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
const fresh=()=>({tab:'dinner',chosen:false,time:'14:00',day:null,people:4,meats:meats0(),sides:{},opt:{...R.OPT},kit:{...R.KIT},kitSeen:false,dayBefore:false,live:false,dinner:0,done:{},extra:{},rung:{},got:{},speak:false,id:Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('')});
let S=LS.get(K);
if(!S){S=fresh();const o=LS.get('roastPlanner.v1');
 if(o&&o.meats){adopt(o);S.time=o.time||S.time;S.chosen=true}}
else{const old=S.view;S=Object.assign(fresh(),S);if(old){S.chosen=true;S.tab=S.live?'cook':'dinner';delete S.view}}
S.meats=Object.assign(meats0(),S.meats);S.opt=Object.assign({},R.OPT,S.opt);S.kit=Object.assign({},R.KIT,S.kit);
if(S.live&&Date.now()-S.dinner>8*36e5){S.live=false;S.tab='dinner';S.done={};S.extra={}}
if(S.live)S.tab='cook';else{S.tab='dinner';if(S.day&&S.day<iso(new Date()))S.day=null}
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

// ---------- pieces ----------
const any=()=>R.MEATS.some(m=>S.meats[m.id].on)||R.SIDES.some(s=>S.sides[s.id]);
const ppl=()=>S.people+(S.people==1?' person':' people');
const longDay=t=>{const n=dayName(t),d=new Date(t).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});return n=='today'||n=='tomorrow'?n[0].toUpperCase()+n.slice(1):d};
const onDay=t=>{const n=dayName(t);return n=='today'||n=='tomorrow'?n:'on '+n};
const segs=(k,opts,cur)=>`<div class="seg">${opts.map(([v,l])=>`<button data-a="opt" data-k="${k}" data-v="${v}" aria-pressed="${cur==v}">${l}</button>`).join('')}</div>`;
const minBox=(k,l)=>`<label class="mins"><input type="number" inputmode="numeric" data-min="${k}" value="${esc(S.opt[k])}">${l}</label>`;
const sw=(a,on,l,x='')=>`<button class="chk" data-a="${a}" ${x} aria-pressed="${!!on}"><span class="sw"></span>${l}</button>`;
const kgTxt=kg=>kg+' kg';
function feeds(m,kg){const n=Math.max(1,Math.round(kg*1000/m.pp));return n<S.people?`Only feeds about ${n}. You have ${S.people}.`:`Feeds about ${n}`}
function meatRow(m){const v=S.meats[m.id],kg=kgOf(m.id),pct=(kg-m.lo)/(m.hi-m.lo)*100;
 let h=`<div class="row"><button class="tick" data-a="meat" data-k="${m.id}" aria-pressed="${v.on}"><i>${TICK}</i>${m.name}</button>`;
 if(v.on){h+='<div class="more">';
  if(m.fixed)h+=minBox('nutMins','minutes in the oven. Look on the pack.');
  else h+=`<p>How heavy is it? It’s on the label.</p><div class="kg"><output id="kg-${m.id}">${kg.toFixed(1)}<small>kg</small></output><small id="fd-${m.id}">${feeds(m,kg)}</small></div><div class="sl"><button data-a="kg" data-k="${m.id}" data-v="-0.1" aria-label="Lighter">−</button><input type="range" aria-label="${m.name} weight in kilograms" data-kg="${m.id}" min="${m.lo}" max="${m.hi}" step="0.1" value="${kg}" style="--v:${pct}%"><button data-a="kg" data-k="${m.id}" data-v="0.1" aria-label="Heavier">+</button></div>`;
  if(m.dn&&!v.rolled){h+=`<p>How do you like it?</p><div class="seg">${[['rare','Rare'],['medium','Medium'],['well','Well done']].map(([d,l])=>`<button data-a="dn" data-k="${m.id}" data-v="${d}" aria-pressed="${v.done==d}">${l}</button>`).join('')}</div>`;if(v.done!='well')h+='<small>If anyone’s pregnant, choose well done.</small>'}
  if(m.roll){h+=sw('mt',v.rolled,'It’s rolled, boned or stuffed',`data-k="${m.id}" data-v="rolled"`);if(v.rolled)h+='<small>These have to be cooked right through to be safe, so it’ll be well done.</small>'}
  if(m.crack)h+=sw('mt',v.crackling,'Make crackling',`data-k="${m.id}" data-v="crackling"`);
  if(!m.fixed)h+=sw('mt',v.frozen,'It’s frozen',`data-k="${m.id}" data-v="frozen"`);
  h+='</div>'}
 return h+'</div>'}
function sideRow(s){const on=!!S.sides[s.id],o=S.opt;let x='';
 if(on){const where=()=>S.kit.air?segs(s.id,[['oven','Oven'],['air','Air fryer']],o[s.id]):'';
  if(s.id=='yorkies')x=segs('yorkType',[['home','Homemade'],['frozen','Frozen']],o.yorkType)+(o.yorkType=='frozen'?minBox('yorkMins','minutes. Look on the pack.'):'');
  else if(s.id=='stuffing')x=segs('stuffType',[['fresh','Fresh or packet'],['frozen','Frozen']],o.stuffType)+where()+(o.stuffType=='frozen'?minBox('stuffMins','minutes. Look on the pack.'):'');
  else if(s.id=='pud')x=(S.kit.micro?segs('pudHow',[['steam','Steam'],['micro','Microwave']],o.pudHow):'')+minBox(o.pudHow=='micro'&&S.kit.micro?'pudMicro':'pudMins','minutes. Look on the pack.');
  else if(s.air)x=where()}
 return `<div class="row"><button class="tick" data-a="side" data-k="${s.id}" aria-pressed="${on}"><i>${TICK}</i>${s.name}</button>${x?`<div class="more">${x}</div>`:''}</div>`}
function dayOpts(d){let h='';const n=new Date();n.setHours(12,0,0,0);for(let i=0;i<14;i++){const v=iso(n);h+=`<option value="${v}" ${v==d?'selected':''}>${i==0?'Today':i==1?'Tomorrow':n.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</option>`;n.setDate(n.getDate()+1)}return h}
const IC={dinner:'<path d="M4 3v6a3 3 0 006 0V3M7 3v18M17 21v-7M17 14c-2.5 0-3.5-2-3.5-5.500S15 3 17 3z"/>',shop:'<path d="M3 4h2.500l2.200 11h10.300l2-7.500H6.500"/><circle cx="9" cy="19.500" r="1.300"/><circle cx="17" cy="19.500" r="1.300"/>',cook:'<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 2.500h5"/>'};
const TABS=[['dinner','Dinner'],['shop','Shopping'],['cook','Cook']];
function tabs(){const b=S.live?build():null,due=b&&dueOf(b,Date.now()).length;return `<nav class="tabs">${TABS.map(([k,l])=>`<button data-a="tab" data-k="${k}" ${S.tab==k?'aria-current="page"':''}><span class="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>${k=='cook'&&due&&S.tab!='cook'?'<em></em>':''}</span>${l}</button>`).join('')}</nav>`}
// a job can come up while you're looking at the shopping list
function banner(){if(!S.live||S.tab=='cook')return'';const b=build(),d=dueOf(b,Date.now());return d.length?`<button class="ban" data-a="tab" data-k="cook">Do this now: ${d[0].steps[0].tasks?d[0].steps[0].title:R.headline(d[0])}<b>Show me</b></button>`:''}

// ---------- first visit: one question ----------
function welcome(){const f=LS.get(FK)||[];app.innerHTML=`<div class="wel"><h1>What are you cooking?</h1><p>Pick the closest. You can change anything after.</p>
 <button class="pickbig" data-a="pre" data-k="Sunday roast"><b>Sunday roast</b><span>Beef, roast potatoes, Yorkshires, veg and gravy</span></button>
 <button class="pickbig" data-a="pre" data-k="Christmas dinner"><b>Christmas dinner</b><span>Turkey with all the trimmings</span></button>
 <button class="pickbig" data-a="own"><b>Something else</b><span>Choose the meat and vegetables yourself</span></button>
 ${f.length?`<h2>Dinners you’ve saved</h2>${f.map((x,i)=>`<button class="pickbig" data-a="fav" data-k="${i}"><b>${esc(x.name)}</b><span>For ${x.people||4}</span></button>`).join('')}`:''}</div>`}

// ---------- dinner: everything on one page, tap a line to change it ----------
const names=g=>R.SIDES.filter(s=>s.g==g&&S.sides[s.id]).map(s=>s.name.toLowerCase());
const list=a=>{const t=a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]||'';return t?t[0].toUpperCase()+t.slice(1):''};
const meatTxt=()=>R.MEATS.filter(m=>S.meats[m.id].on).map(m=>m.name+(m.fixed?'':', '+kgTxt(kgOf(m.id)))).join(' and ');
function warn(b){const f=firstOff(b.pl),t=b.dinner-f*MIN;if(!any())return'';
 if(!S.live&&t<Date.now()-5*MIN){const e=Math.ceil((Date.now()+(f+3)*MIN)/(5*MIN))*5*MIN;return `<div class="warn"><p>This dinner takes ${R.hrs(f)}, so there isn’t time for ${hm(b.dinner)}.</p><button data-a="soon" data-v="${e}">Eat at ${whenTxt(e)} instead</button></div>`}
 const th=b.pl.steps.find(s=>/thaw$/.test(s.key)&&!S.done[s.key]&&b.dinner-s.off*MIN<Date.now());
 if(th)return `<div class="warn"><p>Your ${esc(R.meat(th.item).name.toLowerCase())} should have started defrosting ${onDay(b.dinner-th.off*MIN)} at ${hm(b.dinner-th.off*MIN)}. Put it in the fridge now. Don’t cook it while there’s still ice inside.</p></div>`;return''}
const line=(k,l,v,none)=>`<button class="ln" data-a="edit" data-k="${k}"><span>${l}</span><b class="${v?'':'none'}">${v||none}</b><em>Change</em></button>`;
function dinner(){const b=build(),t=b.dinner-firstOff(b.pl)*MIN;
 app.innerHTML=`${banner()}<div class="hd"><h1 class="pg">Your dinner</h1><button class="lnk" data-a="again">Start over</button></div>${warn(b)}
 <div class="lines">${line('when','When',`${longDay(b.dinner)} at ${hm(b.dinner)}`)}${line('ppl','How many',ppl())}${line('meat','Meat',meatTxt(),'None')}${line('Potatoes','Potatoes',list(names('Potatoes')),'None')}${line('Vegetables','Vegetables',list(names('Vegetables')),'None')}${line('Trimmings','Trimmings',list(names('Trimmings')),'None')}${line('After','Pudding',list(names('After')),'None')}${line('kit','Your kitchen',list([S.kit.oven=='fan'?'fan oven':'oven without a fan',S.kit.rings+' hob rings',S.kit.air&&'air fryer',S.kit.micro&&'microwave'].filter(Boolean)))}</div>
 <div class="two"><button data-a="keep">Save this dinner</button></div>
 ${S.live?'':`<div class="cta"><button class="go" data-a="tab" data-k="cook" ${any()?'':'disabled'}>Next: see what to do and when</button></div>`}`}
const Q={when:'When are you eating?',ppl:'How many people?',meat:'Which meat?',Potatoes:'Which potatoes?',Vegetables:'Which vegetables?',Trimmings:'Which trimmings?',After:'Pudding?',kit:'What’s in your kitchen?'};
let editing=null;
function editSheet(k){editing=k;const top=sheet.open?sheet.scrollTop:0;let h='';
 if(k=='when'){const d=dinnerAt();h=`<div class="fld"><label for="day">Day</label><div class="pick"><select id="day">${dayOpts(iso(new Date(d)))}</select>${CHEV}</div></div><div class="fld"><label for="time">Time you want to sit down</label><div class="tm"><button data-a="nud" data-v="-15" aria-label="15 minutes earlier">−</button><input type="time" id="time" value="${hm(d)}"><button data-a="nud" data-v="15" aria-label="15 minutes later">+</button></div></div>`}
 if(k=='ppl')h=`<div class="tm"><button data-a="pp" data-v="-1" aria-label="Fewer people">−</button><output>${S.people}</output><button data-a="pp" data-v="1" aria-label="More people">+</button></div>`;
 if(k=='meat')h=R.MEATS.map(meatRow).join('');
 if(R.SIDES.some(s=>s.g==k))h=R.SIDES.filter(s=>s.g==k).map(sideRow).join('');
 if(k=='kit'){const c=S.kit;h=`<div class="fld"><label>Is it a fan oven?</label><div class="seg"><button data-a="k" data-k="oven" data-v="fan" aria-pressed="${c.oven=='fan'}">Yes</button><button data-a="k" data-k="oven" data-v="conv" aria-pressed="${c.oven!='fan'}">No</button></div></div><div class="fld"><label>How many rings on the hob?</label><div class="seg">${[3,4,5,6].map(n=>`<button data-a="k" data-k="rings" data-v="${n}" aria-pressed="${c.rings==n}">${n}</button>`).join('')}</div></div><div>${sw('k',c.air,'I have an air fryer','data-k="air"')}${sw('k',c.micro,'I have a microwave','data-k="micro"')}${sw('speak',S.speak,'Read the jobs out loud while I cook')}</div>`}
 show(`<h1>${Q[k]}</h1>${h}<div class="stick"><button class="go" data-a="close">Done</button></div>`,k=='meat'||R.SIDES.some(s=>s.g==k)?'full':'');sheet.scrollTop=top}

// ---------- shopping ----------
function shop(){const b=build(),l=R.shopping(inputs(b.dinner));app.innerHTML=`${banner()}<h1 class="pg">Shopping list</h1><p class="sub">For ${ppl()}. Tap things off as you get them.</p>
 ${l.length?l.map(([n,q])=>`<button class="sh" data-a="got" data-k="${esc(n)}" aria-pressed="${!!S.got[n]}"><i>${TICK}</i><span>${esc(n)}</span><em>${q}</em></button>`).join('')+'<p class="sub" style="margin-top:14px">No amount means you may already have it in the cupboard.</p><div class="two"><button data-a="share">Send this list to someone</button></div>':'<p>Choose your dinner first and the list fills itself in.</p>'}`}

// ---------- cook ----------
let B=null,sig='';
const dueOf=(b,now)=>b.mo.filter(m=>m.left.length&&m.at<=now+15e3);
const onNow=b=>b.pl.steps.filter(s=>s.dur&&S.done[s.key]&&b.list.some(e=>e.key==s.key+'.end'&&!e.done));
function cookSig(b,now){return JSON.stringify([dueOf(b,now).map(m=>m.id),b.list.filter(s=>s.done).map(s=>s.key),b.list.filter(s=>s.tasks).map(s=>s.tasks.filter(t=>t.done).length),b.dinner,b.list.length,S.extra,Push.on,Push.ok,Push.server,onNow(b).map(s=>s.key),S.tab])}
const jobBtn=(k,title,detail,done)=>`<button class="job" data-a="do" data-k="${k}" aria-pressed="${!!done}"><i>${BIGT}</i><span><b>${title}</b>${detail&&!done?`<span>${detail}</span>`:''}</span></button>`;
const mTitle=m=>m.steps[0].tasks?m.steps[0].title:null;
function jobRow(m,now,dn){const other=day0(m.at)-day0(dn)!=0||day0(m.at)-day0(now)!=0;const l=m.left.length?m.left:m.steps;return `<button class="jr" data-a="job" data-k="${m.id}"><time>${hm(m.at)}${other?`<small>${new Date(m.at).toLocaleDateString('en-GB',{weekday:'short'})}</small>`:''}</time><span>${l.map(s=>`<b>${s.title}</b>`).join('')}${m.steps[0].tasks?`<small>${m.steps[0].detail}</small>`:''}</span>${CHEVR}</button>`}
const CHEVR='<svg class="cv" width="9" height="16" viewBox="0 0 9 16"><path d="M1.500 1.500L8 8l-6.500 6.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function chart(pl,dn){const ds=pl.dishes.filter(d=>d.from>0);if(ds.length<2)return'';const a=Math.max(...ds.map(d=>d.from)),x=o=>(1-Math.max(0,Math.min(a,o))/a)*100;
 let ax='',t=new Date(dn-a*MIN);t.setMinutes(0,0,0);const step=a>300?2:1;for(t=t.getTime()+36e5;t<dn;t+=36e5*step){const p=x((dn-t)/MIN);if(p<84&&p>4)ax+=`<span class="n" style="left:${p}%">${hm(t)}</span>`}
 return `<details class="ch"><summary>See it as a chart</summary><div class="gantt" role="img" aria-label="Each dish as a bar, all ending at ${hm(dn)}"><div class="ax">${ax}<span class="n" style="left:100%">${hm(dn)}</span></div>${ds.map(d=>`<div class="g"><span>${d.name.replace('Christmas pudding','Pudding').replace('Honey-roast','Honey')}</span><div>${d.rest?`<u class="rest" style="left:${x(d.to)}%;right:${100-x(5)}%"></u>`:''}<u class="${d.app.replace(' ','')}" style="left:${x(d.from)}%;right:${100-x(d.to)}%"></u></div></div>`).join('')}</div>
 <div class="key">${[['Oven','var(--rim)'],['Hob','var(--must)'],['Air fryer','light-dark(#7fa0f5,#4263c9)'],['Microwave','var(--soft)']].filter(([n])=>ds.some(d=>d.app==n)).map(([n,c])=>`<span><i style="background:${c}"></i>${n}</span>`).join('')}${ds.some(d=>d.rest)?'<span><i style="background:repeating-linear-gradient(115deg,var(--line) 0 3px,transparent 3px 6px)"></i>Resting</span>':''}</div></details>`}
function notes(b){const future=day0(b.dinner)-day0(Date.now())>0;return b.pl.notes.filter(n=>!n.act||future).map(n=>`<div class="note"><p>${n.x}</p>${n.act?`<button data-a="db">Do it ${dayName(b.dinner-864e5)=='today'?'tonight':dayName(b.dinner-864e5)+' evening'} instead</button>`:''}</div>`).join('')+(S.dayBefore&&b.pl.session&&b.pl.session.far?'<div class="note"><p>The prep is set for the evening before.</p><button data-a="db">Do it on the day instead</button></div>':'')}
function ready(){const b=B=build(),now=Date.now(),t=b.mo.length?b.mo[0].at:0,soon=t-now<90*MIN;
 if(!any()){app.innerHTML='<h1 class="pg">What to do and when</h1><p>Choose your dinner first. Then every job shows up here with a time.</p><div class="two"><button data-a="tab" data-k="dinner">Choose dinner</button></div>';return}
 app.innerHTML=`<h1 class="pg">What to do and when</h1>${warn(b)}<p class="lead">Dinner’s at <b>${hm(b.dinner)} ${dayName(b.dinner)}</b>. Your first job is at <b>${hm(t)} ${dayName(t)}</b>.</p>${notes(b)}
 <h2>Your jobs. Tap one to see how.</h2>${b.mo.map(m=>jobRow(m,now,b.dinner)).join('')}${chart(b.pl,b.dinner)}
 <div class="cta"><button class="go" data-a="start">${soon?'Start cooking':'Start the countdown'}</button><p>${soon?'It’ll tell you what to do, one job at a time.':`It’ll count down to your first job ${onDay(t)}.`}</p></div>`}
function cook(){if(!S.live){ready();return}const now=Date.now();B=build();const b=B,due=dueOf(b,now),next=b.mo.find(m=>m.left.length&&m.at>now+15e3),left=b.list.filter(s=>!s.done).length;
 let h;const top=`<p class="din">Dinner at ${hm(b.dinner)}${dayName(b.dinner)=='today'?'':' '+onDay(b.dinner)}</p>`;
 if(!left)h=`<div class="now">${top}<div class="cd" style="font-size:88px">Done</div><h1>Enjoy it.</h1><p class="u" style="margin-top:10px">Cool the leftovers and get them in the fridge within two hours. Eat them within two days.</p></div><div class="two"><button data-a="keep">Save this dinner</button><button data-a="finish">Finish</button></div>`;
 else{
  if(due.length){const st=due.flatMap(m=>m.steps),jobs=st.filter(s=>!s.tasks),prep=st.filter(s=>s.tasks&&!s.done),undone=jobs.filter(s=>!s.done);
   const late=Math.max(0,...undone.map(s=>Math.floor((now-s.at)/MIN)));
   h=`<div class="now due">${top}${undone.length||!prep.length?`<h2 class="lbl">${due.some(m=>m.dish)?'Get everything out and onto the table':'Do this now'}${late>=3?`<em>${late} min ago</em>`:''}</h2><p class="hint">Tap the circle when it’s done.</p>
   ${jobs.map(s=>jobBtn(s.key,s.title,s.detail,s.done)+(s.out&&s.safe&&!s.done?`<button class="need" data-a="more" data-k="${s.item}">Not cooked yet? Give it 10 more minutes</button>`:'')).join('')}${undone.length>1&&!undone.some(s=>s.out&&s.safe)?'<button class="all" data-a="all">All of these are done</button>':''}`:''}
   ${prep.map(s=>`<h2 class="lbl" ${undone.length?'style="margin-top:26px"':''}>${undone.length?'Then carry on with the prep':'Get everything ready'}<em>Aim to finish by ${hm(s.at+s.work*MIN)}</em></h2>${undone.length?'':'<p class="hint">Work down the list. Tap the circle when each one’s done.</p>'}${s.tasks.map(t=>jobBtn(t.key,t.title,t.detail+` <span class="mn">About ${t.work} min</span>`,t.done)).join('')}`).join('')}</div>`}
  else h=`<div class="now">${top}<p class="u">${b.list.some(s=>s.done)?'Nothing to do for':'First job in'}</p><div class="cd" id="cd"></div><p class="u">Next, at ${hm(next.at)}${dayName(next.at)=='today'?'':' '+dayName(next.at)}</p><h1>${mTitle(next)||R.headline(next)}</h1></div>`;
  if(b.list.some(s=>s.done)||due.length||next.at-now<60*MIN)h+=`<button class="late" data-a="late"><b>Running late?</b><span>Move dinner back</span></button>`+status();
  const on=onNow(b);if(on.length)h+=`<h2>Cooking now</h2>${on.map(s=>{const e=b.list.find(x=>x.key==s.key+'.end');return `<div class="on"><div><span>${b.pl.dishes.find(d=>d.key==s.key).name}</span><span data-end="${e.at}"></span></div><div class="pr"><u data-from="${S.done[s.key]}" data-to="${e.at}"></u></div></div>`}).join('')}`;
  const up=b.mo.filter(m=>m.left.length&&m.at>now+15e3);
  if(up.length)h+=`<h2>Still to come. Tap one to see how.</h2>${up.map(m=>jobRow(m,now,b.dinner)).join('')}`;
  const did=b.list.filter(s=>s.done);if(did.length)h+=`<details class="ch"><summary>Done so far (${did.length})</summary>${did.map(s=>`<div class="dn"><span>${s.title}</span>${s.tasks?'':`<button class="lnk" data-a="do" data-k="${s.key}">Not done</button>`}</div>`).join('')}</details>`;
  h+=`<div class="two"><button data-a="stop">Stop cooking</button></div>`}
 const op=[...app.querySelectorAll('details')].map(d=>d.open);app.innerHTML=h;app.querySelectorAll('details').forEach((d,i)=>d.open=!!op[i]);sig=cookSig(b,now);beat(now)}
function status(){let t,a='';
 if(Push.on&&Push.ok!==false){t='<b>Alerts are on.</b> You can lock your phone.';a='<button class="lnk" data-a="test">Try one</button>'}
 else if(Push.on){t='<b>Alerts aren’t getting through.</b> Keep this page open.';a='<button class="lnk" data-a="resync">Try again</button>'}
 else if(Push.server&&!Push.blocked){t='<b>Keep this page open</b> or you won’t hear the alarms.';a='<button class="lnk" data-a="push">Fix that</button>'}
 else if(Push.blocked)t='<b>Keep this page open.</b> Notifications are switched off for Roast in your phone’s settings.';
 else{t='<b>Keep this page open</b> to hear the alarms.';if(Push.ios)a='<button class="lnk" data-a="shortcut">Use iPhone timers</button>'}
 return `<div class="stat"><span>${t}</span>${a}</div>`}
function jobSheet(id){const b=build(),m=b.mo.find(x=>x.id==id);if(!m)return;const l=m.steps,live=S.live;
 show(`<p class="din">${hm(m.at)}${dayName(m.at)=='today'?'':' '+dayName(m.at)}</p>${l.map(s=>`<div class="how"><h1>${s.title}</h1>${s.detail?`<p>${s.detail}</p>`:''}${s.tasks?s.tasks.map(t=>`<div class="tk"><b>${t.title}</b><p>${t.detail} <span class="mn">About ${t.work} min</span></p></div>`).join(''):''}${live&&!s.done&&!s.tasks?`<button class="alt" data-a="doearly" data-k="${s.key}">I’ve already done this</button>`:''}${live&&s.tasks&&!s.done?'<button class="alt" data-a="early">Start this now</button>':''}</div>`).join('')}<button class="go" data-a="close">OK</button>`)}
const count=ms=>{const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60,z=n=>String(n).padStart(2,'0');return h>=24?Math.floor(h/24)+' day'+(h>=48?'s':''):h?h+'h '+z(m)+'m':m+':'+z(s%60)};
const leftTxt=ms=>{const m=Math.ceil(ms/MIN);return m<=0?'ready now':R.hrs(m)+' left'};
function beat(now){const b=B;if(!b)return;const n=b.mo.find(m=>m.left.length&&m.at>now+15e3),c=$('#cd');if(c&&n)c.textContent=count(n.at-now);
 document.querySelectorAll('[data-end]').forEach(e=>e.textContent=leftTxt(+e.dataset.end-now));
 document.querySelectorAll('.pr u').forEach(e=>{const f=+e.dataset.from,t=+e.dataset.to;e.style.width=Math.max(0,Math.min(100,(now-f)/(t-f)*100))+'%'})}
function tick(){if(!S.live)return;const now=Date.now();B=build();
 if(!sheet.open){if(cookSig(B,now)!=sig){sig=cookSig(B,now);render()}else beat(now)}
 const m=dueOf(B,now).filter(m=>!S.rung[m.id+m.at]&&now-m.at<15*MIN&&m.at-now<=0);
 if(m.length){m.forEach(x=>S.rung[x.id+x.at]=1);save();ring(m.map(R.headline).join('. '));if(S.tab=='cook')window.scrollTo(0,0)}}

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
function sync(){if(!S.live||!Push.on)return;clearTimeout(syncT);syncT=setTimeout(async()=>{const was=Push.ok;await Push.send(S.id,jobs());if(was!==Push.ok&&S.tab=='cook'&&!sheet.open)cook()},700)}

// ---------- sheets ----------
let focusBack=null;
function show(h,c=''){sheet.className=c;sheet.firstElementChild.innerHTML=h.replace('<h1>','<h1 tabindex="-1" autofocus>');if(!sheet.open){lock1();sheet.showModal();sheet.scrollTop=0}}
// iPhones scroll the page behind a sheet unless the page is pinned in place
let pinned=null;
function lock1(){if(pinned!=null)return;pinned=scrollY;Object.assign(document.body.style,{position:'fixed',top:-pinned+'px',left:0,right:0})}
function unlock1(){if(pinned==null)return;const y=pinned;pinned=null;Object.assign(document.body.style,{position:'',top:'',left:'',right:''});window.scrollTo(0,y)}
const close=()=>{if(sheet.open)sheet.close();unlock1()};
sheet.addEventListener('close',()=>{editing=null;unlock1();render()});
sheet.addEventListener('click',e=>{if(e.target===sheet)close()});
const pushSheet=()=>Push.ios&&!Push.installed()?show(`<h1>To get alerts, add Roast to your Home Screen</h1><p>iPhones only allow alerts from there. It takes a minute.</p><ol><li>In Safari, tap the Share button.</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Roast from the new icon.</li></ol><button class="go" data-a="close">OK</button>`):
 show(`<h1>Shall I alert you when there’s a job to do?</h1><p>Then you can lock your phone and put it down. When your phone asks, tap Allow.</p><button class="go" data-a="allow">Yes, alert me</button><button class="alt" data-a="close">No, I’ll keep this page open</button>`);
const lateSheet=()=>show(`<h1>How much longer do you need?</h1><p>Anything already cooking still comes out on time. Everything else moves back.</p>${[10,20,30].map(n=>`<button class="go" data-a="push10" data-v="${n}">${n} minutes. Eat at ${hm(S.dinner+n*MIN)}</button>`).join('')}<button class="alt" data-a="close">Leave it as it is</button>`);
let toastT,back=null;
function toast(t,undo){const e=$('#toast');e.hidden=false;e.firstElementChild.textContent=t;e.lastElementChild.hidden=!undo;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,6500)}
const snap=()=>{back=JSON.stringify({dinner:S.dinner,done:S.done,extra:S.extra})};

// ---------- doing a job ----------
function mark(k,t){S.done[k]=t||Date.now();const b=build(),s=b.list.find(x=>x.key==k||x.tasks&&x.tasks.some(q=>q.key==k));if(s&&s.tasks&&s.tasks.every(q=>S.done[q.key]))S.done[s.key]=Date.now()}
function doJob(k){const b=build(),s=b.list.find(x=>x.key==k),now=Date.now();
 if(S.done[k]){delete S.done[k];if(/^prep\./.test(k))delete S.done.prep;after();return}
 snap();
 if(s&&s.dur&&b.list.some(x=>x.dep==k)&&now-s.at>5*MIN){const nm=(b.pl.dishes.find(d=>d.key==k)||{name:'it'}).name.toLowerCase(),mid=s.at+(now-s.at)/2;
  show(`<h1>What time did the ${esc(nm)} go in?</h1><p>So it gets its full cooking time.</p><button class="go" data-a="went" data-k="${k}" data-v="${s.at}">On time, at ${hm(s.at)}</button>${now-s.at>14*MIN?`<button class="go" data-a="went" data-k="${k}" data-v="${mid}">About ${hm(mid)}</button>`:''}<button class="go" data-a="went" data-k="${k}" data-v="${now}">Just now, at ${hm(now)}</button>`);return}
 mark(k);after();const e=build().list.find(x=>x.key==k+'.end');
 toast(e?`In at ${hm(now)}. Comes out at ${hm(e.at)}`:'Done',true)}
function went(k,t){const s=build().list.find(x=>x.key==k),late=Math.round((t-s.at)/MIN);mark(k,t);after(true);
 if(late>=5){const add=Math.ceil(late/5)*5,to=S.dinner+add*MIN,b=build(),e=b.list.find(x=>x.key==k+'.end');
  show(`<h1>That’s ${late} minutes late. Eat at ${hm(to)}?</h1><p>${e?`${esc((b.pl.dishes.find(d=>d.key==k)||{name:'It'}).name)} will now come out at ${hm(e.at)}. `:''}If you move dinner, everything else moves with it.</p><button class="go" data-a="push10" data-v="${add}">Yes, eat at ${hm(to)}</button><button class="alt" data-a="close">No, keep it at ${hm(S.dinner)}</button>`)}
 else close()}
function after(quiet){save();sync();if(!quiet&&!sheet.open)render()}
function shift(n){S.dinner+=n*MIN;S.time=hm(S.dinner)}
function setDinner(t){S.time=hm(t);if(S.live)S.dinner=t;else S.day=iso(new Date(t))}

// ---------- events ----------
const again=()=>{save();if(S.live)sync();if(editing)editSheet(editing);else render();return 1};
const A={
 tab(d){S.tab=d.k;close()},edit(d){editSheet(d.k);return 1},close(){close();return 1},job(d){jobSheet(d.k);return 1},
 k(d){S.kit[d.k]=d.k=='rings'?+d.v:d.k=='oven'?d.v:!S.kit[d.k];return again()},speak(){S.speak=!S.speak;return again()},
 pp(d){S.people=Math.max(1,Math.min(20,S.people+ +d.v));return again()},
 nud(d){const t=dinnerAt()+ +d.v*MIN;if(t>Date.now())setDinner(Math.round(t/(5*MIN))*5*MIN);return again()},
 meat(d){const m=S.meats[d.k];m.on=!m.on;return again()},side(d){S.sides[d.k]=!S.sides[d.k];return again()},
 kg(d){const m=R.meat(d.k),v=S.meats[d.k];v.kg=Math.round(Math.min(m.hi,Math.max(m.lo,kgOf(d.k)+ +d.v))*10)/10;return again()},
 dn(d){S.meats[d.k].done=d.v;return again()},mt(d){S.meats[d.k][d.v]=!S.meats[d.k][d.v];return again()},opt(d){S.opt[d.k]=d.v;return again()},
 pre(d){applyPreset(d.k);S.chosen=true;S.tab='dinner';if(d.k[0]=='C'){const y=new Date().getFullYear(),x=new Date(y,11,25,14);if(x>Date.now()&&x-Date.now()<13*864e5)S.day=iso(x)}},
 own(){S.meats=meats0();S.sides={};S.chosen=true;S.tab='dinner';save();render();editSheet('meat');return 1},
 fav(d){adopt((LS.get(FK)||[])[+d.k]);S.got={};S.chosen=true;S.tab='dinner'},again(){show(`<h1>Start over?</h1><p>${S.live?'This stops cooking, turns off the alerts and':'This'} clears your dinner and shopping list. Dinners you’ve saved are kept.</p><button class="go" data-a="wipe">Yes, start over</button><button class="alt" data-a="close">Cancel</button>`);return 1},
 wipe(){if(S.live)Push.stop(S.id);const k={kit:S.kit,speak:S.speak,id:S.id};S=Object.assign(fresh(),k);hush();save();wake();close();render();window.scrollTo(0,0);return 1},
 soon(d){setDinner(+d.v)},db(){S.dayBefore=!S.dayBefore},got(d){S.got[d.k]=!S.got[d.k]},
 share(){const b=build(),t=`Shopping for dinner, ${ppl()}\n`+R.shopping(inputs(b.dinner)).filter(([n])=>!S.got[n]).map(([n,q])=>'- '+n+(q?': '+q:'')).join('\n');
  const byHand=()=>{show(`<h1>Copy your list</h1><p>Then paste it into a message.</p><textarea id="lt" readonly rows="9">${esc(t)}</textarea><button class="go" data-a="copy">Copy the list</button><button class="alt" data-a="close">Close</button>`)};
  if(navigator.share)navigator.share({text:t}).catch(e=>{if(e.name!='AbortError')byHand()});else byHand();return 1},
 copy(){const x=$('#lt');x.focus();x.select();x.setSelectionRange(0,99999);let ok=false;try{ok=document.execCommand('copy')}catch(e){}
  const yes=()=>{close();toast('Copied. Now paste it into a message')};if(ok)yes();else Promise.resolve().then(()=>navigator.clipboard.writeText(x.value)).then(yes,()=>toast('Hold your finger on the list, then tap Copy'));return 1},
 keep(){show(`<h1>Give this dinner a name</h1><input type="text" id="fn" maxlength="30" placeholder="Like Mum’s Sunday roast" aria-label="Name"><button class="go" data-a="fsave">Save</button>${(LS.get(FK)||[]).length?`<h2>Already saved</h2>${LS.get(FK).map((f,i)=>`<div class="dn"><span>${esc(f.name)}</span><button class="lnk" data-a="unfav" data-k="${i}">Delete</button></div>`).join('')}`:''}`);return 1},
 unfav(d){const f=LS.get(FK)||[];f.splice(+d.k,1);LS.set(FK,f);return A.keep()},
 fsave(){const n=$('#fn').value.trim()||'My roast',f=LS.get(FK)||[];f.unshift({name:n,people:S.people,meats:S.meats,sides:S.sides,opt:S.opt});LS.set(FK,f.slice(0,20));close();toast('Saved. You’ll see it when you start over');return 1},
 start(){const b=build();S.dinner=b.dinner;S.time=hm(b.dinner);S.dayBefore=!!(b.pl.session&&b.pl.session.far);S.live=true;S.tab='cook';S.done={};S.extra={};S.rung={};S.prepNow=0;
  save();wake();render();window.scrollTo(0,0);if(Push.server&&!Push.blocked&&!Push.on&&(Push.able||Push.ios))pushSheet();else sync();return 1},
 do(d){doJob(d.k);return 1},doearly(d){close();doJob(d.k);return 1},went(d){went(d.k,+d.v);return 1},
 all(){snap();const now=Date.now(),b=build(),js=dueOf(b,now).flatMap(m=>m.steps).filter(s=>!s.tasks&&!s.done);let q=null;
  js.forEach(s=>{if(now-s.at>5*MIN&&s.dur&&b.list.some(x=>x.dep==s.key))q=q||s.key;else S.done[s.key]=now});after();if(q)doJob(q);else toast('Done',true);return 1},
 early(){S.prepNow=Date.now();save();sync();close();window.scrollTo(0,0);return 1},
 more(d){snap();S.extra[d.k]=(S.extra[d.k]||0)+10;shift(10);after();toast(`10 more minutes. Dinner’s now at ${hm(S.dinner)}`,true);return 1},
 late(){lateSheet();return 1},
 push10(d){snap();shift(+d.v);save();sync();close();toast(`Dinner’s now at ${hm(S.dinner)}`,true);return 1},
 undo(){if(back){Object.assign(S,JSON.parse(back));S.time=hm(S.dinner);back=null;$('#toast').hidden=true;after()}return 1},
 push(){pushSheet();return 1},async allow(){const ok=await Push.ask();if(ok)await Push.send(S.id,jobs());close();if(ok)toast(Push.ok?'Alerts are on':'Alerts aren’t getting through yet')},
 async test(){const now=Date.now();if(await Push.send(S.id,[{at:now+8000,title:'This is what an alert looks like',body:'It’s working. You can put your phone down.',tag:'test'},...jobs()]))toast('Lock your phone now. An alert’s coming in 8 seconds');else toast('That didn’t get through. Keep this page open');return 1},
 resync(){sync();return 1},
 shortcut(){const now=Date.now(),l=[...new Set(build().mo.filter(m=>m.left.length&&m.at>now+MIN&&m.at-now<864e5).map(m=>Math.round((m.at-now)/MIN)))];location.href='shortcuts://run-shortcut?name=Roast%20Timers&input=text&text='+encodeURIComponent(l.join('\n'));return 1},
 stop(){show(`<h1>Stop cooking?</h1><p>This clears what you’ve ticked off and turns off the alerts. Your dinner stays as you chose it.</p><button class="go" data-a="finish">Yes, stop</button><button class="alt" data-a="close">No, carry on</button>`);return 1},
 finish(){Push.stop(S.id);S.live=false;S.tab='dinner';S.day=null;S.done={};S.extra={};S.rung={};S.prepNow=0;hush();save();wake();close();render();window.scrollTo(0,0);return 1}
};
document.addEventListener('click',e=>{unlock();hush();const b=e.target.closest('[data-a]');if(!b)return;const v=S.tab+S.chosen,r=A[b.dataset.a](b.dataset,b);if(r)return;save();if(S.live)sync();render();if(v!=S.tab+S.chosen)window.scrollTo(0,0)});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;
 if(d.kg){const m=R.meat(d.kg),kg=+t.value;S.meats[d.kg].kg=kg;t.style.setProperty('--v',(kg-m.lo)/(m.hi-m.lo)*100+'%');$('#kg-'+d.kg).firstChild.data=kg.toFixed(1);$('#fd-'+d.kg).textContent=feeds(m,kg);save()}
 else if(d.min){S.opt[d.min]=t.value;save()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id=='time'||t.id=='day'){const tm=$('#time').value||S.time,d=$('#day').value;S.time=tm;const x=stamp(d);if(S.live)S.dinner=x;else S.day=d;save();sync()}
 else if(t.dataset.kg||t.dataset.min){save();sync()}});
function render(){const y=scrollY;if(!S.chosen&&!S.live){document.body.className='first';$('#tabs').innerHTML='';welcome()}
 else{document.body.className=S.tab+(S.live?' live':'');$('#tabs').innerHTML=tabs();if(S.tab=='cook')cook();else if(S.tab=='shop')shop();else dinner();if(S.live&&S.tab!='cook'){B=build();sig=cookSig(B,Date.now())}}
 if(scrollY!=y)window.scrollTo(0,y)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible'){wake();if(S.live){tick();sync()}else if(!sheet.open)render()}});
addEventListener('online',sync);
save();render();wake();setInterval(tick,1000);
Push.init().then(()=>{if(S.live){sync();if(!sheet.open)render()}});
})();
