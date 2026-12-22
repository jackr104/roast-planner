// node test/engine.test.js : thousands of random menus, checked for things that would ruin dinner
const R=require('../next/engine.js');let bad=0,n=0;const rnd=a=>a[Math.floor(Math.random()*a.length)],b=()=>Math.random()<.5;
const pudIt=i=>i=='pud'||(R.SIDES.find(x=>x.id==i)||{gen:{}}).gen?.pud||puds.has(i);let puds=new Set();
const fail=(m,S)=>{if(bad++<8)console.log('FAIL',m,JSON.stringify({p:S.people,m:Object.keys(S.meats).filter(k=>S.meats[k].on).map(k=>k+S.meats[k].kg),s:Object.keys(S.sides).filter(k=>S.sides[k]),o:S.opt,k:S.kit,db:S.dayBefore}))};
for(let i=0;i<20000;i++){n++;
 const S={people:1+Math.floor(Math.random()*14),dinner:new Date(2026,11,25,rnd([12,14,18]),rnd([0,15,30])).getTime(),meats:{},sides:{},opt:{},kit:{oven:rnd(['fan','conv']),rings:rnd([3,4,5]),air:b(),micro:b()},dayBefore:Math.random()<.2,done:{},extra:{}};
 R.MEATS.forEach(m=>{if(Math.random()<.2)S.meats[m.id]={on:true,kg:rnd([undefined,'','abc',0,-2,m.lo,m.hi,(m.lo+Math.random()*(m.hi-m.lo)).toFixed(1)]),done:rnd(['rare','medium','well']),rolled:b(),crackling:b(),frozen:Math.random()<.2}});
 R.SIDES.forEach(s=>{S.sides[s.id]=b()});['roast','parsnips','honeycarrots','pigs','stuffing'].forEach(k=>S.opt[k]=rnd(['oven','air']));
 Object.assign(S.opt,{stuffType:rnd(['fresh','frozen']),yorkType:rnd(['home','frozen']),pudHow:rnd(['steam','micro']),stuffMins:rnd(['',20,40]),nutMins:rnd(['',60]),pudMins:rnd(['',240])});
 S.mine=[...Array(Math.floor(Math.random()*4))].map((_,i)=>({id:i+1,on:b(),name:rnd(['Nana’s <b>trifle</b>','Salmon','','Mac & cheese']),where:rnd(['oven','hob','air','micro','none',undefined]),mins:rnd([1,5,12,21,30,90,'','x']),temp:rnd([140,180,200,'']),prep:rnd([0,10,45,'']),raw:b(),pud:b()}));
 const pl=R.plan(S),L=(puds=new Set(S.mine.filter(x=>x.pud).map(x=>'my-'+x.id)),R.schedule(pl,S)),M=R.moments(L),by=Object.fromEntries(L.map(s=>[s.key,s]));
 if(Object.keys(by).length!=L.length)fail('duplicate key',S);
 L.forEach(s=>{if(!isFinite(s.at)||/undefined|NaN/.test(s.title+s.detail))fail('bad step '+s.key,S);if(s.dep&&!by[s.dep])fail('orphan '+s.key,S);if(s.dep&&by[s.dep]&&by[s.dep].at>=s.at)fail('before its start '+s.key,S)});
 // oven hot before anything goes in
 const ov=L.filter(s=>s.app=='Oven'&&s.key!='preheat');if(ov.length&&(!by.preheat||ov[0].at-by.preheat.at<19*6e4))fail('preheat',S);
 // one air fryer basket
 const af=L.filter(s=>s.app=='Air fryer'&&s.dur);af.forEach(x=>af.forEach(y=>{if(x!=y&&x.at<y.at+y.dur*6e4&&y.at<x.at+x.dur*6e4)fail('air fryer clash '+x.key+' '+y.key,S)}));
 if(af.length&&!S.kit.air)fail('no air fryer',S);if(L.some(s=>s.app=='Microwave')&&!S.kit.micro)fail('no microwave',S);
 // prep finished before it's needed
 if(pl.session){const end=pl.session.off-pl.session.work;pl.session.tasks.forEach(t=>{if(!S.dayBefore&&end<t.by)fail('prep late '+t.key,S);const first=pl.steps.filter(s=>s.item==t.item&&s.key!='prep').sort((a,b)=>b.off-a.off)[0];if(first&&!S.dayBefore&&end<first.off&&t.item!='bread')fail('prep after use '+t.key,S)})}
 // meat: safe wording, enough rest, never less time for a bigger joint
 R.MEATS.forEach(m=>{if(!S.meats[m.id])return;const o=by[m.id+'.in.end'],c=by.carve;if(!o||c.at-o.at<10*6e4)fail('no rest '+m.id,S);if((m.safe||(m.roll&&S.meats[m.id].rolled))&&!(o.num&&o.num[0]=='75°C'&&o.safe))fail('no temp check '+m.id,S)});
 // everything out before eating, nothing left in
 L.forEach(s=>{if(/\.end$/.test(s.key)&&!pudIt(s.item)&&s.at>S.dinner-5*6e4+1)fail('late finish '+s.key,S)});
 if(M.some(m=>m.steps.some(s=>m.steps.some(x=>x.dep==s.key))))fail('start and end in one moment',S);
 // food hygiene and kitchen sense
 const HY=S.sides.yorkies&&S.opt.yorkType=='home',yk=by['yorkies.in'];if(HY)L.forEach(s=>{if(s.app=='Oven'&&s.key!='yorkies.in'&&s.at>yk.at+6e4&&s.at<yk.at+20*6e4)fail('oven opened on the Yorkshires by '+s.key,S)});
 R.MEATS.forEach(m=>{const f=by[m.id+'.fridge'],g=by[m.id+'.in'];if(f&&g.at-f.at>61*6e4)fail('raw meat out too long',S)});
 L.forEach(s=>{if(/\.end$/.test(s.key)&&s.at<S.dinner-120*6e4)fail('cooked food waiting over 2 hours '+s.key,S)});
 if(pl.session){const T=pl.session.tasks.map(t=>t.item);if(T.includes('pigs')&&T.slice(T.indexOf('pigs')+1).some(i=>!S.mine.some(x=>x.raw&&'my-'+x.id==i)))fail('raw pork not last',S)}
 {const c=by.carve;if(c&&L.some(s=>/^(warm|plates)$/.test(s.key)&&s.at>c.at))fail('interrupted while carving',S)}
 S.mine.filter(x=>x.on&&x.raw).forEach(x=>{const e=by['my-'+x.id+'.on.end'];if(e&&!/75°C/.test(e.detail))fail('raw dish with no check',S)});if(L.some(s=>/[<>]/.test(s.title)))fail('unsafe name',S);
 // late start keeps full cooking time
 const c=L.find(s=>s.dur&&by[s.key+'.end']);if(c){S.done[c.key]=c.at+25*6e4;const e=R.schedule(pl,S).find(s=>s.key==c.key+'.end');if(Math.abs(e.at-S.done[c.key]-c.dur*6e4)>1000)fail('late start cut short '+c.key,S)}
}
R.MEATS.filter(m=>!m.fixed).forEach(m=>{let p=0;for(let k=m.lo;k<=m.hi;k+=.1){const t=m.mins(k,'medium');if(t<p-.01){console.log('FAIL shorter for bigger',m.id,k);bad++}p=t}});
console.log(n+' menus, '+bad+' problems');process.exit(bad?1:0);
