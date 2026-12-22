(function(){
const R=Roast,MIN=R.MIN,$=s=>document.querySelector(s),app=$('#app'),sheet=$('#sheet');
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const K='roast.v3',FK='roastPlanner.favs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const hm=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};
const dayName=t=>{const n=Math.round((day0(t)-day0(Date.now()))/864e5);return n==0?'today':n==1?'tomorrow':n==-1?'yesterday':new Date(t).toLocaleDateString('en-GB',{weekday:'long'})};
const whenTxt=t=>(day0(t)-day0(Date.now())==0?'':(d=>d=='tomorrow'?'tomorrow ':new Date(t).toLocaleDateString('en-GB',{weekday:'short'})+' ')(dayName(t)))+hm(t);
const I=(n,s=20,w=2)=>`<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" stroke-width="${w}" aria-hidden="true">${ICONS[n]}</svg>`;
const set=(...a)=>Object.fromEntries(a.map(x=>[x,true]));
const PRE={'Sunday roast':{people:4,meats:['beef'],sides:set('roast','parsnips','carrots','broccoli','yorkies','gravy')},
 'Christmas dinner':{people:8,meats:['turkey'],sides:set('roast','parsnips','honeycarrots','sprouts','cabbage','stuffing','pigs','gravy','bread','cran','pud')}};

// ---------- state ----------
const meats0=()=>Object.fromEntries(R.MEATS.map(m=>[m.id,{on:false,kg:null,done:'medium',crackling:true}]));
const fresh=()=>({tab:'dinner',chosen:false,time:'14:00',day:null,people:4,meats:meats0(),sides:{},opt:{...R.OPT},kit:{...R.KIT},kitSeen:false,dayBefore:false,live:false,dinner:0,done:{},extra:{},rung:{},got:{},speak:false,name:'',mine:[],extras:[],skip:[],wait:null,id:Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('')});
let S=LS.get(K);
// bring the dinner over once from the older version
{const v=LS.get('roast.v2');if(v&&v.meats&&v.chosen!==false&&!v.moved){const on=v.live&&v.dinner>Date.now()-4*36e5;
 if(!S||(on&&!S.live)){S={...v,mine:S&&S.mine||[],extras:S&&S.extras||[],tab:on?'cook':'dinner',live:!!on};if(!on)Object.assign(S,{done:{},extra:{},rung:{}})}
 LS.set('roast.v2',{...v,moved:true})}}
if(!S){S=fresh();const o=LS.get('roastPlanner.v1');
 if(o&&o.meats){adopt(o);S.time=o.time||S.time;S.chosen=true}}
else{const old=S.view;S=Object.assign(fresh(),S);if(old){S.chosen=true;S.tab=S.live?'cook':'dinner';delete S.view}}
S.meats=Object.assign(meats0(),S.meats);S.opt=Object.assign({},R.OPT,S.opt);S.kit=Object.assign({},R.KIT,S.kit);
if(S.live&&Date.now()-S.dinner>8*36e5){S.live=false;S.tab='dinner';S.done={};S.extra={}}
if(S.live)S.tab='cook';else{S.tab='dinner';if(S.day&&S.day<iso(new Date()))S.day=null}
const save=()=>LS.set(K,S);
function adopt(x){S.name=x.name||'';S.mine=(x.mine||[]).map(m=>({...m})).concat(S.mine.filter(m=>!(x.mine||[]).some(n=>n.id==m.id)).map(m=>({...m,on:false})));S.people=x.people||4;S.sides={...x.sides};S.opt={...R.OPT,...x.opt};S.meats=meats0();for(const k in x.meats||{})if(S.meats[k]){const v=x.meats[k];S.meats[k]={...S.meats[k],...v,on:!!v.on,kg:parseFloat(v.kg)>0?parseFloat(v.kg):null,frozen:!!v.frozen}}}
function applyPreset(n){const p=PRE[n];S.people=p.people;S.sides={...p.sides};S.meats=meats0();p.meats.forEach(m=>S.meats[m]={...S.meats[m],on:true,kg:null});S.got={};S.name=n;S.mine.forEach(x=>x.on=false)}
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
const mineIn=g=>S.mine.filter(x=>x.g==g),onMine=g=>S.mine.filter(x=>x.on&&(!g||x.g==g));
const any=()=>R.MEATS.some(m=>S.meats[m.id].on)||R.SIDES.some(s=>S.sides[s.id])||onMine().length>0;
const ppl=()=>S.people+(S.people==1?' person':' people');
const onDay=t=>{const n=dayName(t);return n=='today'||n=='tomorrow'?n:'on '+n};
const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
const GO=()=>I('chevron-right',17,2.6);
const tile=(c,n)=>`<i class="tile" style="background:${c}">${I(n,18)}</i>`;
const seg=(a,x,opts,cur)=>`<div class="r"><div class="seg">${opts.map(([v,l])=>`<button data-a="${a}" ${x} data-v="${v}" aria-pressed="${cur==v}">${l}</button>`).join('')}</div></div>`;
const swr=(a,x,on,l,sub='')=>`<label class="r"><span class="l">${l}${sub?`<small>${sub}</small>`:''}</span><input type="checkbox" switch class="swi" data-c="${a}" ${x} ${on?'checked':''}></label>`;
const pack=(k)=>`<label class="r"><span class="l">Minutes, from the pack</span><input class="nu" type="number" inputmode="numeric" data-min="${k}" value="${esc(S.opt[k])}"></label>`;
const soft=(a)=>a.map((x,i)=>i&&!/^(York|Christ)/.test(x)&&R.SIDES.some(s=>s.name==x)?x[0].toLowerCase()+x.slice(1):x);
const joined=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]||'';

// a wheel you spin, like the ones in Clock. Saves when it settles
function wheel(id,vals,cur,label,nar){const n=Math.max(0,vals.findIndex(v=>v[0]==cur));return `<div class="wh ${nar?'nar':''}" data-w="${id}" data-n="${n}" tabindex="0" role="spinbutton" aria-label="${label}" aria-valuetext="${esc(vals[n][1])}">${vals.map(v=>`<div data-v="${v[0]}">${v[1]}</div>`).join('')}</div>`}
function wheels(){document.querySelectorAll('.wh').forEach(w=>{const kids=[...w.children];let now=+w.dataset.n,t;w.scrollTop=now*40;
 const settle=()=>{clearTimeout(t);if(!w.isConnected||!w.clientHeight)return;const n=Math.max(0,Math.min(kids.length-1,Math.round(w.scrollTop/40)));if(n!=now){now=n;w.dataset.n=n;w.setAttribute('aria-valuetext',kids[n].textContent);spun(w.dataset.w,kids[n].dataset.v)}};
 w.settle=settle;w.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(settle,90)},{passive:true});
 w.addEventListener('keydown',e=>{const s={ArrowUp:-1,ArrowDown:1}[e.key];if(s){e.preventDefault();w.scrollTo({top:(now+s)*40});}});
 kids.forEach((k,i)=>k.addEventListener('click',()=>w.scrollTo({top:i*40,behavior:'smooth'})))})}
function spun(id,v){const [k,x]=id.split(':');
 if(k=='kg'){S.meats[x].kg=+v;const f=$('#fd-'+x);if(f)f.textContent=feeds(R.meat(x),+v)}
 else if(k=='mm'){if(draft)draft.mins=+v}
 else{const t=new Date(dinnerAt());let [h,m]=[t.getHours(),t.getMinutes()],d=iso(t);if(k=='d')d=v;if(k=='h')h=+v;if(k=='m')m=+v;S.time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');S.day=d;if(S.live)S.dinner=stamp(d)}
 save();if(S.live)sync()}
function feeds(m,kg){const n=Math.max(1,Math.round(kg*1000/m.pp));return n<S.people?`Only feeds about ${n}. You have ${S.people}.`:`Feeds about ${n}.`}

// ---------- the bar at the bottom ----------
const TABS=[['dinner','Dinner','utensils'],['shop','Shopping','shopping-basket'],['cook','Cook','timer']];
function tabs(){const due=S.live&&S.tab!='cook'&&dueOf(build(),Date.now()).length;return `<nav class="tb">${TABS.map(([k,l,i])=>`<button data-a="tab" data-k="${k}" ${S.tab==k?'aria-current="page"':''}>${I(i,24)}<span>${l}</span>${k=='cook'&&due?'<u></u>':''}</button>`).join('')}</nav>`}
function banner(){if(!S.live)return'';const d=dueOf(build(),Date.now());return d.length?`<button class="ban" data-a="tab" data-k="cook">${I('bell',22,2.2)}<span>${d[0].left[0].tasks?d[0].left[0].title:R.headline(d[0])}</span>${GO()}</button>`:''}
const put=(el,h)=>{if(el._h!==h){el._h=h;el.innerHTML=h}};

// ---------- first visit ----------
function welcome(){const f=LS.get(FK)||[];const row=(a,k,c,i,b,s)=>`<button class="r" data-a="${a}" data-k="${k}">${`<i class="tile" style="background:${c}">${I(i,26)}</i>`}<span class="l"><b>${b}</b><small>${s}</small></span>${GO()}</button>`;
 app.innerHTML=`<div class="wel"><h1>What are you cooking?</h1><p>Pick the closest. You can change anything after.</p><div class="g">${row('pre','Sunday roast','#ff9500','drumstick','Sunday roast','Beef, roast potatoes, Yorkshires and veg')}${row('pre','Christmas dinner','#d70015','party-popper','Christmas dinner','Turkey with all the trimmings')}${row('own','','#8e8e93','utensils','Something else','Choose everything yourself')}</div>
 ${f.length?`<h3>Saved</h3><div class="g">${f.map((x,i)=>row('fav',i,'#34c759','bookmark',esc(x.name),'For '+(x.people||4))).join('')}</div>`:''}</div>`}

// ---------- dinner ----------
const inGroup=g=>R.SIDES.filter(s=>s.g==g&&S.sides[s.id]).map(s=>s.name).concat(onMine(g).map(x=>esc(R.clean(x.name))));
const meatTxt=()=>R.MEATS.filter(m=>S.meats[m.id].on).map(m=>m.name+(m.fixed?'':`, ${kgOf(m.id)} kg`)).concat(onMine('meat').map(x=>esc(R.clean(x.name))));
function warn(b){const f=firstOff(b.pl),t=b.dinner-f*MIN;if(!any())return'';
 if(!S.live&&t<Date.now()-5*MIN){const e=Math.ceil((Date.now()+(f+3)*MIN)/(5*MIN))*5*MIN;return `<div class="warn"><p>This dinner takes ${R.hrs(f)}, so there isn’t time for ${hm(b.dinner)}.</p><button class="btn" data-a="soon" data-v="${e}">Eat at ${whenTxt(e)}</button></div>`}
 const th=b.pl.steps.find(s=>/thaw$/.test(s.key)&&!S.done[s.key]&&b.dinner-s.off*MIN<Date.now());
 return th?`<div class="warn"><p>Your ${R.meat(th.item).name.toLowerCase()} should have started defrosting ${onDay(b.dinner-th.off*MIN)} at ${hm(b.dinner-th.off*MIN)}. Put it in the fridge now. Don’t cook it while there’s ice inside.</p></div>`:''}
const line=(k,c,i,l,a)=>`<button class="r" data-a="edit" data-k="${k}">${tile(c,i)}<span class="l">${l}${a.length>1?`<small>${joined(soft(a))}</small>`:''}</span>${a.length<2?`<em>${a[0]||'None'}</em>`:''}${GO()}</button>`;
function dinner(){const b=build(),t=b.mo.length?b.mo[0].at:0,W=b.pl.session&&b.pl.session.work,fut=day0(b.dinner)-day0(Date.now())>0,nm=S.name?esc(S.name):'Your dinner';
 app.innerHTML=`${banner()}<h1 class="lt">${nm}</h1>${warn(b)}
 <div class="g ics">${line('when','#ff3b30','calendar','When',[`${cap(new Date(b.dinner).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}))}, ${hm(b.dinner)}`])}<div class="r">${tile('#007aff','users')}<span class="l">People</span><b class="num" style="font-weight:600;min-width:24px;text-align:right">${S.people}</b><div class="step"><button data-a="pp" data-v="-1" aria-label="Fewer people">${I('minus',18,2.6)}</button><i></i><button data-a="pp" data-v="1" aria-label="More people">${I('plus',18,2.6)}</button></div></div></div>
 <h3>On the table</h3><div class="g ics">${line('meat','#ff9500','drumstick','Meat',meatTxt())}${line('Potatoes','#a2845e','wheat','Potatoes',inGroup('Potatoes'))}${line('Vegetables','#34c759','carrot','Vegetables',inGroup('Vegetables'))}${line('Trimmings','#af52de','soup','Trimmings',inGroup('Trimmings'))}${line('After','#a0522d','cake-slice','Pudding',inGroup('After'))}</div>
 ${any()&&fut&&(W>=45||S.dayBefore)?`<div class="g">${swr('db','',S.dayBefore,'Prep the evening before',`About ${R.hrs(W)} of peeling and chopping`)}</div>`:''}
 ${any()?`<div class="g ics"><button class="r" data-a="jobs">${tile('#5856d6','list-checks')}<span class="l">See every job<small>${b.mo.length} in all. First one ${cap(onDay(t)).toLowerCase().replace(/on (.)/,(m,c)=>'on '+c.toUpperCase())} at ${hm(t)}</small></span>${GO()}</button></div>`:''}
 <div class="g ics"><button class="r" data-a="edit" data-k="kit">${tile('#8e8e93','cooking-pot')}<span class="l">Your kitchen<small>${cap(joined([S.kit.oven=='fan'?'fan oven':'oven, no fan',S.kit.rings+' rings',S.kit.air&&'air fryer',S.kit.micro&&'microwave'].filter(Boolean)))}</small></span>${GO()}</button></div>
 <div class="g"><button class="r or" data-a="keep">Save this dinner</button><button class="r rd" data-a="again">Start over</button></div>
 ${S.live?'':`<div class="ctab"><button class="btn" data-a="start" ${any()?'':'disabled'}>${t-Date.now()<90*MIN?'Start cooking':'Start'}</button></div>`}`}

// ---------- changing something ----------
let editing=null,allMeat=false,draft=null;
const Q={when:'When',meat:'Meat',Potatoes:'Potatoes',Vegetables:'Vegetables',Trimmings:'Trimmings',After:'Pudding',kit:'Your kitchen'};
const pickRow=(a,k,on,l)=>`<button class="r" data-a="${a}" data-k="${k}" aria-pressed="${!!on}"><span class="l">${l}</span>${on?`<svg class="i ck" width="21" height="21" viewBox="0 0 24 24" stroke-width="3">${ICONS.check}</svg>`:''}</button>`;
const WH={oven:'Oven',hob:'Hob',air:'Air fryer',micro:'Microwave',none:'No cooking'};
const mineRows=g=>mineIn(g).map(x=>`<div class="r tap" style="padding:0 6px 0 0"><button class="r" style="flex:1" data-a="mine" data-k="${x.id}" aria-pressed="${!!x.on}"><span class="l">${esc(R.clean(x.name))}<small>${WH[x.where]}${x.where!='none'?`, ${x.mins} min`:''}</small></span>${x.on?`<svg class="i ck" width="21" height="21" viewBox="0 0 24 24" stroke-width="3">${ICONS.check}</svg>`:''}</button><button class="or" style="padding:12px 10px" data-a="mineEdit" data-k="${x.id}">Edit</button></div>`).join('');
const addRow=g=>`<button class="r or" data-a="mineNew" data-k="${g}">${I('plus',20,2.6)}<span class="l">${{meat:'Add another main',Potatoes:'Add your own',Vegetables:'Add your own',Trimmings:'Add your own',After:'Add your own pudding'}[g]}</span></button>`;
const OA=[['oven','Oven'],['air','Air fryer']];
function editSheet(k,fresh1){editing=k;let h='',tall=1;const o=S.opt;
 if(k=='when'){tall=0;const D=new Date(dinnerAt()),days=[],n=new Date();n.setHours(12,0,0,0);for(let i=0;i<21;i++){days.push([iso(n),i==0?'Today':i==1?'Tomorrow':n.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})]);n.setDate(n.getDate()+1)}
  const z=x=>String(x).padStart(2,'0'),mm=Math.round(D.getMinutes()/5)*5%60;h=`<div class="g"><div class="whs">${wheel('d',days,iso(D),'Day')}${wheel('h',[...Array(24)].map((_,i)=>[i,z(i)]),D.getHours(),'Hour',1)}${wheel('m',[...Array(12)].map((_,i)=>[i*5,z(i*5)]),mm,'Minutes',1)}</div></div><p class="ft">The time you want to sit down and eat.</p>`}
 if(k=='meat'){const first=['turkey','beef','chicken','lamb','pork'],show1=R.MEATS.filter(m=>allMeat||first.includes(m.id)||S.meats[m.id].on);
  h=`<div class="g">${show1.map(m=>pickRow('meat',m.id,S.meats[m.id].on,m.name)).join('')}${mineRows('meat')}${show1.length<R.MEATS.length?`<button class="r or" data-a="moremeat"><span class="l">More meats</span>${I('chevron-down',18,2.6)}</button>`:''}${addRow('meat')}</div>`;
  R.MEATS.filter(m=>S.meats[m.id].on).forEach(m=>{const v=S.meats[m.id];
   if(m.fixed){h+=`<h3>${m.name}</h3><div class="g">${pack('nutMins')}</div>`;return}
   const vals=[];for(let x=Math.round(m.lo*10);x<=Math.round(m.hi*10);x++)vals.push([x/10,(x/10).toFixed(1)+' kg']);const cur=Math.min(m.hi,Math.max(m.lo,Math.round(kgOf(m.id)*10)/10));
   h+=`<h3>${m.name}: weight, from the label</h3><div class="g"><div class="whs">${wheel('kg:'+m.id,vals,cur,m.name+' weight')}</div></div><p class="ft" id="fd-${m.id}">${feeds(m,cur)}</p>`;
   let x='';if(m.dn&&!v.rolled)x+=seg('dn',`data-k="${m.id}"`,[['rare','Rare'],['medium','Medium'],['well','Well done']],v.done);
   if(m.roll)x+=swr('mt',`data-k="${m.id}" data-f="rolled"`,v.rolled,'Rolled, boned or stuffed');if(m.crack)x+=swr('mt',`data-k="${m.id}" data-f="crackling"`,v.crackling,'Make crackling');x+=swr('mt',`data-k="${m.id}" data-f="frozen"`,v.frozen,'Frozen');
   h+=`<div class="g">${x}</div><p class="ft">${v.rolled&&m.roll?'Rolled joints have to be cooked right through to be safe, so it’ll be well done.':m.dn&&v.done!='well'?'If anyone’s pregnant, choose well done.':v.frozen?'It’ll remind you when to start defrosting.':''}</p>`})}
 if(R.SIDES.some(s=>s.g==k)){const on=R.SIDES.filter(s=>s.g==k);h=`<div class="g">${on.map(s=>pickRow('side',s.id,S.sides[s.id],s.name)).join('')}${mineRows(k)}${addRow(k)}</div>`;
  on.filter(s=>S.sides[s.id]).forEach(s=>{let x='';const where=S.kit.air?seg('opt',`data-k="${s.id}"`,OA,o[s.id]):'';
   if(s.id=='yorkies')x=seg('opt','data-k="yorkType"',[['home','Homemade'],['frozen','Frozen']],o.yorkType)+(o.yorkType=='frozen'?pack('yorkMins'):'');
   else if(s.id=='stuffing')x=seg('opt','data-k="stuffType"',[['fresh','Fresh or packet'],['frozen','Frozen']],o.stuffType)+where+(o.stuffType=='frozen'?pack('stuffMins'):'');
   else if(s.id=='pud')x=(S.kit.micro?seg('opt','data-k="pudHow"',[['steam','Steam'],['micro','Microwave']],o.pudHow):'')+pack(o.pudHow=='micro'&&S.kit.micro?'pudMicro':'pudMins');
   else if(s.air)x=where;
   if(x)h+=`<h3>${s.name}</h3><div class="g">${x}</div>`})}
 if(k=='kit'){const c=S.kit;h=`<h3>Oven</h3><div class="g">${seg('k','data-k="oven"',[['fan','Fan'],['conv','No fan']],c.oven)}</div><h3>Hob rings</h3><div class="g">${seg('k','data-k="rings"',[3,4,5,6].map(n=>[n,n]),c.rings)}</div><div class="g">${swr('k','data-k="air"',c.air,'Air fryer')}${swr('k','data-k="micro"',c.micro,'Microwave')}</div><div class="g">${swr('speak','',S.speak,'Read jobs out loud','While the app’s open')}</div>`}
 show(Q[k],h,{tall:tall&&k!='kit',keep:!fresh1})}

// ---------- your own dishes ----------
function mineSheet(){editing='mine';const d=draft,sel=(k,opts)=>`<select data-d="${k}" aria-label="${k}">${opts.map(([v,l])=>`<option value="${v}" ${d[k]==v?'selected':''}>${l}</option>`).join('')}</select>`;
 const wh=Object.entries(WH).filter(([k])=>(k!='air'||S.kit.air)&&(k!='micro'||S.kit.micro)),mv=[];for(let i=1;i<60;i++)mv.push([i,i+' min']);for(let i=60;i<=480;i+=5)mv.push([i,R.hrs(i)]);
 show(d.id?'Edit':'Add your own',`<div class="g"><div class="r"><input class="tx" id="dn" maxlength="30" placeholder="What is it? Like Nana’s trifle" value="${esc(d.name)}" autocomplete="off" enterkeyhint="done"></div></div>
 <div class="g"><label class="r"><span class="l">Eat it</span>${sel('pud',[['','With dinner'],['1','Afterwards']])}</label><label class="r"><span class="l">Cook it in</span>${sel('where',wh.map(([k,l])=>[k,k=='hob'?'Pan on the hob':l]))}</label>${d.where=='oven'?`<label class="r"><span class="l">Oven temperature<small>${S.kit.oven=='fan'?'The fan one on the pack':'The non-fan one on the pack'}</small></span>${sel('temp',[...Array(13)].map((_,i)=>{const t=120+i*10;return[t,(S.kit.oven=='fan'?t:t+20)+'°C']}))}</label>`:''}<label class="r"><span class="l">Time to get it ready</span>${sel('prep',[[0,'None'],[5,'5 min'],[10,'10 min'],[15,'15 min'],[20,'20 min'],[30,'30 min'],[45,'45 min'],[60,'1 hour']])}</label></div>
 ${d.where=='none'?'':`<h3>How long does it cook?</h3><div class="g"><div class="whs">${wheel('mm',mv,mv.some(v=>v[0]==d.mins)?d.mins:30,'Cooking time')}</div></div>
 <div class="g">${swr('draw','',d.raw,'Raw meat, poultry or fish')}</div><p class="ft">${d.raw?'It’ll be prepped last, and you’ll be asked to check it’s 75°C in the middle.':''}</p>`}
 ${d.id?`<div class="g"><button class="r rd c" data-a="mineDel">Delete</button></div>`:''}`,{tall:1,keep:sheet.open&&$('#dn'),btn:['mineSave',d.id?'Save':'Add'],back:d.g})}

// ---------- shopping ----------
function shop(){const b=build(),l=R.shopping(inputs(b.dinner));app.innerHTML=`${banner()}<h1 class="lt">Shopping</h1><p class="lead">For ${ppl()}.</p>
 <div class="g" style="--in:59px">${l.map(([n,q,x])=>`<button class="r x ${S.got[n]?'on':''}" data-a="got" data-k="${esc(n)}" aria-pressed="${!!S.got[n]}"><span class="o">${I('check',18,3.4)}</span><span class="l">${esc(n)}</span><em class="num">${q}</em></button>`).join('')}<label class="r"><span class="o" style="border-style:dashed">${''}</span><input class="tx" id="xi" maxlength="30" placeholder="Add something" enterkeyhint="done" autocomplete="off"><button class="or" data-a="xadd" style="font-weight:600;padding:8px 0">Add</button></label></div>
 <p class="ft">No amount means you may already have it in.</p>
 <div class="g"><button class="r or" data-a="share">${I('share',21)}<span class="l">Send this list</span></button>${S.extras.length?'<button class="r rd" data-a="xclear">Remove the things I added</button>':''}</div>`}

// ---------- cook ----------
let B=null,sig='',lastCard='';
const dueOf=(b,now)=>b.mo.filter(m=>m.left.length&&m.at<=now+15e3);
const onNow=b=>b.pl.steps.filter(s=>s.dur&&S.done[s.key]&&b.list.some(e=>e.key==s.key+'.end'&&!e.done));
const nextOf=(b,now)=>b.mo.find(m=>m.left.length&&m.at>now+15e3);
function cookSig(b,now){return JSON.stringify([dueOf(b,now).map(m=>m.id),b.list.filter(s=>s.done).map(s=>s.key),b.list.filter(s=>s.tasks).map(s=>s.tasks.filter(t=>t.done).length),b.dinner,b.list.length,S.extra,S.skip,Push.on,Push.ok,Push.server,onNow(b).map(s=>s.key),S.tab,Math.floor(now/864e5)])}
const mTitle=m=>m.left.length&&m.left[0].tasks?m.left[0].title:R.headline(m);
const icon=s=>s.out?'thermometer':/\.fridge$|\.thaw$|\.out$/.test(s.key)?'refrigerator':/\.check$/.test(s.key)?'thermometer':/^preheat$|^up$|\.down$/.test(s.key)?'flame':s.key=='serve'?'party-popper':s.key=='plates'?'circle-dot':{Oven:'microwave',Hob:'cooking-pot','Air fryer':'fan',Microwave:'microwave',Carve:'utensils'}[s.app]||'chef-hat';
const ring=(p,w,r,c)=>{const C=2*Math.PI*r;return `<circle cx="150" cy="150" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${w}"/><circle class="arc" cx="150" cy="150" r="${r}" fill="none" stroke="${c||'var(--or)'}" stroke-width="${w}" stroke-linecap="round" pathLength="100" stroke-dasharray="${p*100} 200" transform="rotate(-90 150 150)"/>`};
const cooking=b=>{const on=onNow(b);return on.length?`<h3>Cooking</h3><div class="g" style="--in:61px">${on.map(s=>{const e=b.list.find(x=>x.key==s.key+'.end');return `<div class="r"><svg class="mr" viewBox="0 0 300 300" data-from="${S.done[s.key]}" data-to="${e.at}">${ring(0,42,125)}</svg><span class="l">${b.pl.dishes.find(d=>d.key==s.key).name}</span><em class="num" data-end="${e.at}"></em></div>`}).join('')}</div>`:''};
function jobRow(m,dn,sw){const other=day0(m.at)-day0(dn)!=0||day0(m.at)-day0(Date.now())!=0,l=m.left.length?m.left:m.steps;
 const r=`<button class="r" data-a="job" data-k="${m.id}"><time>${hm(m.at)}${other?`<small>${new Date(m.at).toLocaleDateString('en-GB',{weekday:'short'})}</small>`:''}</time><span class="l">${l.map(s=>`<b>${s.title}</b>`).join('')}</span>${GO()}</button>`;
 return sw&&!l[0].tasks?`<div class="sw">${r}<button class="dn" data-a="swiped" data-k="${m.id}">Done</button></div>`:r}
function alertsRow(){let t,s,a='';if(Push.on&&Push.ok!==false){t='Alerts are on';s='You can lock your phone';a='test'}
 else if(Push.on){t='Alerts aren’t getting through';s='Keep this open. Tap to try again';a='resync'}
 else if(Push.server&&!Push.blocked){t='Turn on alerts';s='Or keep this open to hear the alarm';a='push'}
 else if(Push.blocked){t='Alerts are off';s='Turn them on in Settings, or keep this open'}
 else{t='Keep this open';s='So you hear the alarm'+(Push.ios?'. Or tap to use iPhone timers':'');a=Push.ios?'shortcut':''}
 return `<div class="g ics">${a?`<button class="r" data-a="${a}">`:'<div class="r">'}${tile(Push.on&&Push.ok!==false?'#34c759':'#ff3b30','bell')}<span class="l">${t}<small>${s}</small></span>${a?GO()+'</button>':'</div>'}</div>`}
function cook(){const now=Date.now();B=build();const b=B;
 if(!S.live){app.innerHTML=`<div class="top"><span></span><b>Cook</b><span></span></div><div class="jb" style="padding-top:50px"><div class="ds">${I('timer',52,1.7)}</div>${any()?`<h1>Ready when you are</h1><p>Dinner’s at ${hm(b.dinner)} ${dayName(b.dinner)}. Your first job is at ${hm(b.mo[0].at)}${dayName(b.mo[0].at)==dayName(b.dinner)?'':' '+dayName(b.mo[0].at)}.</p></div>${warn(b)?`<div style="margin-top:24px">${warn(b)}</div>`:''}<div style="margin-top:28px;display:grid;gap:10px"><button class="btn" data-a="start">Start</button><button class="btn q" data-a="jobs">See every job</button></div>`:`<h1>Nothing to cook yet</h1><p>Choose your dinner first.</p></div><div style="margin-top:28px"><button class="btn" data-a="tab" data-k="dinner">Choose dinner</button></div>`}`;return}
 const left=b.list.filter(s=>!s.done).length,due=dueOf(b,now),next=nextOf(b,now);
 let h=`<div class="top"><button class="pill" data-a="jobs">All jobs</button><b class="num">Dinner ${whenTxt(b.dinner)}</b><button class="pill" data-a="late">Late?</button></div>`;
 if(!left){lastCard='';app.innerHTML=`<div class="top"></div><div class="jb" style="padding-top:40px"><div class="ds">${I('party-popper',52,1.7)}</div><h1>All done. Enjoy it.</h1><p>Cool the leftovers and get them in the fridge within two hours. Eat them within two days.</p></div><div style="margin-top:28px;display:grid;gap:10px"><button class="btn" data-a="finish">Finish</button><button class="btn q" data-a="keep">Save this dinner</button></div>`;sig=cookSig(b,now);return}
 const all=due.flatMap(m=>m.steps),hard=all.filter(s=>!s.tasks),todo=hard.filter(s=>!s.done),prep=all.find(s=>s.tasks&&!s.done),dish=due.find(m=>m.dish);
 if(dish){ // seven things at once: a list you can tick in any order beats one at a time
  lastCard='dish';h+=`<div class="jb" style="padding-bottom:18px"><h1>Get it all on the table</h1><p>Any order. Tap each one as it’s done.</p></div><div class="g dish" style="--in:61px">${hard.map(s=>`<button class="r ${s.done?'on x':''}" data-a="do" data-k="${s.key}" aria-pressed="${s.done}"><span class="o">${I('check',18,3.4)}</span><span class="l"><b>${s.title}</b>${(s.detail||s.num)&&!s.done?`<small>${say(s)}</small>`:''}</span></button>`).join('')}</div>${todo.length>1&&!todo.some(s=>/75°C/.test(say(s)))?'<div style="margin-top:16px"><button class="btn" data-a="all">All done</button></div>':''}`}
 else if(todo.length||prep){
  const byskip=a=>a.map((x,i)=>[S.skip.lastIndexOf(x.key),i,x]).sort((p,q)=>p[0]-q[0]||p[1]-q[1]).map(x=>x[2]);
  const q=todo.length?byskip(todo):byskip(prep.tasks.filter(t=>!t.done)),c=q[0],set=todo.length?hard:prep.tasks,dn=set.filter(s=>s.done).length,n=set.length,ago=todo.length?Math.floor((now-c.at)/MIN):0;
  const meat1=c.out&&c.ext,num=c.num&&c.num[0]?c.num:!todo.length?null:null;
  h+=`<div class="jb ${lastCard!=c.key?'new':''}"><div class="dots">${n>1&&n<=6?set.map((s,i)=>`<i class="${i<dn?'d':i==dn?'a':''}"></i>`).join(''):''}${todo.length?(ago>=3?`<span class="ago">${R.hrs(ago)} ago</span>`:n>1?'':'Do this now'):`Getting ready, ${dn+1} of ${n}`}</div>
  <div class="ds">${I(todo.length?icon(c):'chef-hat',52,1.7)}</div><h1>${c.title}</h1>${num?`<div class="bn"><b>${num[0]}</b>${num[1]?`<small>${num[1]}</small>`:''}</div>`:''}${c.detail?`<p>${c.detail}</p>`:''}</div>
  <div class="two"><button class="btn q" data-a="${meat1?'more':'skip'}" data-k="${meat1?c.item:c.key}" ${!meat1&&q.length<2?'disabled style="visibility:hidden"':''}>${meat1?'Not ready':'Later'}</button><button class="btn" data-a="do" data-k="${c.key}">Done</button></div>
  <p class="nx">${q[1]?'Then: '+q[1].title[0].toLowerCase()+q[1].title.slice(1):todo.length&&prep?'Then back to getting ready':next?`Next at ${hm(next.at)}: ${mTitle(next)}`:''}</p>`;lastCard=c.key}
 else{lastCard='';if(!S.wait||S.wait.k!=next.id+next.at)S.wait={k:next.id+next.at,t:now};const far=next.at-now>864e5;
  h+=`<div class="rg"><svg viewBox="0 0 300 300">${ring(1,8,144)}</svg><div><span>${!b.list.some(s=>s.done)?'First job in':next.at-now>10*MIN?'Put your feet up':'Nearly time'}</span><b id="cd" class="${far||next.at-now>36e5?'w':''}"></b><span class="num">${I('bell',16,2.4)} ${whenTxt(next.at)}</span></div></div>
  <h3>Next</h3><div class="g">${`<button class="r" data-a="job" data-k="${next.id}"><span class="l">${next.left[0].tasks?`<b>${next.left[0].title}</b><small>${next.left[0].detail}</small>`:next.left.map((s,i)=>i?`<small>${s.title}</small>`:`<b>${s.title}</b>`).join('')}</span>${GO()}</button>`}</div>`}
 h+=cooking(b)+alertsRow();app.innerHTML=h;sig=cookSig(b,now);beat(now)}
function jobsSheet(){const b=build(),up=b.mo.filter(m=>m.left.length),did=b.list.filter(s=>s.done);editing='jobs';
 show('Every job',`${b.pl.notes.filter(n=>!n.act).map(n=>`<p class="ft" style="margin:10px 16px">${n.x}</p>`).join('')}<div class="g jobs">${up.map(m=>jobRow(m,b.dinner,S.live)).join('')}</div><p class="ft">${S.live?'Tap a job to see how. Swipe it left if you’ve already done it.':'Tap a job to see how.'}</p>
 ${did.length?`<h3>Done</h3><div class="g">${did.map(s=>`<div class="r"><span class="l">${s.title}</span>${s.tasks?'':`<button class="or" data-a="undoJob" data-k="${s.key}">Undo</button>`}</div>`).join('')}</div>`:''}${S.live?'<div class="g"><button class="r rd c" data-a="stop">Stop cooking</button></div>':''}`,{tall:1,keep:sheet.open})}
function jobSheet(id){const b=build(),m=b.mo.find(x=>x.id==id);if(!m)return;const from=editing=='jobs';editing='job';
 show(`${hm(m.at)}${dayName(m.at)=='today'?'':' '+dayName(m.at)}`,`<div class="g">${m.steps.map(s=>s.tasks?s.tasks.map(t=>`<div class="how"><b>${t.title}</b><p>${t.detail} ${t.work} min.</p></div>`).join(''):`<div class="how"><b>${s.title}</b>${s.num&&s.num[0]?`<div class="bn"><b>${s.num[0]}</b><small>${s.num[1]}</small></div>`:''}${s.detail?`<p>${s.detail}</p>`:''}</div>`).join('')}</div>${S.live&&m.left.length?`<div class="g">${m.left[0].tasks?'<button class="r or c" data-a="early">Start this now</button>':`<button class="r or c" data-a="swiped" data-k="${m.id}">I’ve already done this</button>`}</div>`:''}`,{back:from?'jobs':null})}
const count=ms=>{const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60,z=n=>String(n).padStart(2,'0');return h>=24?Math.floor(h/24)+' day'+(h>=48?'s':''):h?h+':'+z(m)+':'+z(s%60):m+':'+z(s%60)};
function beat(now){const b=B;if(!b)return;const n=nextOf(b,now),c=$('#cd');if(c&&n){c.textContent=count(n.at-now);if(S.wait){const a=$('.rg .arc');if(a)a.setAttribute('stroke-dasharray',Math.max(0,Math.min(1,(n.at-now)/(n.at-S.wait.t)))*100+' 200')}}
 document.querySelectorAll('[data-end]').forEach(e=>{const m=Math.ceil((+e.dataset.end-now)/MIN);e.textContent=m<=0?'Ready':R.hrs(m)});
 document.querySelectorAll('.mr').forEach(e=>{const f=+e.dataset.from,t=+e.dataset.to;e.querySelector('.arc').setAttribute('stroke-dasharray',Math.max(.001,Math.min(1,(now-f)/(t-f)))*100+' 200')})}
function tick(){if(!S.live)return;const now=Date.now();B=build();
 if(!sheet.open){if(cookSig(B,now)!=sig){sig=cookSig(B,now);render()}else beat(now)}
 const m=dueOf(B,now).filter(m=>!S.rung[m.id+m.at]&&now-m.at<15*MIN&&m.at-now<=0);
 if(m.length){m.forEach(x=>S.rung[x.id+x.at]=1);save();ring1(m.map(R.headline).join('. '));if(S.tab=='cook'&&!sheet.open)window.scrollTo(0,0)}}

// ---------- sound, screen, speech ----------
let ac=null,ringer=null,lock=null;
function unlock(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
 try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!='running')ac.resume()}catch(e){}}
function chime(){if(!ac)return;try{if(ac.state!='running')ac.resume();const t=ac.currentTime+.05;[[0,784],[.18,988],[.36,1319],[.9,784],[1.08,988],[1.26,1319]].forEach(([o,f])=>[1,2].forEach(k=>{const g=ac.createGain(),s=ac.createOscillator();s.frequency.value=f*k;g.gain.setValueAtTime(.0001,t+o);g.gain.exponentialRampToValueAtTime(k==1?.7:.2,t+o+.015);g.gain.exponentialRampToValueAtTime(.0001,t+o+.7);s.connect(g).connect(ac.destination);s.start(t+o);s.stop(t+o+.75)}))}catch(e){}}
function ring1(text){hush();let n=0;const go=()=>{chime();if(++n>=8)hush()};go();ringer=setInterval(go,5000);try{navigator.vibrate&&navigator.vibrate([300,150,300])}catch(e){}
 if(S.speak&&'speechSynthesis'in window)setTimeout(()=>{try{const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';u.rate=.95;speechSynthesis.speak(u)}catch(e){}},2300)}
function hush(){clearInterval(ringer);ringer=null}
async function wake(){if(!S.live){try{lock&&await lock.release()}catch(e){}lock=null;return}if(lock&&!lock.released)return;try{lock=await navigator.wakeLock.request('screen')}catch(e){lock=null}}

// ---------- alerts for a locked phone ----------
const say=s=>[(s.num&&s.num[0]?s.num.filter(Boolean).join(' ')+'.':''),s.detail].filter(Boolean).join(' ');
function jobs(){const now=Date.now(),b=build(),out=[],mo=b.mo.filter(m=>m.left.length);
 mo.forEach((m,i)=>{const nx=mo[i+1],l=m.left,t=m.steps[0].tasks?m.steps[0].title:R.headline(m);
  const body=[l.length>2?l.map(s=>s.title).join('. ')+'.':l.length==2?l.map(s=>say(s)?s.title+': '+say(s):'').filter(Boolean).join('\n'):say(l[0]),nx&&nx.at-m.at<3*36e5?`Next, ${hm(nx.at)}: ${nx.steps[0].tasks?nx.steps[0].title:R.headline(nx)}`:''].filter(Boolean).join('\n');
  if(m.at>now+5e3)out.push({at:m.at,title:t,body,tag:m.id});
  const lead=m.at-5*MIN;if(m.big&&!m.far&&m.id!='serve'&&!m.steps[0].tasks&&lead>now+5e3&&!mo.some(x=>x!==m&&x.at<m.at&&x.at>=lead-MIN))out.push({at:lead,title:'In 5 min: '+t,body:l.length>2?l.map(s=>s.title).join('. ')+'.':'',tag:m.id});
  if(l.some(s=>/\.(in|end)$/.test(s.key)&&s.big)){const a=Math.max(m.at,m.at)+4*MIN;if(a>now+5e3)out.push({at:a,title:'Still to do: '+t,body:'Tick it off in Roast Planner so the timings stay right.',tag:m.id})}});
 return out.sort((a,b)=>a.at-b.at).slice(0,150)}
let syncT=null;
function sync(){if(!S.live||!Push.on)return;clearTimeout(syncT);syncT=setTimeout(async()=>{const was=Push.ok;await Push.send(S.id,jobs());if(was!==Push.ok&&!sheet.open)render()},700)}

// ---------- sheets ----------
const sbody=sheet.querySelector('.sb');
function show(title,h,x={}){const top=x.keep?sbody.scrollTop:0,btn=x.btn||['close','Done'];$('#sht').textContent=title;$('#sht').hidden=!title;const b=$('#shb');b.hidden=!title;b.dataset.a=btn[0];b.textContent=btn[1];
 let bk=$('#shk');if(bk)bk.remove();if(x.back){bk=document.createElement('button');bk.id='shk';bk.dataset.a='sback';bk.dataset.k=x.back;bk.textContent='Back';bk.style='grid-column:1;grid-row:1;justify-self:start;background:var(--fill);color:var(--ink)';$('#sht').before(bk)}
 sheet.className=x.tall?'tall':'';sbody.innerHTML=h;if(!sheet.open){lock1();sheet.showModal();if(document.activeElement)document.activeElement.blur()}wheels();sbody.scrollTop=top}
const ask=h=>show('',`<div class="ask">${h}</div>`);
// iPhones scroll the page behind a sheet unless the page is pinned in place
let pinned=null;
function lock1(){if(pinned!=null)return;pinned=scrollY;Object.assign(document.body.style,{position:'fixed',top:-pinned+'px',left:0,right:0})}
function unlock1(){if(pinned==null)return;const y=pinned;pinned=null;Object.assign(document.body.style,{position:'',top:'',left:'',right:''});window.scrollTo(0,y)}
const close=()=>{sheet.querySelectorAll('.wh').forEach(w=>w.settle&&w.settle());if(sheet.open)sheet.close();unlock1()};
sheet.addEventListener('close',()=>{editing=null;draft=null;sheet.style.transform='';unlock1();render()});
sheet.addEventListener('click',e=>{if(e.target===sheet)close()});
{let y0=null,dy=0;const g=sheet.querySelector('.sh');g.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;y0=e.clientY;dy=0;g.setPointerCapture(e.pointerId);sheet.style.transition='none'});
 g.addEventListener('pointermove',e=>{if(y0==null)return;dy=Math.max(0,e.clientY-y0);sheet.style.transform=`translateY(${dy}px)`});
 const up=()=>{if(y0==null)return;y0=null;sheet.style.transition='';sheet.style.transform='';if(dy>90)close()};g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up)}
const pushSheet=()=>Push.ios&&!Push.installed()?ask(`<h1>Add Roast to your Home Screen to get alerts</h1><p>iPhones only allow alerts from there.</p><ol><li>In Safari, tap Share</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b></li><li>Open Roast from the new icon</li></ol><button class="btn" data-a="close">OK</button>`):
 ask(`<h1>Shall I alert you when there’s a job to do?</h1><p>Then you can lock your phone and put it down. When it asks, tap Allow.</p><button class="btn" data-a="allow">Yes, alert me</button><button class="btn q" data-a="close">No, I’ll keep this open</button>`);
let toastT,back=null;
function toast(t,undo){const e=$('#toast');e.hidden=false;e.querySelector('span').textContent=t;const u=e.querySelector('button');u.hidden=!undo;e.firstElementChild.style.paddingRight=undo?'':'20px';clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,5000)}
const snap=()=>{back=JSON.stringify({dinner:S.dinner,done:S.done,extra:S.extra})};

// ---------- doing a job ----------
function mark(k,t){S.done[k]=t||Date.now();const b=build(),s=b.list.find(x=>x.key==k||x.tasks&&x.tasks.some(q=>q.key==k));if(s&&s.tasks&&s.tasks.every(q=>S.done[q.key]))S.done[s.key]=Date.now()}
function doJob(k){const b=build(),s=b.list.find(x=>x.key==k),now=Date.now();
 if(S.done[k]){delete S.done[k];if(/^prep\./.test(k))delete S.done.prep;after();return}
 snap();
 if(s&&s.dur&&b.list.some(x=>x.dep==k)&&now-s.at>5*MIN){const nm=(b.pl.dishes.find(d=>d.key==k)||{name:'it'}).name.toLowerCase(),mid=s.at+(now-s.at)/2;
  ask(`<h1>What time did the ${esc(nm)} go in?</h1><p>So it gets its full cooking time.</p><button class="btn q" data-a="went" data-k="${k}" data-v="${s.at}">On time, at ${hm(s.at)}</button>${now-s.at>14*MIN?`<button class="btn q" data-a="went" data-k="${k}" data-v="${mid}">About ${hm(mid)}</button>`:''}<button class="btn q" data-a="went" data-k="${k}" data-v="${now}">Just now, at ${hm(now)}</button>`);return}
 mark(k);after();const e=build().list.find(x=>x.key==k+'.end');
 toast(e?`In at ${hm(now)}. Comes out at ${hm(e.at)}`:'Done',true)}
function went(k,t){const s=build().list.find(x=>x.key==k),late=Math.round((t-s.at)/MIN);mark(k,t);after(true);
 if(late>=5){const add=Math.ceil(late/5)*5,to=S.dinner+add*MIN,b=build(),e=b.list.find(x=>x.key==k+'.end');
  ask(`<h1>That’s ${late} minutes late. Eat at ${hm(to)}?</h1><p>${e?`${esc((b.pl.dishes.find(d=>d.key==k)||{name:'It'}).name)} will now come out at ${hm(e.at)}. `:''}If you move dinner, everything else moves with it.</p><button class="btn" data-a="push10" data-v="${add}">Yes, eat at ${hm(to)}</button><button class="btn q" data-a="close">No, keep it at ${hm(S.dinner)}</button>`)}
 else close()}
function after(quiet){save();sync();if(!quiet&&!sheet.open)render()}
function shift(n){S.dinner+=n*MIN;S.time=hm(S.dinner)}
function setDinner(t){S.time=hm(t);if(S.live)S.dinner=t;else S.day=iso(new Date(t))}

// ---------- events ----------
const again=()=>{save();if(S.live)sync();if(editing=='mine')mineSheet();else if(editing&&Q[editing])editSheet(editing);else render();return 1};
const addExtra=()=>{const i=$('#xi'),v=i&&R.clean(i.value);if(i&&i.value.trim()&&!S.extras.includes(v)){S.extras.push(v);save();render()}};
const A={
 tab(d){S.tab=d.k;close()},edit(d){allMeat=false;editSheet(d.k,1);return 1},close(){close();return 1},sback(d){draft=null;if(d.k=='jobs')jobsSheet();else editSheet(d.k,1);return 1},
 jobs(){jobsSheet();return 1},job(d){jobSheet(d.k);return 1},moremeat(){allMeat=true;return again()},
 k(d){S.kit[d.k]=d.k=='rings'?+d.v:d.v;return again()},pp(d){S.people=Math.max(1,Math.min(20,S.people+ +d.v))},
 meat(d){const m=S.meats[d.k];m.on=!m.on;return again()},side(d){S.sides[d.k]=!S.sides[d.k];return again()},dn(d){S.meats[d.k].done=d.v;return again()},opt(d){S.opt[d.k]=d.v;return again()},
 mine(d){const x=S.mine.find(m=>m.id==d.k);x.on=!x.on;return again()},
 mineNew(d){draft={g:d.k,name:'',where:d.k=='After'?'none':'oven',mins:30,temp:180,prep:0,raw:false,pud:d.k=='After'?'1':''};mineSheet();return 1},
 mineEdit(d){draft={...S.mine.find(m=>m.id==d.k)};draft.pud=draft.pud?'1':'';mineSheet();return 1},
 mineSave(){if(!draft)return 1;const d=draft,g=d.g;d.name=($('#dn').value||'').trim();if(!d.name){$('#dn').placeholder='Give it a name first';$('#dn').focus();return 1}
  const x={id:d.id||Date.now(),g:d.pud?'After':g=='After'?'Trimmings':g,name:R.clean(d.name),where:d.where,mins:+d.mins,temp:+d.temp,prep:+d.prep,raw:!!d.raw&&d.where!='none',pud:!!d.pud,on:true},i=S.mine.findIndex(m=>m.id==x.id);if(i<0)S.mine.push(x);else S.mine[i]=x;
  draft=null;save();if(S.live)sync();editSheet(x.g,1);return 1},
 mineDel(){if(!draft)return 1;const g=draft.g;S.mine=S.mine.filter(m=>m.id!=draft.id);draft=null;save();if(S.live)sync();editSheet(g,1);return 1},
 pre(d){applyPreset(d.k);S.chosen=true;S.tab='dinner';if(d.k[0]=='C'){const y=new Date().getFullYear(),x=new Date(y,11,25,14);if(x>Date.now()&&x-Date.now()<20*864e5)S.day=iso(x)}},
 own(){S.meats=meats0();S.sides={};S.name='';S.mine.forEach(x=>x.on=false);S.chosen=true;S.tab='dinner';save();render();editSheet('meat',1);return 1},
 fav(d){adopt((LS.get(FK)||[])[+d.k]);S.got={};S.chosen=true;S.tab='dinner'},
 again(){ask(`<h1>Start over?</h1><p>${S.live?'This stops cooking, turns off the alerts and':'This'} clears your dinner and shopping list. Saved dinners and dishes you’ve added are kept.</p><button class="btn" data-a="wipe">Start over</button><button class="btn q" data-a="close">Cancel</button>`);return 1},
 wipe(){if(S.live)Push.stop(S.id);S=Object.assign(fresh(),{kit:S.kit,speak:S.speak,id:S.id,mine:S.mine.map(x=>({...x,on:false}))});hush();save();wake();close();render();window.scrollTo(0,0);return 1},
 soon(d){const t=+d.v;S.time=hm(t);S.day=iso(new Date(t))},got(d){S.got[d.k]=!S.got[d.k]},xadd(){addExtra();return 1},xclear(){S.extras=[]},
 share(){const b=build(),t=`Shopping for dinner, ${ppl()}\n`+R.shopping(inputs(b.dinner)).filter(([n])=>!S.got[n]).map(([n,q])=>'- '+n+(q?': '+q:'')).join('\n');
  const byHand=()=>show('Send your list',`<p class="ft" style="margin:4px 4px 12px">Copy it, then paste it into a message.</p><textarea id="lt" readonly rows="9">${esc(t)}</textarea><div style="margin-top:14px"><button class="btn" data-a="copy">Copy</button></div>`);
  if(navigator.share)navigator.share({text:t}).catch(e=>{if(e.name!='AbortError')byHand()});else byHand();return 1},
 copy(){const x=$('#lt');x.focus();x.select();x.setSelectionRange(0,99999);let ok=false;try{ok=document.execCommand('copy')}catch(e){}const yes=()=>{close();toast('Copied')};if(ok)yes();else Promise.resolve().then(()=>navigator.clipboard.writeText(x.value)).then(yes,()=>toast('Hold your finger on the list, then tap Copy'));return 1},
 keep(){show('Save this dinner',`<div class="g"><div class="r"><input class="tx" id="fn" maxlength="30" placeholder="Name, like Mum’s Sunday roast" value="${esc(S.name||'')}" autocomplete="off"></div></div>${(LS.get(FK)||[]).length?`<h3>Saved</h3><div class="g">${LS.get(FK).map((f,i)=>`<div class="r"><span class="l">${esc(f.name)}</span><button class="rd" data-a="unfav" data-k="${i}">Delete</button></div>`).join('')}</div>`:''}`,{btn:['fsave','Save']});return 1},
 unfav(d){const f=LS.get(FK)||[];f.splice(+d.k,1);LS.set(FK,f);return A.keep()},
 fsave(){const n=$('#fn').value.trim()||'My roast',f=(LS.get(FK)||[]).filter(x=>x.name!=n);f.unshift({name:n,people:S.people,meats:S.meats,sides:S.sides,opt:S.opt,mine:onMine()});LS.set(FK,f.slice(0,20));S.name=n;save();close();toast('Saved');return 1},
 start(){const b=build();S.dinner=b.dinner;S.time=hm(b.dinner);S.dayBefore=!!(b.pl.session&&b.pl.session.far);Object.assign(S,{live:true,tab:'cook',done:{},extra:{},rung:{},skip:[],wait:null,prepNow:0});
  save();wake();render();window.scrollTo(0,0);if(Push.server&&!Push.blocked&&!Push.on&&(Push.able||Push.ios))pushSheet();else sync();return 1},
 do(d){doJob(d.k);return 1},undoJob(d){doJob(d.k);jobsSheet();return 1},went(d){went(d.k,+d.v);return 1},
 swiped(d){const m=build().mo.find(x=>x.id==d.k);if(!m)return 1;snap();const now=Date.now(),b=build();let q=null;m.left.forEach(s=>{if(s.dur&&now-s.at>5*MIN&&b.list.some(x=>x.dep==s.key))q=q||s.key;else S.done[s.key]=now});after(true);if(q){editing=null;doJob(q);return 1}if(editing=='jobs')jobsSheet();else close();toast('Done',true);return 1},
 skip(d){S.skip.push(d.k);save();lastCard='';render();return 1},
 all(){snap();const now=Date.now();dueOf(build(),now).flatMap(m=>m.steps).filter(s=>!s.tasks&&!s.done).forEach(s=>S.done[s.key]=now);after();toast('Done',true);return 1},
 early(){S.prepNow=Date.now();save();sync();close();window.scrollTo(0,0);return 1},
 more(d){snap();S.extra[d.k]=(S.extra[d.k]||0)+10;shift(10);after();toast(`10 more minutes. Dinner’s now ${hm(S.dinner)}`,true);return 1},
 late(){ask(`<h1>How much longer do you need?</h1><p>What’s already cooking still comes out on time. Everything else moves back.</p>${[10,20,30].map(n=>`<button class="btn" data-a="push10" data-v="${n}">${n} minutes, eat at ${hm(S.dinner+n*MIN)}</button>`).join('')}<button class="btn q" data-a="close">Cancel</button>`);return 1},
 push10(d){snap();shift(+d.v);save();sync();close();toast(`Dinner’s now ${hm(S.dinner)}`,true);return 1},
 undo(){if(back){Object.assign(S,JSON.parse(back));S.time=hm(S.dinner);back=null;$('#toast').hidden=true;after();if(editing=='jobs')jobsSheet()}return 1},
 push(){pushSheet();return 1},async allow(){const ok=await Push.ask();if(ok)await Push.send(S.id,jobs());close();if(ok)toast(Push.ok?'Alerts are on':'Alerts aren’t getting through yet')},
 async test(){const now=Date.now();toast(await Push.send(S.id,[{at:now+8000,title:'This is what an alert looks like',body:'It’s working. You can put your phone down.',tag:'test'},...jobs()])?'Lock your phone. One’s coming in 8 seconds':'That didn’t get through. Keep this open');return 1},
 resync(){sync();return 1},
 shortcut(){const now=Date.now(),l=[...new Set(build().mo.filter(m=>m.left.length&&m.at>now+MIN&&m.at-now<864e5).map(m=>Math.round((m.at-now)/MIN)))];location.href='shortcuts://run-shortcut?name=Roast%20Timers&input=text&text='+encodeURIComponent(l.join('\n'));return 1},
 stop(){ask(`<h1>Stop cooking?</h1><p>This clears what you’ve ticked off and turns off the alerts. Your dinner stays as you chose it.</p><button class="btn" data-a="finish">Stop cooking</button><button class="btn q" data-a="close">Carry on</button>`);editing=null;return 1},
 finish(){Push.stop(S.id);Object.assign(S,{live:false,tab:'dinner',day:null,done:{},extra:{},rung:{},skip:[],wait:null,prepNow:0});hush();save();wake();close();render();window.scrollTo(0,0);return 1}
};
const C={mt(d){S.meats[d.k][d.f]=!S.meats[d.k][d.f]},k(d,v){S.kit[d.k]=v},speak(d,v){S.speak=v},db(d,v){S.dayBefore=v},draw(d,v){draft.name=$('#dn').value;draft.raw=v}};
document.addEventListener('click',e=>{unlock();hush();const b=e.target.closest('[data-a]');if(!b||b.closest('#sheet')&&!sheet.open)return;sheet.querySelectorAll('.wh').forEach(w=>w.settle&&w.settle()); // don't lose a wheel that's still turning
 const v=S.tab+S.chosen,r=A[b.dataset.a](b.dataset,b);if(r)return;save();if(S.live)sync();render();if(v!=S.tab+S.chosen)window.scrollTo(0,0)});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.min){S.opt[t.dataset.min]=t.value;save()}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;if(t.closest('#sheet')&&!sheet.open||(d.d||d.c=='draw')&&!draft)return;if(d.c){C[d.c](d,t.checked);setTimeout(()=>{if(d.c=='db'){save();render()}else again()},d.c=='k'||d.c=='speak'?0:220)}
 else if(d.d){draft.name=$('#dn').value;draft[d.d]=t.value;mineSheet()}else if(d.min){save();sync()}});
document.addEventListener('keydown',e=>{if(e.key=='Enter'){if(e.target.id=='xi')addExtra();else if(e.target.id=='dn')e.target.blur();else if(e.target.id=='fn')A.fsave()}});
function render(){const y=scrollY,root=document.documentElement,first=!S.chosen&&!S.live,ck=S.tab=='cook'&&!first,cl=document.body.classList;
 root.classList.toggle('ck',ck);const col=ck?'#000000':getComputedStyle(document.body).backgroundColor;if($('#tc').content!=col)$('#tc').content=col;
 cl.toggle('cta',!first&&S.tab=='dinner'&&!S.live);cl.toggle('hasnb',!first&&!ck);
 put($('#nbt'),first||ck?'':S.tab=='shop'?'Shopping':S.name?esc(S.name):'Your dinner');put($('#tabs'),first?'':tabs());
 if(first)welcome();else if(ck)cook();else{if(S.tab=='shop')shop();else dinner();if(S.live){B=build();sig=cookSig(B,Date.now())}}
 if(pinned==null&&scrollY!=y)window.scrollTo(0,y);up()}
const up=()=>document.body.classList.toggle('up',document.body.classList.contains('hasnb')&&(pinned==null?scrollY:pinned)>44);
addEventListener('scroll',up,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible'){wake();if(S.live){tick();sync()}else if(!sheet.open)render()}});
addEventListener('online',sync);
save();render();wake();setInterval(tick,1000);
Push.init().then(()=>{if(S.live){sync();if(!sheet.open)render()}});
})();
