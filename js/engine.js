/* Roast planner timing engine. No DOM in here, so it can be tested on its own.
   off = minutes before dinner (negative = after). Everything is worked back from "dish up", 5 min before eating (10 for a big spread). */
(function(root){
const MIN=6e4;
const MEATS=[
 {id:'turkey',name:'Turkey',pp:500,lo:2,hi:10,poultry:1,safe:1,t:160,carve:20,rest:kg=>kg>=4?60:45,
  // Food Standards Agency: under 4.5 kg 45/kg+20, to 6.5 kg 40/kg, over 35/kg. Never let a bigger bird get less time.
  mins:kg=>kg<4.5?45*kg+20:kg<=6.5?Math.max(222,40*kg):Math.max(260,35*kg)},
 {id:'beef',name:'Beef',pp:300,lo:.5,hi:5,dn:1,roll:1,sear:20,t:160,carve:15,rest:()=>30,core:{rare:52,medium:60,well:70},mins:(kg,d)=>20+kg*{rare:40,medium:50,well:60}[d]},
 {id:'lamb',name:'Lamb',pp:350,lo:.5,hi:4,dn:1,roll:1,sear:20,t:170,carve:15,rest:()=>25,core:{rare:55,medium:60,well:70},mins:(kg,d)=>20+kg*{rare:40,medium:50,well:60}[d]},
 {id:'pork',name:'Pork',pp:300,lo:.5,hi:5,safe:1,crack:1,sear:30,t:170,carve:15,rest:()=>25,mins:kg=>30+kg*70},
 {id:'chicken',name:'Chicken',pp:400,lo:1,hi:4,poultry:1,safe:1,t:180,carve:15,rest:()=>20,mins:kg=>40*kg+20},
 {id:'gammon',name:'Gammon',pp:250,lo:.5,hi:6,safe:1,glaze:1,t:160,carve:15,rest:()=>20,mins:kg=>60*kg+30},
 {id:'duck',name:'Duck',pp:600,lo:1.5,hi:4,poultry:1,safe:1,fat:1,t:180,carve:15,rest:()=>20,mins:kg=>45*kg+15},
 {id:'goose',name:'Goose',pp:700,lo:3,hi:7,poultry:1,safe:1,fat:1,t:180,carve:20,rest:()=>30,mins:kg=>35*kg+10},
 {id:'nut',name:'Nut roast',fixed:1,t:180,carve:10,rest:()=>10}
];
const SIDES=[
 {id:'roast',name:'Roast potatoes',g:'Potatoes',air:1,shop:[['Potatoes, Maris Piper or King Edward',250,'g'],['Goose fat or oil',0,'',1]]},
 {id:'mash',name:'Mash',g:'Potatoes',shop:[['Potatoes, Maris Piper or King Edward',200,'g'],['Butter',15,'g'],['Milk',30,'ml']]},
 {id:'parsnips',name:'Roast parsnips',g:'Vegetables',air:1,shop:[['Parsnips',100,'g']]},
 {id:'honeycarrots',name:'Honey-roast carrots',g:'Vegetables',air:1,shop:[['Carrots',100,'g'],['Honey',0,'',1]]},
 {id:'carrots',name:'Boiled carrots',g:'Vegetables',shop:[['Carrots',80,'g']]},
 {id:'sprouts',name:'Sprouts',g:'Vegetables',shop:[['Brussels sprouts',80,'g']]},
 {id:'broccoli',name:'Broccoli',g:'Vegetables',shop:[['Broccoli',80,'g']]},
 {id:'beans',name:'Green beans',g:'Vegetables',shop:[['Green beans',70,'g']]},
 {id:'peas',name:'Peas',g:'Vegetables',shop:[['Frozen peas',70,'g']]},
 {id:'cabbage',name:'Red cabbage',g:'Vegetables',shop:[['Red cabbage',.15,''],['Cooking apples',.25,''],['Red wine vinegar',0,'',1]]},
 {id:'cauli',name:'Cauliflower cheese',g:'Vegetables',shop:[['Cauliflower',.25,''],['Mature cheddar',25,'g'],['Milk',100,'ml'],['Butter',8,'g'],['Plain flour',8,'g']]},
 {id:'yorkies',name:'Yorkshire puddings',g:'Trimmings',shop:[['Plain flour',24,'g'],['Eggs',2/3,''],['Milk',34,'ml'],['Vegetable oil',0,'',1]]},
 {id:'stuffing',name:'Stuffing',g:'Trimmings',air:1,shop:[['Stuffing mix',30,'g']]},
 {id:'pigs',name:'Pigs in blankets',g:'Trimmings',air:1,shop:[['Chipolatas',3,''],['Streaky bacon rashers',1.5,'']]},
 {id:'gravy',name:'Gravy',g:'Trimmings',shop:[['Chicken or beef stock',85,'ml'],['Plain flour',4,'g']]},
 {id:'bread',name:'Bread sauce',g:'Trimmings',shop:[['Milk',90,'ml'],['White bread',18,'g'],['Onions',.15,''],['Whole cloves',0,'',1]]},
 {id:'cran',name:'Cranberry sauce',g:'Trimmings',shop:[['Cranberry sauce',0,'jar',1]]},
 {id:'pud',name:'Christmas pudding',g:'After',shop:[['Christmas pudding',115,'g'],['Brandy butter or cream',0,'',1]]},
 // gen = simple dishes described by where, how long and any prep
 {id:'newpots',name:'New potatoes',g:'Potatoes',shop:[['New potatoes',200,'g']],gen:{where:'hob',mins:20,detail:'Boiling water from the kettle, salt, lid on. A knife should slide in.'}},
 {id:'wedges',name:'Sweet potato wedges',g:'Potatoes',shop:[['Sweet potatoes',200,'g']],gen:{where:'oven',mins:35,temp:200,prep:.8,prepText:'Cut the sweet potatoes into wedges'}},
 {id:'squash',name:'Roast squash',g:'Vegetables',shop:[['Butternut squash',.25,'']],gen:{where:'oven',mins:40,temp:200,prep:1.2,prepText:'Peel and chop the squash',detail:'A little oil and salt.'}},
 {id:'onions',name:'Roast red onions',g:'Vegetables',shop:[['Red onions',.75,'']],gen:{where:'oven',mins:40,temp:200,prep:.6,prepText:'Peel and quarter the onions',detail:'A little oil and salt.'}},
 {id:'swede',name:'Mashed swede',g:'Vegetables',shop:[['Swede',.25,''],['Butter',5,'g']],gen:{where:'hob',mins:25,prep:1.2,prepText:'Peel and chop the swede',endText:'Drain and mash the swede',endDetail:'With butter and black pepper.'}},
 {id:'leeks',name:'Creamed leeks',g:'Vegetables',shop:[['Leeks',.5,''],['Double cream',30,'ml'],['Butter',5,'g']],gen:{where:'hob',mins:15,prep:.8,prepText:'Slice and wash the leeks',startText:'Put the leeks on to soften',detail:'In butter over a low heat. Stir in the cream for the last few minutes.',endText:'Take the leeks off the heat'}},
 {id:'savoy',name:'Savoy cabbage',g:'Vegetables',shop:[['Savoy cabbage',.2,'']],gen:{where:'hob',mins:8,prep:.5,prepText:'Shred the cabbage',endText:'Drain the cabbage'}},
 {id:'corn',name:'Sweetcorn',g:'Vegetables',shop:[['Frozen sweetcorn',70,'g']],gen:{where:'hob',mins:6,endText:'Drain the sweetcorn'}},
 {id:'apple',name:'Apple sauce',g:'Trimmings',shop:[['Bramley apples',.35,'']],gen:{where:'none',prepFix:12,prepText:'Make the apple sauce',prepDetail:'Peel and chop the apples, then simmer with a splash of water and a little sugar until soft. Leave to cool.'}},
 {id:'mint',name:'Mint sauce',g:'Trimmings',shop:[['Mint sauce',0,'jar',1]],gen:{where:'none'}},
 {id:'horse',name:'Horseradish',g:'Trimmings',shop:[['Horseradish sauce',0,'jar',1]],gen:{where:'none'}},
 {id:'mustard',name:'Mustard',g:'Trimmings',shop:[['Mustard',0,'jar',1]],gen:{where:'none'}},
 {id:'crumble',name:'Apple crumble',g:'After',shop:[['Bramley apples',1,''],['Plain flour',35,'g'],['Butter',20,'g'],['Sugar',25,'g'],['Custard',90,'ml']],gen:{pud:1,where:'oven',mins:40,temp:180,prepFix:20,prepText:'Make the apple crumble',prepDetail:'Chop the apples into a dish with a little sugar. Rub the butter into the flour, stir in the rest of the sugar and scatter on top.',endDetail:'Golden, with the fruit bubbling. It’ll be very hot.'}},
 {id:'pie',name:'Apple pie',g:'After',shop:[['Apple pie',.2,''],['Custard',90,'ml']],gen:{pud:1,where:'oven',mins:35,temp:180,detail:'Check the time on the pack.',endDetail:'Piping hot in the middle.'}},
 {id:'mince',name:'Mince pies',g:'After',shop:[['Mince pies',1.5,''],['Brandy butter or cream',0,'',1]],gen:{pud:1,plural:1,where:'oven',mins:12,temp:160,endDetail:'The filling gets very hot, so give them a few minutes.'}},
 {id:'toffee',name:'Sticky toffee pudding',g:'After',shop:[['Sticky toffee pudding',.25,''],['Ice cream or cream',0,'',1]],gen:{pud:1,where:'oven',mins:25,temp:160,detail:'Check the time on the pack.',endDetail:'Piping hot in the middle.'}},
 {id:'trifle',name:'Trifle',g:'After',shop:[['Trifle',.15,'']],gen:{pud:1,where:'none',cold:1}},
 {id:'cheese',name:'Cheesecake',g:'After',shop:[['Cheesecake',.12,'']],gen:{pud:1,where:'none',cold:1}},
 {id:'ice',name:'Ice cream',g:'After',shop:[['Ice cream',100,'ml']],gen:{pud:1,where:'none',cold:1,freezer:1}}
];
const clean=t=>String(t||'').replace(/&/g,'and').replace(/[<>"`\\{}|]/g,'').replace(/\s+/g,' ').trim().slice(0,30)||'My dish';
const mine=S=>(S.mine||[]).filter(x=>x&&x.on).slice(0,20);
const OPT={roast:'oven',parsnips:'oven',honeycarrots:'oven',pigs:'oven',stuffing:'oven',stuffType:'fresh',yorkType:'home',pudHow:'steam',yorkMins:5,stuffMins:30,nutMins:45,pudMins:120,pudMicro:4};
const KIT={oven:'fan',rings:4,air:true,micro:true};
const meat=id=>MEATS.find(m=>m.id==id),side=id=>SIDES.find(s=>s.id==id);
const num=(v,d,lo,hi)=>{v=parseFloat(v);return isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
const suggest=(id,p)=>{const m=meat(id);return m.fixed?0:Math.min(m.hi,Math.max(m.lo,Math.ceil(m.pp*p/100)/10))};
const hrs=m=>{m=Math.round(m);return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')};

function plan(S){
 const steps=[],notes=[],dishes=[],prep=[],kit=Object.assign({},KIT,S.kit),o=Object.assign({},OPT,S.opt),sd=S.sides||{},p=Math.max(1,S.people|0||1),dinner=S.dinner||0;
 if(!kit.air)['roast','parsnips','honeycarrots','pigs','stuffing'].forEach(k=>o[k]='oven');
 if(!kit.micro)o.pudHow='steam';
 // getting eight dishes out, drained and into bowls takes longer than getting three
 const kitWhere=w=>w=='air'&&!kit.air?'oven':w=='micro'&&!kit.micro?'hob':['oven','hob','air','micro'].includes(w)?w:'none';
 const own=mine(S).map(x=>({item:'my-'+x.id,name:clean(x.name),own:1,pud:!!x.pud,raw:!!x.raw,where:kitWhere(x.where),mins:Math.round(num(x.mins,20,1,480)),temp:num(x.temp,180,80,250),prepFix:num(x.prep,0,0,180)}));
 const gens=SIDES.filter(x=>x.gen&&sd[x.id]).map(x=>Object.assign({item:x.id,name:x.name},x.gen,{where:kitWhere(x.gen.where)})).concat(own);
 const DISH=SIDES.filter(x=>sd[x.id]&&!x.gen&&!['pud','cran','bread','gravy'].includes(x.id)).length+gens.filter(x=>!x.pud&&x.where!='none').length>5?10:5;
 const T=c=>kit.oven=='fan'?c+'°C fan':(c+20)+'°C';
 const add=(key,item,off,app,title,detail,x)=>{const s=Object.assign({key,item,off:Math.round(off),app,title,detail:detail||''},x);steps.push(s);return s};
 // something that cooks: a start, and an end tied to when it really went in
 const cook=(key,item,off,dur,app,title,detail,endTitle,endDetail,x={},y={})=>{
  add(key,item,off,app,title,detail,Object.assign({dur:Math.round(dur)},x));
  add(key+'.end',item,off-dur,app,endTitle,endDetail,Object.assign({dep:key,dish:Math.round(off-dur)==DISH},y));
  dishes.push({item,key,name:x.name||(side(item)||meat(item)).name,app,from:Math.round(off),to:Math.round(off-dur)})};
 const task=(item,title,work,by,detail,raw)=>prep.push({raw,key:'prep.'+item,item,title,work:Math.round(work),by,detail:detail||''});

 // ---------- meat ----------
 const homeY=sd.yorkies&&o.yorkType=='home';
 const on=MEATS.filter(m=>S.meats&&S.meats[m.id]&&S.meats[m.id].on);
 const carve=on.length?Math.max(...on.map(m=>m.carve)):0,C=DISH+carve;
 let U=null,upDep=null;const pinned=[];
 on.forEach(m=>{
  const v=S.meats[m.id],kg=m.fixed?0:num(v.kg,suggest(m.id,p),.3,14),rolled=m.roll&&v.rolled,d=rolled?'well':(v.done||'medium'),n=m.name;
  const total=Math.round(m.fixed?num(o.nutMins,45,10,150):m.mins(kg,d));
  let rest=m.rest(kg);if(homeY&&C+rest<DISH+33)rest=DISH+33-C;
  // round the start to a tidy clock time; the spare minutes go to resting
  const inn=Math.ceil((C+rest+total)/5)*5,out=inn-total,k=m.id,low=n.toLowerCase(),target=m.core?(rolled?75:m.core[d]):75;
  if(v.frozen&&!m.fixed){
   const h=Math.ceil(12*kg);let off=inn+60+h*60;
   if(dinner){let t=new Date(dinner-off*MIN),hh=t.getHours();if(hh<8){t.setDate(t.getDate()-1);t.setHours(20,0,0,0)}else if(hh>=21)t.setHours(20,0,0,0);off=(dinner-t)/MIN}
   add(k+'.thaw',k,off,'Prep',`Move the ${n.toLowerCase()} from freezer to fridge`,`Bottom shelf, covered, in something deep enough to catch drips. ${kg} kg needs about ${h} hours (the Food Standards Agency says 10 to 12 hours a kg).`,{far:1,big:1})}
  if(!m.fixed)add(k+'.fridge',k,inn+(m.poultry?30:60),'Prep',`Take the ${low} out of the fridge`,
   ['Into its roasting tin.',v.frozen?'Check it’s fully thawed: no ice inside.':'','Pat it dry with kitchen paper and season.',k=='gammon'?'If the pack says to soak it, do that the night before.':'',m.crack&&v.crackling?'Score the skin and rub in plenty of salt.':'',m.fat?'Prick the skin all over and sit it on a rack.':'',m.poultry?'Don’t rinse it, that spreads germs. Cook any stuffing separately.':'','Then wash your hands and anything it touched.'].filter(Boolean).join(' '));
  const st=m.sear?220:m.t;
  cook(k+'.in',k,inn,total,'Oven',`Put the ${low} in the oven`,
   `${m.fixed?'Time from the pack.':`That’s for ${kg} kg.`}${k=='turkey'?' Cover it loosely with foil.':''}${m.glaze?' Wrap it loosely in foil.':''}`,
   `Take the ${low} out to rest`,m.fixed?'Check it’s piping hot in the middle. Cover with foil.':
    m.safe||rolled?'Check the thickest part with a thermometer, not touching bone. No thermometer? Cut into it: steaming hot, clear juices, no pink. Then cover it loosely with foil.':
    'Check the thickest part with a thermometer. No thermometer? Go by the time. Then cover it loosely with foil.',
   {big:1,temp:st,name:n,num:[T(st).replace(' fan',''),hrs(total)]},Object.assign({big:1,out:1,ext:1,safe:!!(m.safe||rolled)},m.fixed?{}:{num:[target+'°C',m.safe||rolled?'or more':d=='well'?'for well done':'for '+d]}));
  dishes[dishes.length-1].rest=C;
  if(m.sear)add(k+'.down',k,inn-m.sear,'Oven',`Turn the oven down to ${T(m.t)}`,`The ${low} has had its hot blast.`,{dep:k+'.in',num:[T(m.t).replace(' fan',''),'']});
  if(m.fat)add(k+'.fat',k,inn-total/2,'Oven',`Pour the fat off the ${low}`,'Keep it in a jar. It’s the best thing for roast potatoes.',{dep:k+'.in'});
  if(!m.fixed&&total>50){const lead=total>150?30:20;
   if(m.glaze)add(k+'.check',k,out+25,'Oven','Glaze the gammon','Foil off, trim the skin, score the fat and brush the glaze on. Back in uncovered.',{dep:k+'.in',ext:1});
   else add(k+'.check',k,out+lead,'Oven',k=='turkey'?'Take the foil off the turkey':`Check the ${low}`,`Use a thermometer if you have one. If it’s there already, take it out now and let it rest longer. Wash the thermometer after.`,{num:[target+'°C','means it’s ready'],dep:k+'.in',ext:1})}
  if(m.crack&&v.crackling){
   if(kit.air){cook(k+'.crack',k,out-5,8,'Air fryer','Crisp the crackling','Slice it off in one piece. 200°C until it bubbles. Skip this if it’s crisp already.','Take the crackling out','',{dep:k+'.in',ext:1,name:'Crackling'},{});pinned.push([out-5,out-13])}
   else add(k+'.crack',k,out-5,'Oven','Crisp the crackling','Slice it off in one piece and put it on a tray at the top of the hot oven until it bubbles. Skip this if it’s crisp already.',{dep:k+'.in',ext:1})}
  if(U==null||out<U){U=out;upDep=k+'.in'}
 });

 {const ts=[...new Set(on.map(m=>m.t))];if(ts.length>1)notes.push({t:'meat',x:`${on.map(m=>m.name).join(' and ')} like slightly different ovens. They’ll be fine together, but go by the thermometer rather than the clock.`})}
 // ---------- air fryer: one basket, one thing at a time. What suffers least from waiting goes first ----------
 const slot={},stuffM=o.stuffType=='frozen'?num(o.stuffMins,30,5,90):0;
 {const want=[['roast',30],['parsnips',20],['honeycarrots',20]].filter(([k])=>sd[k]&&o[k]=='air').concat(gens.filter(x=>x.where=='air'&&!x.pud).map(x=>[x.item,x.mins,x.name]),[['stuffing',stuffM||18],['pigs',16]].filter(([k])=>sd[k]&&o[k]=='air'));
  const busy=pinned.map(a=>a.slice()),full=[],nm=([k,,n])=>(n||side(k).name).toLowerCase();
  want.forEach(([k,d])=>{let end=DISH,hit;while((hit=busy.find(b=>end<b[0]&&end+d>b[1])))end=hit[0];
   if(end-DISH>85){if(o[k]=='air')o[k]='oven';else gens.find(x=>x.item==k).where='oven';full.push(k);return}
   slot[k]=[end+d,d];busy.push([end+d,end])});
  if(full.length){notes.push({t:'air',x:`The air fryer’s full, so ${want.filter(([k])=>full.includes(k)).map(nm).join(' and ')} will go in the oven.`})}
  else if(want.length>2)notes.push({t:'air',x:`${want.length} dishes are sharing the air fryer, so ${want.slice(1).map(([k,,n])=>(n||side(k).name).toLowerCase()).join(' and ')} finish early and wait under foil. Move one to the oven if there’s a shelf free.`})}
 const wait=k=>slot[k]&&slot[k][0]-slot[k][1]>DISH+3?' Keep warm under foil.':'';

 // ---------- oven at 200 once the meat is resting. Time at the meat's temperature counts for less ----------
 const hotIn=need=>{if(U==null)return DISH+need;const h=U-DISH;return h>=need?DISH+need:Math.round(U+(need-h)/.6)};
 const needHot=(sd.roast&&o.roast=='oven')||(sd.parsnips&&o.parsnips=='oven')||(sd.honeycarrots&&o.honeycarrots=='oven')||(sd.pigs&&o.pigs=='oven')||(sd.stuffing&&o.stuffing=='oven')||sd.yorkies||sd.cauli||gens.some(x=>!x.own&&!x.pud&&x.where=='oven');
 const ownOven=gens.filter(x=>x.own&&!x.pud&&x.where=='oven'),hotT=needHot?200:ownOven.length?ownOven[0].temp:200;
 if(U!=null&&(needHot||ownOven.length))add('up','oven',U,'Oven',`Turn the oven to ${T(hotT)}`,'',{dep:upDep,ext:1,num:[T(hotT).replace(' fan',''),'']});

 if(sd.roast){const air=o.roast=='air',i=air?slot.roast[0]:hotIn(60),d=air?30:i-DISH;
  task('roast','Peel the potatoes',Math.max(8,2*p),i+25,'Cut into egg-sized chunks and leave them in a pan of cold water.');
  add('roast.boil','roast',i+25,'Hob','Boil the potatoes for 12 minutes','Drain, cover with boiling water from the kettle, add salt. They’re ready when the edges go soft.',{dur:15,ring:1});
  add('roast.drain','roast',i+10,'Prep','Drain the potatoes and shake them',air?'Steam dry for 2 min, then shake the pan to fluff the edges.':'Steam dry for 2 min, then shake the pan to fluff the edges. Put the roasting tin and fat in the oven now to get hot.',{dep:'roast.boil'});
  cook('roast.in','roast',i,d,air?'Air fryer':'Oven',air?'Put the potatoes in the air fryer':'Put the potatoes in the hot fat',air?'Toss in a spoonful of oil. 200°C, shaking every 10 min.':'Turn to coat, one layer, space between them.','Take the roast potatoes out','Salt them while they’re hot.'+wait('roast'),{big:1});
  if(!air)add('roast.turn','roast',i-d/2,'Oven','Turn the potatoes','',{dep:'roast.in'});
  else if(p>4)notes.push({t:'air',x:'One basket holds roast potatoes for about four. For more, use the oven.'})}
 const rootVeg=(k,label,prepText,det)=>{if(!sd[k])return;const air=o[k]=='air',i=air?slot[k][0]:hotIn(40),d=air?slot[k][1]:i-DISH;
  task(k,prepText,Math.max(4,1.2*p),i,det);
  cook(k+'.in',k,i,d,air?'Air fryer':'Oven',`Put the ${label.toLowerCase()} in the ${air?'air fryer':'oven'}`,`A little oil and salt.${air?' 190°C, shake halfway.':''}`,`Take the ${label.toLowerCase()} out`,((k=='honeycarrots'?'Toss with the honey while they’re hot.':'')+wait(k)).trim())};
 rootVeg('parsnips','Parsnips','Peel and quarter the parsnips','Cut out any woody cores.');
 rootVeg('honeycarrots','Carrots','Peel and halve the carrots','Lengthways, so they roast evenly.');
 if(sd.mash){task('mash','Peel the potatoes for mash',Math.max(6,1.6*p),DISH+47,'Cut into even chunks and leave them in cold water.');
  cook('mash.on','mash',DISH+47,22,'Hob','Put the mash potatoes on to boil','Boiling water from the kettle, salt, lid on.','Drain and mash the potatoes','Butter and warm milk. Lid on to keep warm.',{ring:1})}
 const pan=(k,label,mins,prepText,work)=>{if(!sd[k])return;if(prepText)task(k,prepText,work,DISH+mins);
  cook(k+'.on',k,DISH+mins,mins,'Hob',`Put the ${label.toLowerCase()} on`,'Boiling water from the kettle, salt, lid on.',`Drain the ${label.toLowerCase()}`,'',{ring:1})};
 pan('carrots','Carrots',14,'Peel and slice the carrots',Math.max(4,1.2*p));
 pan('sprouts','Sprouts',10,'Trim the sprouts',Math.max(4,1.5*p));
 pan('broccoli','Broccoli',8,'Cut up the broccoli',3+p/3);
 pan('beans','Green beans',8,'Trim the green beans',3+p/3);
 if(sd.peas){if(kit.micro)cook('peas.on','peas',DISH+6,6,'Microwave','Put the peas in the microwave','Covered, with a splash of water. Full power, 4 to 6 min.','Drain the peas','Check they’re piping hot.');else pan('peas','Peas',7)}
 if(sd.cabbage){task('cabbage','Shred the red cabbage',8+p/3,DISH+70,'Grate in the apple.');
  cook('cabbage.on','cabbage',DISH+65,65,'Hob','Put the red cabbage on low','With the apple, a splash of vinegar and a spoon of sugar. Lid on, stir now and then.','Take the red cabbage off the heat','',{ring:1})}
 if(sd.cauli){const n=Math.ceil(p/4);task('cauli','Make the cauliflower cheese',22,DISH+41,`Boil the florets for 5 min and drain well. Melt ${30*n} g butter, stir in ${30*n} g flour, whisk in ${400*n} ml milk until thick, then ${75*n} g cheddar. Pour over and top with the last ${25*n} g. Once it’s cool, into the fridge.`);
  cook('cauli.in','cauli',DISH+36,36,'Oven','Put the cauliflower cheese in the oven','','Take the cauliflower cheese out','Golden and bubbling.')}
 if(sd.stuffing){const air=o.stuffing=='air',fz=o.stuffType=='frozen',d=air?slot.stuffing[1]:stuffM||30,i=air?slot.stuffing[0]:DISH+(homeY&&d<=22?24+d:d);
  if(!fz)task('stuffing','Make the stuffing',8,i,'Roll into balls, then back in the fridge.');
  cook('stuffing.in','stuffing',i,d,air?'Air fryer':'Oven',`Put the stuffing in the ${air?'air fryer':'oven'}`,fz?`${d} min, from the pack.`:air?'180°C.':'','Take the stuffing out','Piping hot in the middle.'+(wait('stuffing')||(homeY&&d<=22?' Keep warm under foil.':'')))}
 if(sd.pigs){const air=o.pigs=='air',d=air?16:30,i=air?slot.pigs[0]:DISH+d;
  task('pigs','Wrap the pigs in blankets',4+p,i,'Half a rasher each, then straight into the fridge. It’s raw meat, so it’s the last job. Wash your hands, knife and board after.');
  cook('pigs.in','pigs',i,d,air?'Air fryer':'Oven',`Put the pigs in blankets in the ${air?'air fryer':'oven'}`,air?'180°C, turn halfway.':'','Take the pigs in blankets out','Cut one open: steaming hot, no pink.'+wait('pigs'))}
 if(sd.yorkies){if(homeY){const eggs=Math.max(2,Math.ceil(2*p/3)),n=2*p;
   task('yorkies','Whisk the Yorkshire batter',6,DISH+55,`For ${n}: ${eggs} eggs, ${35*eggs} g plain flour, ${50*eggs} ml milk and a pinch of salt. Like single cream. Cover it and keep it in the fridge.`);
   add('yorkies.oil','yorkies',DISH+32,'Oven','Put the Yorkshire tin and oil in the oven','A teaspoon of oil in each hole. It needs to smoke.');
   cook('yorkies.in','yorkies',DISH+22,22,'Oven','Pour in the Yorkshire batter','Be quick, then leave the door shut for 20 min.','Take the Yorkshires out','',{big:1})}
  else{const d=num(o.yorkMins,5,2,30);cook('yorkies.in','yorkies',DISH+d,d,'Oven','Put the frozen Yorkshires in the oven',`${d} min, from the pack.`,'Take the Yorkshires out','')}}
 // ---------- simple dishes and your own ----------
 let after=sd.pud&&o.pudHow=='micro'?{micro:-26-num(o.pudMicro,4,1,20)}:{};
 gens.forEach(x=>{const k=x.item,n=x.name,low=x.own?n:n[0].toLowerCase()+n.slice(1),them=x.plural?'them':'it',w={oven:['Oven','in the oven'],hob:['Hob','on the hob'],air:['Air fryer','in the air fryer'],micro:['Microwave','in the microwave']}[x.where];
  const pw=x.prepFix||(x.prep?Math.max(4,x.prep*p):0),rawEnd='It must be steaming hot in the middle, 75°C or more, with no pink.';
  const S0=x.own?`Put ${w?w[1]:''}: ${n}`:x.startText||`Put the ${low} ${x.where=='hob'?'on':w?w[1]:''}`,E0=x.own?`Take out: ${n}`:x.endText||(x.where=='hob'?`Drain the ${low}`:`Take the ${low} out`);
  const go=(off,d,det)=>cook(k+'.on',k,off,d,w[0],S0,det,E0,x.raw?rawEnd:x.endDetail||(x.own?'Check it’s piping hot in the middle.':''),Object.assign({name:n,raw:x.raw},x.where=='hob'?{ring:1}:{},x.where=='oven'?{temp:x.temp,num:[T(x.temp).replace(' fan',''),hrs(d)]}:{num:[hrs(d),'']}),x.raw?{num:['75°C','or more']}:{});
  let start;
  if(x.where=='none'){
   if(x.pud){if(pw)task(k,x.own?`Make: ${n}`:x.prepText,pw,DISH,x.prepDetail||'Keep it in the fridge until it’s needed.');add(k+'.out',k,-25,'Prep',x.own?`Get out: ${n}`:`Take the ${low} out of the ${x.freezer?'freezer':'fridge'}`,x.freezer?'So it’s soft enough to scoop.':'')}
   else task(k,x.own?(pw?`Make: ${n}`:`On the table: ${n}`):x.prepText||`Put the ${low} in a bowl`,pw||2,30,x.prepDetail||'');
   return}
  if(x.pud){ // goes in as the dinner comes out, ready about half an hour after you sit down
   start=Math.min(DISH-1,x.mins-35);if(x.where=='oven'){go(start,x.mins,`${x.detail||''} Set the oven to ${T(x.temp)}${start>0?' as soon as dinner’s out':''}.`.trim())}else{start=x.where=='hob'?Math.min(DISH-1,x.mins-35):Math.min(-25,after[x.where]||0);after[x.where]=start-x.mins-1;go(start,x.mins,x.detail||'')}
   if(start-x.mins<-50)notes.push({t:'pud',x:`${n} takes ${hrs(x.mins)}, so it won’t be ready until about ${hrs(x.mins-start)} after you sit down.`})}
  else if(x.where=='oven'){let i=x.own&&x.temp<190?DISH+x.mins:hotIn(x.mins);if(homeY&&i>DISH+1&&i<=DISH+23)i=DISH+24+x.mins;
   const d=homeY&&i==DISH+24+x.mins&&x.mins<=22?x.mins:i-DISH,at=U!=null&&i>U?on.find(m=>true).t:U!=null||needHot?hotT:x.temp,gap=at-x.temp;
   start=i;go(i,d,x.own?(gap>=15?`The oven will be hotter than ${T(x.temp)}, so look at it early.`:gap<=-15?`The oven will be cooler than ${T(x.temp)} to begin with, so check it’s cooked through.`:'')||x.detail||'':x.detail||'')}
  else if(x.where=='air'){start=slot[k][0];go(start,slot[k][1],x.detail||'')}
  else{start=DISH+x.mins;go(start,x.mins,x.detail||(x.where=='hob'&&!x.own?'Boiling water from the kettle, salt, lid on.':''))}
  if(pw)task(k,x.own?`Get ready: ${n}`:x.prepText,pw,Math.max(start,DISH),(x.prepDetail||'')+(x.raw?'Then into the fridge. Wash your hands, knife and board after.':''),x.raw)});
 const realMeat=on.some(m=>!m.fixed),warm=[];
 if(sd.gravy){if(realMeat){cook('gravy.make','gravy',U-3,12,'Hob','Make the gravy',`Pour most of the fat off the meat tin. Stir ${Math.max(1,Math.round(p/4))} tbsp flour into the juices over a low heat, whisk in ${Math.max(300,Math.round(85*p/50)*50)} ml hot stock and simmer until it coats a spoon.`,'Take the gravy off the heat','Lid on.',{ring:1});warm.push('gravy')}
  else{cook('gravy.make','gravy',DISH+12,12,'Hob','Make the gravy','From granules or stock, as on the pack.','Turn the gravy down low','',{ring:1})}}
 if(sd.bread){task('bread','Make the bread sauce',10,DISH+40,`Warm ${Math.ceil(1.8*p)*50} ml milk with an onion studded with cloves. Take the onion out, stir in ${Math.ceil(1.8*p)*10} g breadcrumbs, a knob of butter and nutmeg. Once it’s cool, into the fridge.`);warm.push('bread sauce')}
 const W1=on.length?C+1:DISH+9;
 if(warm.length)add('warm','gravy',W1,'Hob',`Put the ${warm.join(' and ')} back on low`,'Bring it to a proper bubble, then keep it warm. Add a splash of water if it’s thick.',{ring:1,dur:W1});
 if(sd.cran)task('cran','Put the cranberry sauce in a bowl',2,30);
 if(on.length)add('carve','serve',C,'Carve',realMeat?'Carve the meat':'Slice the nut roast','Clean board and knife. Tip any juices into the gravy.',{big:1});
 add('plates','serve',W1,'Prep','Put the plates somewhere warm','On top of the oven, or in a sink of hot water.');
 add('serve','serve',0,'Serve','Sit down and eat','',{big:1});
 if(sd.pud){if(o.pudHow=='micro'){const d=num(o.pudMicro,4,1,20);cook('pud.on','pud',-25,d,'Microwave','Put the Christmas pudding in the microwave',`${d} min, from the pack.`,'Take the Christmas pudding out','Stand for a minute, then turn it out.')}
  else{const d=num(o.pudMins,120,30,480);cook('pud.on','pud',d-35,d,'Hob','Put the Christmas pudding on to steam',`${hrs(d)}, from the pack. Simmering water halfway up, lid on. Top it up from the kettle now and then.`,'Take the Christmas pudding off the heat','Turn it out onto a warm plate.',{ring:1})}}

 {const g=steps.find(x=>x.key=='gravy.make');if(g&&realMeat){const busy=steps.filter(x=>x.app!='Rest'&&!/^gravy|\.end$|^up$|\.check$/.test(x.key)&&!(x.key=='pud.on')).map(x=>x.off);
  for(let t=U-3;t-12>=C+2;t--)if(!busy.some(o=>o<t+2&&o>t-10)){const d=t-g.off;g.off+=d;steps.find(x=>x.key=='gravy.make.end').off+=d;const q=dishes.find(x=>x.key=='gravy.make');q.from+=d;q.to+=d;break}}}
 // ---------- one prep session, finished before the first job that needs it ----------
 let session=null;
 if(prep.length){const W=Math.ceil(prep.reduce((a,b)=>a+b.work,0)/5)*5;const need=Math.max(...prep.map(t=>t.by))+5;
  // finish before the first job that needs it, and don't have raw meat to handle half way through the veg if there's a way round it
  const clear=keys=>{let e=need,h;const pts=steps.filter(x=>keys.test(x.key)&&!x.far).map(x=>x.off);while((h=pts.find(o=>o>e&&o<e+W+5))!=null)e=h+5;return e};
  const a=clear(/^(turkey|beef|lamb|pork|chicken|gammon|duck|goose)\.(fridge|in)$/),b1=clear(/^(turkey|beef|lamb|pork|chicken|gammon|duck|goose)\.in$/);
  let off=(a-need<=45?a:b1-need<=45?b1:need)+W;
  const raw=t=>t.item=='pigs'||t.raw?2:t.item=='stuffing'?1:0;prep.sort((a,b)=>raw(a)-raw(b)||b.by-a.by); // raw meat last, so nothing gets chopped after it
  if(S.dayBefore&&dinner){const t=new Date(dinner);t.setDate(t.getDate()-1);t.setHours(18,0,0,0);off=(dinner-t)/MIN}
  session=add('prep','prep',off,'Prep',S.dayBefore?'Get everything ready for tomorrow':'Get everything ready',`About ${hrs(W)}, all in one go.${S.dayBefore?' Everything goes in the fridge overnight, covered. Potatoes in a pan of cold water.':''}`,{tasks:prep,work:W,far:!!S.dayBefore,big:1});
  if(W>=60&&!S.dayBefore)notes.push({t:'prep',x:`There’s about ${hrs(W)} of peeling and prep. You can do it the day before.`,act:'dayBefore'})}

 // ---------- preheat, and does it all fit? ----------
 {const ov=steps.filter(s=>s.app=='Oven');if(ov.length){const f=ov.reduce((a,b)=>b.off>a.off?b:a);add('preheat','oven',f.off+20,'Oven',`Turn the oven on to ${T(f.temp||200)}`,'So it’s properly hot in 20 min.',{num:[T(f.temp||200).replace(' fan',''),'']})}}
 const peak=list=>{let m=0,at=0;list.forEach(a=>{const n=list.filter(b=>b.off>=a.off&&b.off-b.dur<a.off).length;if(n>m){m=n;at=a.off}});return[m,at]};
 const hob=steps.filter(s=>s.app=='Hob'&&s.dur&&s.ring).map(s=>({off:s.off,dur:s.dur}));
 const [r,rAt]=peak(hob);if(r>kit.rings)notes.push({t:'hob',x:`You’ll want ${r} pans going ${rAt} min before dinner and you have ${kit.rings} rings. Cook two of the vegetables in one pan.`});
 const [q]=peak(steps.filter(s=>s.app=='Oven'&&s.dur).map(s=>({off:s.off,dur:s.dur})));
 if(q>4)notes.push({t:'oven',x:`${q} dishes share the oven at the busiest point. Check they fit${kit.air?', or move one to the air fryer':', or double up on trays'}.`});
 steps.sort((a,b)=>b.off-a.off);
 return{steps,notes,dishes:dishes.sort((a,b)=>b.from-a.from),session,carveAt:C};
}

/* When each step really happens. Steps tied to something already cooking follow the time it actually went in. */
function schedule(pl,S){
 const done=S.done||{},extra=S.extra||{},by={};pl.steps.forEach(s=>by[s.key]=s);
 const at=s=>{let t;if(s.dep&&done[s.dep]&&by[s.dep])t=done[s.dep]+(by[s.dep].off-s.off)*MIN;else if(s.dep&&by[s.dep]&&by[s.dep].dep)t=at(by[s.dep])+(by[s.dep].off-s.off)*MIN;else t=S.dinner-s.off*MIN;
  if(s.ext&&done[s.dep]){const id=s.dep.split('.')[0];t+=(extra[id]||0)*MIN}return t};
 return pl.steps.map(s=>Object.assign({},s,{at:at(s),done:!!done[s.key]})).sort((a,b)=>a.at-b.at||b.off-a.off);
}
/* Jobs within 5 minutes of each other become one interruption, never two */
function moments(list){const g=[];
 list.forEach(s=>{const l=g[g.length-1];
  if(l&&!s.far&&!l.far&&s.key!='serve'&&s.key!='prep'&&l.steps[0].key!='prep'&&s.at-l.at<=5*MIN&&!l.steps.some(x=>x.key==s.dep))l.steps.push(s);
  else g.push({at:s.at,far:s.far,steps:[s]})});
 g.forEach(m=>{m.id=m.steps[0].key;m.big=m.steps.some(s=>s.big);m.left=m.steps.filter(s=>!s.done);
  m.dish=m.steps.filter(s=>s.dish).length>=2});
 return g}
const headline=m=>{const l=m.left.length?m.left:m.steps;if(m.dish)return'Dish up: everything out';const t=l.slice().sort((a,b)=>(b.big||0)-(a.big||0)).map(s=>s.title);return t.length<3?t.map((x,i)=>i?x[0].toLowerCase()+x.slice(1):x).join(', then '):`${t[0]}, and ${t.length-1} more`};

function shopping(S){const p=S.people,o=Object.assign({},OPT,S.opt),out=[],map=new Map();
 MEATS.forEach(m=>{const v=S.meats[m.id];if(v&&v.on)out.push([m.name+(m.crack&&v.crackling?', skin on':''),m.fixed?String(Math.ceil(p/6)):num(v.kg,suggest(m.id,p),.3,14)+' kg'])});
 SIDES.forEach(s=>{if(!S.sides[s.id])return;const l=s.id=='yorkies'&&o.yorkType=='frozen'?[['Frozen Yorkshire puddings',2,'']]:s.id=='stuffing'&&o.stuffType=='frozen'?[['Frozen stuffing balls',2,'']]:s.shop;
  l.forEach(([n,q,u,fx])=>{const e=map.get(n)||{q:0,u,fx};e.q+=q*p;map.set(n,e)})});
 const f=e=>{if(e.fx)return e.u?'1 '+e.u:'';if(e.u=='g'||e.u=='ml'){const v=Math.ceil(e.q/50)*50;return v>=1000?Math.ceil(v/100)/10+(e.u=='g'?' kg':' litres'):v+' '+e.u}return String(Math.ceil(e.q-1e-9))};
 map.forEach((e,n)=>out.push([n,f(e)]));mine(S).forEach(x=>out.push([clean(x.name),'']));(S.extras||[]).forEach(n=>out.push([clean(n),'',1]));return out}

root.Roast={MEATS,SIDES,OPT,KIT,MIN,meat,side,plan,schedule,moments,headline,shopping,clean,suggest,hrs,num};
})(typeof globalThis!='undefined'?globalThis:self);
if(typeof module!='undefined')module.exports=globalThis.Roast;
