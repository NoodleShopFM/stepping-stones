(function(){
'use strict';
const $=id=>document.getElementById(id), M=window.SkinMath, groups=window.SKIN_GROUPS;
const slots=['helmet','armour','weapon'], labels=['Helmet','Armour','Weapon'];
const fmt=n=>Math.round(n).toLocaleString('en-US'), dec=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
const states=new Map();let mode='find',group=groups[groups.length-1],showRolls=false,current=null,frame=0;
function state(){
  const key=group.id+':'+mode;
  if(!states.has(key))states.set(key,{selected:0,rows:0,owned:0,goal:'all',minimum:1,rolls:Array.from({length:9},()=>({damage:'',hp:''}))});
  return states.get(key);
}
function active(s){return mode==='find'?s.selected:[0,1,2].reduce((m,i)=>m|((s.rows&(1<<i))?7<<(3*i):0),0);}
function make(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function btn(txt,cls,fn){const b=make('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b;}
function press(b,v){b.setAttribute('aria-pressed',String(v));}
function bulk(mask){const s=state();s.selected=(s.selected&mask)===mask?s.selected&~mask:s.selected|mask;render();}
function toggleRow(r){const s=state();s.rows^=1<<r;render();}
function maxCount(s){return mode==='find'?M.count(s.selected):M.count(s.rows);}
function render(){
 const s=state(), a=active(s), grid=$('skin-grid');
 press($('find-mode'),mode==='find');press($('complete-mode'),mode==='complete');
 press($('all-mode'),s.goal==='all');press($('atleast-mode'),s.goal==='atleast');
 $('minimum-box').hidden=s.goal==='all';
 $('minimum-label').textContent=mode==='find'?'Min. skins':'Min. sets';
 $('skin-minimum').max=Math.max(1,maxCount(s));
 s.minimum=Math.max(1,Math.min(s.minimum,Math.max(1,maxCount(s))));
 $('skin-minimum').value=s.minimum;
 $('skin-roll-note').hidden=!showRolls;
 $('roll-toggle').textContent=showRolls?'Hide minimum rolls':'Show minimum rolls';
 $('roll-toggle').setAttribute('aria-expanded',String(showRolls));
 $('skin-mode-note').textContent=mode==='find'
   ?'Tap target skins, or use row and column buttons. Duplicate skins do not count.'
   :'Select target sets using the row buttons. Tap pieces you already own with an acceptable roll to mark them ✓.';
 $('skin-roll-note').textContent=(mode==='complete'?'For missing pieces, enter':'For selected skins, enter')+' minimum Damage % or HP % (1–12). One field requires that stat; both accept either. Leave both blank for any roll.';
 grid.replaceChildren(make('span'));
 labels.forEach(x=>grid.append(make('span','skin-col',x)));
 group.sets.forEach((set,r)=>{
   const rowMask=7<<(r*3), rowSelected=(a&rowMask)===rowMask;
   const row=btn(set.name,'skin-bulk'+(rowSelected?' selected':a&rowMask?' partial':''),()=>mode==='find'?bulk(rowMask):toggleRow(r));
   press(row,rowSelected);grid.append(row);
   slots.forEach((slot,c)=>{
     const i=r*3+c, bit=1<<i, selected=!!(a&bit), owned=mode==='complete'&&!!(s.owned&bit);
     const cell=make('div','skin-cell');
     const b=btn('', 'skin-icon'+(owned?' owned':selected?(s.goal==='all'?' selected':' candidate'):''),()=>{
       if(mode==='find')s.selected^=bit;else s.owned^=bit;render();
     });
     const name=set.name+' '+labels[c];
     b.setAttribute('aria-label',mode==='find'?name:'Already own '+name);
     press(b,mode==='find'?selected:owned);b.title=mode==='complete'?(owned?'Mark as missing: ':'Mark as owned: ')+name:name;
     const file=set.pieces[slot];
     if(file){const im=make('img');im.src='assets/skins/'+file;im.alt='';im.draggable=false;b.append(im);}
     else b.append(make('span','skin-fallback',labels[c]));
     cell.append(b);
     if(showRolls){
       const rolls=make('div','skin-rolls');
       for(const [key,placeholder] of [['damage','Damage %'],['hp','HP %']]){
         const input=make('input');input.type='number';input.min='1';input.max='12';input.step='any';input.placeholder=placeholder;
         input.setAttribute('aria-label',name+' '+placeholder);input.disabled=!selected||owned;input.value=s.rolls[i][key];
         input.addEventListener('input',()=>{s.rolls[i][key]=input.value;schedule();});
         rolls.append(input);
       }
       cell.append(rolls);
     }
     grid.append(cell);
   });
 });
 if(mode==='find'){
   grid.append(make('span'));
   slots.forEach((slot,c)=>{
     const mask=(1<<c)|(1<<(c+3))|(1<<(c+6));
     const b=btn('Select '+labels[c],'skin-bulk'+((a&mask)===mask?' selected':a&mask?' partial':''),()=>bulk(mask));
     b.setAttribute('aria-label','Toggle all '+labels[c].toLowerCase()+' skins');press(b,(a&mask)===mask);grid.append(b);
   });
 }
 schedule();
}
function updateGuidance(){
 const s=state(), n=maxCount(s), k=s.goal==='all'?n:s.minimum;
 const noun=mode==='find'?'skin':'set', plural=noun+'s';
 const verb=mode==='find'?'Obtain':'Complete';
 const target=n===0
   ?(s.goal==='all'?'every selected '+noun:'at least the specified number of selected '+plural)
   :s.goal==='all'
     ?(n===1?'the selected '+noun:'all '+n+' selected '+plural)
     :n===1?'the selected '+noun:'at least '+k+' of '+n+' selected '+plural;
 $('skin-goal-note').textContent=verb+' '+target+'.';
 $('skin-mean-note').textContent='Average tokens needed to '+verb.toLowerCase()+' '+target+'.';
 $('skin-empty').textContent=mode==='find'?'Select target skins to begin.':'Select target sets to begin.';
}
function schedule(){updateGuidance();cancelAnimationFrame(frame);frame=requestAnimationFrame(calculate);}
function calculate(){
 const s=state(), a=active(s), owned=mode==='complete'?s.owned&a:0;
 const configured=s.rolls.filter((roll,i)=>(a&(1<<i))&&!(owned&(1<<i))&&(roll.damage!==''||roll.hp!=='')).length;
 $('roll-toggle').textContent=showRolls?'Hide minimum rolls':'Show minimum rolls'+(configured?' ('+configured+' set)':'');
 $('skin-error').hidden=true;$('skin-set-results').hidden=true;
 $('skin-results').hidden=true;$('skin-empty').hidden=!!a;
 current=null;if(!a)return;
 try{
   const ps=s.rolls.map((roll,i)=>{
     if(!(a&(1<<i))||(owned&(1<<i)))return 0;
     return M.probability(roll.damage===''?null:Number(roll.damage),roll.hp===''?null:Number(roll.hp));
   });
   const selectedCount=maxCount(s), k=s.goal==='all'?selectedCount:s.minimum;
   const goal=mode==='find'?m=>M.count(m&a)>=k:m=>{
     let complete=0;
     for(let r=0;r<3;r++){const mask=7<<(3*r);if((s.rows&(1<<r))&&(m&mask)===mask)complete++;}
     return complete>=k;
   };
   current=M.model(ps,goal,owned);
   const p50=current.quantile(.5),p75=current.quantile(.75),p90=current.quantile(.9);
   $('skin-mean').textContent=fmt(current.mean);
   $('skin-p50').textContent=fmt(p50);$('skin-p75').textContent=fmt(p75);$('skin-p90').textContent=fmt(p90);
   $('skin-rewards').textContent='Expected rewards: '+dec(current.mean/256)+' set skins · '+dec(current.mean/64)+' +1% skins';
   $('skin-results').hidden=false;
   if(mode==='complete'){
     const body=$('skin-set-body');body.replaceChildren();
     group.sets.forEach((set,r)=>{
       if(!(s.rows&(1<<r)))return;
       const mask=7<<(3*r), single=M.model(ps.map((p,i)=>mask&(1<<i)?p:0),m=>(m&mask)===mask,owned&mask);
       const tr=make('tr');[set.name,fmt(single.mean),fmt(single.quantile(.9))].forEach(t=>tr.append(make('td','',t)));body.append(tr);
     });
     $('skin-set-results').hidden=false;
   }
   budget();
 }catch(err){$('skin-error').textContent=err.message;$('skin-error').hidden=false;current=null;}
}
function budget(){
 if(!current)return;
 const raw=$('skin-budget').value, budget=Number(raw), valid=raw!==''&&Number.isSafeInteger(budget)&&budget>=0;
 $('skin-budget-prob').textContent=valid?(100*current.cdf(budget)).toLocaleString('en-US',{maximumFractionDigits:2})+'%':'—';
 draw(valid?budget:null);
}
function draw(budget){
 const canvas=$('skin-chart'), w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const ratio=window.devicePixelRatio||1;canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
 const l=43,r=w-12,t=14,b=h-37,p99=current.quantile(.99),max=Math.max(1,p99,budget??0);
 const step=10**Math.floor(Math.log10(max/4||1)), tick=Math.ceil(max/4/step)*step, end=Math.min(Number.MAX_SAFE_INTEGER,Math.max(tick*4,1));
 const x=v=>l+(r-l)*v/end, y=v=>b-(b-t)*v;
 ctx.font='11px system-ui';ctx.fillStyle='#587681';ctx.strokeStyle='#dfebef';ctx.lineWidth=1;
 ctx.textAlign='right';ctx.textBaseline='middle';
 for(let i=0;i<=4;i++){
   const p=i/4;ctx.beginPath();ctx.moveTo(l,y(p));ctx.lineTo(r,y(p));ctx.stroke();ctx.fillText((p*100)+'%',l-5,y(p));
 }
 ctx.textAlign='center';ctx.textBaseline='top';
 const compact=n=>n>=1e6?dec(n/1e6)+'M':n>=1e3?dec(n/1e3)+'k':fmt(n);
 for(let i=0;i<=4;i++){const v=i*end/4;ctx.fillText(compact(v),x(v),b+5);}
 ctx.fillText('Tokens', (l+r)/2,h-14);
 ctx.beginPath();ctx.moveTo(l,b);
 for(let i=0;i<=160;i++){const v=Math.floor((i/160)*end);ctx.lineTo(x(v),y(current.cdf(v)));}
 ctx.lineTo(r,b);ctx.closePath();ctx.fillStyle='#dcedf6';ctx.fill();
 ctx.beginPath();for(let i=0;i<=160;i++){const v=Math.floor((i/160)*end);const a=x(v),z=y(current.cdf(v));if(i===0)ctx.moveTo(a,z);else ctx.lineTo(a,z);}
 ctx.strokeStyle='#1879ab';ctx.lineWidth=2.5;ctx.stroke();
 if(budget!==null){const bx=x(budget),by=y(current.cdf(budget));ctx.beginPath();ctx.setLineDash([4,4]);ctx.strokeStyle='#c98b38';ctx.lineWidth=1.5;ctx.moveTo(bx,b);ctx.lineTo(bx,by);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(bx,by,4,0,Math.PI*2);ctx.fillStyle='#c98b38';ctx.fill();}
}
function tab(id){
 const play=id==='play';$('play-page').hidden=!play;$('skin-page').hidden=play;
 for(const [el,active] of [[$('play-tab'),play],[$('skin-tab'),!play]]){el.setAttribute('aria-selected',String(active));el.tabIndex=active?0:-1;}
 if(!play)render();
}
$('play-tab').onclick=()=>tab('play');$('skin-tab').onclick=()=>tab('skin');
document.querySelector('.tool-tabs').addEventListener('keydown',e=>{
 if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const play=e.key==='Home'||(e.key!=='End'&&document.activeElement===$('skin-tab'));tab(play?'play':'skin');$(play?'play-tab':'skin-tab').focus();}
});
for(const g of groups){const option=make('option','',g.id+' — '+g.sets.map(s=>s.name).join(' / '));option.value=g.id;$('skin-group').append(option);}
$('skin-group').value=group.id;
$('skin-group').onchange=()=>{group=groups.find(g=>g.id===Number($('skin-group').value));render();};
$('find-mode').onclick=()=>{mode='find';render();};$('complete-mode').onclick=()=>{mode='complete';render();};
$('all-mode').onclick=()=>{state().goal='all';render();};$('atleast-mode').onclick=()=>{state().goal='atleast';render();};
$('skin-minimum').oninput=()=>{const e=$('skin-minimum');if(e.value!==''&&Number.isInteger(+e.value)&&+e.value>=1&&+e.value<=+e.max){state().minimum=+e.value;schedule();}};
$('skin-minimum').onchange=render;
$('roll-toggle').onclick=()=>{showRolls=!showRolls;render();};
$('skin-clear').onclick=()=>{states.delete(group.id+':'+mode);render();};
$('skin-budget').oninput=budget;window.addEventListener('resize',()=>{if(current)budget();});
})();
