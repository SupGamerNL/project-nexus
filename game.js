// Project Nexus v0.1 — player 0 = you, player 1 = AI
let S,CARDS=[],BYID={},DECK={},built=0;
const $=id=>document.getElementById(id), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SH={STD:'□',RST:'△',CIF:'◇',RDT:'◆'};
// Power grid: S.g > 0 is YOUR side, S.g < 0 is the AI's side (range -9..9)
const pw=p=>p?-S.g:S.g, tl=z=>z.c.l+z.m;
const log=m=>{$('log').textContent=(m+'\n'+$('log').textContent).slice(0,1300)};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const FX={draw:n=>`Draw ${n}.`,dmg:n=>`Deal ${n} damage.`,heal:n=>`Gain ${n} life.`,mill:n=>`Opponent mills ${n}.`,
 kill:n=>`Incinerate an enemy Specimen, TL ${n} or less.`,buff:n=>`Your strongest Specimen gets +${n} TL this turn.`,grid:n=>`Gain ${n} power.`};
const txt=c=>c.x||[(c.k||[]).includes('blk')?'Block.':'',...(c.f||[]).map(([a,n])=>FX[a](n))].join(' ').trim()||c.fl||'';
const isBlk=z=>z&&!z.tap&&(z.c.k||[]).includes('blk');

const win=(p,why)=>{S.over=(p?'AI wins':'You win')+` (${why})!`;log(S.over)};
const hurt=(p,n)=>{S.life[p]-=n;if(S.life[p]<=0)win(1-p,'life points')};
const draw=(p,n=1)=>{for(let i=0;i<n&&!S.over;i++){const c=S.deck[p].pop();if(!c)return win(1-p,'deck out');S.hand[p].push(c);if(!p)S.fresh.push(c.id)}};
const burn=(p,z)=>{const i=S.field[p].indexOf(z);if(i>=0){S.field[p][i]=null;S.inc[p].push(z.c);log(`${z.c.n} goes to the incinerator.`)}};
const best=(p,max=99)=>S.field[p].filter(z=>z&&tl(z)<=max).sort((a,b)=>tl(b)-tl(a))[0];

function fx(p,c,tg){const o=1-p;for(const[a,n]of c.f||[]){
 if(a=='draw')draw(p,n);
 if(a=='dmg')hurt(o,n);
 if(a=='heal')S.life[p]+=n;
 if(a=='mill')for(let i=0;i<n;i++){const m=S.deck[o].pop();if(m)S.inc[o].push(m)}
 if(a=='grid')S.g=Math.max(-9,Math.min(9,S.g+(p?-n:n)));
 if(a=='kill'){const z=tg&&S.field[o].includes(tg)?tg:best(o,n);if(z)burn(o,z)}
 if(a=='buff'){const z=tg&&S.field[p].includes(tg)?tg:best(p);if(z)z.m+=n}}}

function play(p,i,tg){const c=S.hand[p][i],z=S.field[p].indexOf(null);
 if(S.over||c.c>pw(p)+9||(c.t=='S'&&z<0))return;
 S.hand[p].splice(i,1);S.g+=(p?1:-1)*c.c;log(`${p?'AI':'You'} play ${c.n}.`);
 if(c.t=='S')S.field[p][z]={c,tap:false,sick:true,m:0};else S.inc[p].push(c);
 fx(p,c,tg);
 if(!S.over&&pw(p)<0)endTurn(true)} // power crossed to the other side: turn ends

function endTurn(forced){if(S.over)return;const p=S.turn;
 if(!forced&&pw(p)>=0)S.g=p?3:-3; // passing: opponent starts with 3 power
 S.field.forEach(a=>a.forEach(z=>z&&(z.m=0)));S.ph='end';startTurn(1-p)}

async function startTurn(p){const st=S;S.turn=p;S.ph='draw';draw(p);render();
 if(S.over)return;
 await sleep(350);if(S!==st||S.over)return;
 S.ph='feed';S.field[p].forEach(z=>z&&(z.tap=false,z.sick=false));render(); // feed: untap
 await sleep(350);if(S!==st||S.over)return;
 S.ph='main';log(`— ${p?'AI':'Your'} turn —`);render();
 if(p){await sleep(700);if(S===st)ai()}}

const choose=(t,list,no='Cancel')=>new Promise(r=>{const q=$('ask');q.hidden=false;q.innerHTML=`<p>${t}</p>`;
 const add=(x,v)=>{const b=document.createElement('button');b.textContent=x;b.onclick=()=>{q.hidden=true;r(v)};q.append(b)};
 list.forEach(z=>add(`${z.c.n} (TL ${tl(z)})`,z));add(no,null)});
const pickBlock=(o,a)=>{const bl=S.field[o].filter(isBlk);if(!bl.length)return null;
 if(o)return bl.filter(z=>tl(z)>=tl(a)).sort((x,y)=>tl(x)-tl(y))[0]||(S.life[1]<=2?bl[0]:null);
 return choose(`${a.c.n} (TL ${tl(a)}) attacks! Block?`,bl,'No block')};

async function attack(p,a){const o=1-p;a.tap=true;log(`${a.c.n} attacks!`);render();
 const d=await pickBlock(o,a);
 if(d){log(`${d.c.n} blocks.`);const x=tl(a),y=tl(d);if(x>=y)burn(o,d);if(y>=x)burn(p,a)} // higher TL wins, tie = both
 else hurt(o,1);
 render()}

async function ai(){
 for(let n=0;n<9&&!S.over&&S.turn==1;n++){
  const h=S.hand[1].map((c,i)=>({c,i})).filter(x=>x.c.c<=pw(1)&&(x.c.t=='E'||S.field[1].includes(null))).sort((a,b)=>b.c.c-a.c.c);
  if(!h.length)break;play(1,h[0].i);render();await sleep(600)}
 if(S.over||S.turn!=1)return;S.ph='survive';render();await sleep(450);
 for(const z of [...S.field[1]]){if(S.over||S.turn!=1)return;
  if(!z||!S.field[1].includes(z)||z.tap||z.sick)continue;
  if(S.field[0].filter(isBlk).every(x=>tl(x)<=tl(z))){await attack(1,z);await sleep(700)}}
 if(!S.over&&S.turn==1)endTurn()}

let manual=true;
const group=a=>{const m=new Map();a.forEach((c,i)=>{const g=m.get(c.id);g?g.n++:m.set(c.id,{c,i,n:1})});return[...m.values()]};
const stk=n=>n>2?'s3':n>1?'s2':'',qty=n=>n>1?`<b class="qty">×${n}</b>`:'';
const card=(c,t)=>{const sp=c.t=='S';
 return `<div class="card ${c.t}"><div class="in"><div class="nm"><span>${c.n}${c.al?' / '+c.al:''}</span><i class="co">${c.c}</i></div><div class="art">${c.a?`<img src="${c.a}" alt="">`:'Card Art'}<b class="rar ${c.r}" title="${c.r}">${SH[c.r]||'?'}</b></div><div class="st">${sp?`<span class="tl">${t} TL</span><span class="bio">${c.s} ${c.b} · ${c.p}</span>`:'<span class="bio">Experiment</span>'}</div><div class="tx"><p>${txt(c)}</p></div><div class="ft"><span>${c.id}</span><span>${c.by||''}</span></div></div></div>`};
const piles=p=>{const i=S.inc[p],top=i[i.length-1];
 return `<div class="piles"><div class="pile" data-pile="d${p}"><div class="card back"><div class="in">NEXUS</div></div><small>Deck ${S.deck[p].length}</small></div><div class="pile" data-pile="i${p}">${top?card(top,top.l):'<div class="slot" data-n="INCINERATOR"></div>'}<small>Incinerator ${i.length}</small></div></div>`};
const side=p=>`<div class="half"><div class="stat"><b>${S.life[p]}</b><span>Life</span><em>Hand ${S.hand[p].length}</em></div><div class="zones">${S.field[p].map((z,i)=>`<div class="slot ${z&&z.tap?'tap':''} ${z&&z.sick?'sick':''} ${!p&&z&&!z.tap&&!z.sick&&S.ph=='survive'&&!S.turn&&!S.over?'can':''}" ${p?'':`data-z=${i}`} data-n="CELL 0${i+1}">${z?card(z.c,tl(z)):''}</div>`).join('')}</div>${piles(p)}</div>`;
function render(){
 const ok=c=>S.turn==0&&S.ph=='main'&&!S.over&&c.c<=pw(0)+9&&(c.t=='E'||S.field[0].includes(null));
 $('p1').innerHTML=side(1);
 $('p0').innerHTML=side(0)+`<div class="hand">${group(S.hand[0]).map(g=>`<div data-h=${g.i} class="stk ${stk(g.n)} ${ok(g.c)?'ok':''} ${S.fresh.includes(g.c.id)?'drawn':''}">${card(g.c,g.c.l)}${qty(g.n)}</div>`).join('')}</div>`;
 $('gauge').innerHTML='<i>AI</i>'+Array.from({length:19},(_,i)=>{const v=i-9;return `<span class="${v==S.g?'on':v<0?'a':v>0?'y':''}">${Math.abs(v)}</span>`}).join('')+'<i>You</i>';
 const dk=document.querySelector('[data-pile="d0"] .card');
 if(dk&&S.fresh.length){const f=dk.getBoundingClientRect();document.querySelectorAll('.hand .drawn').forEach((el,i)=>{const r=el.getBoundingClientRect();
  el.animate([{transform:`translate(${f.left-r.left}px,${f.top-r.top}px) scale(.7)`,opacity:.2},{transform:'none',opacity:1}],{duration:480,delay:i*90,easing:'ease-out',fill:'backwards'})})}
 S.fresh=[];
 $('phase').textContent=S.over||(S.turn?'AI turn':'Your turn');
 const T=[['draw','Draw'],['feed','Feed'],['main','Main'],['survive','Survive'],['end','End']];
 $('track').innerHTML=T.map(([k,n],i)=>`${i?`<i>${i==3?'⇄':'›'}</i>`:''}<span class="${k} ${k==S.ph?'on':''}">${n}</span>`).join('');
 document.body.dataset.ph=S.ph;
 $('bSurv').classList.toggle('on',S.ph=='survive'&&!S.turn);$('bMain').classList.toggle('on',S.ph=='main'&&!S.turn)}

function view(k){const p=+k[1],d=k[0]=='d';
 if(d&&p)return; // the AI's deck stays hidden
 const l=d?[...S.deck[0]].sort((a,b)=>a.n.localeCompare(b.n)):[...S.inc[p]].reverse(),v=$('view');
 v.hidden=false;v.innerHTML=`<div class="vp"><div class="vh"><div><h2>${p?"AI's":'Your'} ${d?'Deck':'Incinerator'}</h2><small>${d?'Sorted A–Z, draw order hidden':'Newest card first'} · click here or outside to close</small></div><span class="chip">${l.length} cards</span><span class="x">✕ Close</span></div><div class="grid">${group(l).map(g=>`<div class="stk ${stk(g.n)}">${card(g.c,g.c.l)}${qty(g.n)}</div>`).join('')||'<p>Empty.</p>'}</div></div>`}
const shut=()=>{$('view').hidden=true;$('deck').hidden=true};
$('view').onclick=e=>{if(e.target.closest('.vh')||!e.target.closest('.vp'))shut()};
document.onkeydown=e=>{if(e.key=='Escape')shut()};
let zt;
const zoomOf=e=>{const r=e.target.closest('[data-cid]');if(r){const c=BYID[r.dataset.cid];return card(c,c.l)}const c=e.target.closest('.card');return c&&!c.classList.contains('back')&&!c.closest('#zoom')?c.outerHTML:null};
document.onmouseover=e=>{const h=zoomOf(e);if(h){clearTimeout(zt);$('zoom').innerHTML=h}};
document.onmouseout=e=>{if(zoomOf(e)){clearTimeout(zt);zt=setTimeout(()=>$('zoom').innerHTML='',150)}};

async function humanPlay(i){const c=S.hand[0][i];let tg;
 if(manual){const[a,n]=(c.f||[]).find(([a])=>a=='kill'||a=='buff')||[];
  if(a){const o=a=='kill'?S.field[1].filter(z=>z&&tl(z)<=n):S.field[0].filter(Boolean);
   if(o.length){tg=await choose(`Choose a target for ${c.n}`,o);if(!tg)return}}}
 play(0,i,tg)}

$('board').onclick=async e=>{const pl=e.target.closest('[data-pile]');if(pl)return view(pl.dataset.pile);
 if(S.over||S.turn||S.busy)return;
 const h=e.target.closest('[data-h]'),z=e.target.closest('[data-z]');
 if(h&&h.classList.contains('ok')&&S.ph=='main'){S.busy=1;await humanPlay(+h.dataset.h);S.busy=0;render()}
 if(z&&S.ph=='survive'){const f=S.field[0][+z.dataset.z];
  if(f&&!f.tap&&!f.sick){S.busy=1;await attack(0,f);S.busy=0}}};
const mine=()=>!S.turn&&!S.over&&!S.busy;
$('bSurv').onclick=()=>{if(mine()){S.ph='survive';render()}};
$('bMain').onclick=()=>{if(mine()){S.ph='main';render()}};
$('bEnd').onclick=()=>{if(mine())endTurn()};
$('bMan').onclick=()=>{manual=!manual;$('bMan').textContent='Manual targeting: '+(manual?'On':'Off')};
$('bNew').onclick=()=>init();

// ---------- deck storage + builder ----------
const store={get:()=>{try{return JSON.parse(localStorage.getItem('nexus.decks'))||{}}catch{return{}}},set:o=>{try{localStorage.setItem('nexus.decks',JSON.stringify(o))}catch{}}};
const active=()=>{try{return localStorage.getItem('nexus.active')||''}catch{return''}};
const setActive=n=>{try{localStorage.setItem('nexus.active',n)}catch{}};
const esc=t=>t.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const total=d=>Object.values(d).reduce((a,b)=>a+b,0);
const valid=d=>total(d)==50&&Object.entries(d).every(([id,n])=>BYID[id]&&n<=4); // 50 cards, max 4 per setcode
const starter=()=>{const d={};CARDS.forEach((c,i)=>d[c.id]=i<2?3:2);return d};
const expand=d=>shuffle(Object.entries(d).flatMap(([id,n])=>BYID[id]?Array(n).fill(BYID[id]):[]));
let bf={q:'',t:''};
const say=t=>$('bmsg').textContent=t;
function drawPool(){const g=$('bpool'),st=g.scrollTop;
 g.innerHTML=CARDS.filter(c=>(!bf.t||c.t==bf.t)&&(!bf.q||[c.n,c.s,c.b,c.p,c.id].join(' ').toLowerCase().includes(bf.q))).map(c=>{const n=DECK[c.id]||0;
  return `<div class="pc ${n>=4?'max':''}" data-id="${c.id}">${card(c,c.l)}${n?`<b class="qty">×${n}</b>`:''}</div>`}).join('')||'<p>No matches.</p>';g.scrollTop=st}
function drawList(){const l=Object.keys(DECK).map(i=>BYID[i]).filter(Boolean).sort((a,b)=>(a.t==b.t?0:a.t=='S'?-1:1)||a.c-b.c||a.n.localeCompare(b.n));
 $('blist').innerHTML=l.map(c=>`<div class="row" data-cid="${c.id}"><span class="rc">${c.c}</span><span class="rn">${c.n}</span><span class="rr ${c.r}">${SH[c.r]}</span><button data-a="-" data-id="${c.id}">−</button><b>${DECK[c.id]}</b><button data-a="+" data-id="${c.id}">+</button></div>`).join('')||'<p>Empty. Click cards to add them.</p>'}
function refreshB(){$('bstat').textContent=`${total(DECK)} / 50${valid(DECK)?' ✓':''}`;drawPool();drawList();
 $('bsel').innerHTML='<option value="">Saved decks…</option>'+Object.keys(store.get()).map(n=>`<option value="${esc(n)}"${n==active()?' selected':''}>${esc(n)}</option>`).join('')}
function addCard(id,d){const n=(DECK[id]||0)+d;if(d>0&&(n>4||total(DECK)>=50))return say(n>4?'Max 4 copies per setcode.':'Deck is full (50 cards).');
 if(n<=0)delete DECK[id];else DECK[id]=n;say('');refreshB()}
function saveDeck(){const n=$('bname').value.trim()||'My Deck',o=store.get();o[n]={...DECK};store.set(o);setActive(n);$('bname').value=n;refreshB();
 say(valid(DECK)?`Saved “${n}”. It will be used in new games.`:`Saved “${n}” as a work in progress. It needs exactly 50 cards to be played.`)}
function builder(){const v=$('deck');v.hidden=false;
 if(!built){DECK={...(store.get()[active()]||starter())};built=1}
 v.innerHTML=`<div class="vp"><div class="vh"><div><h2>Deck Builder</h2><small>Click a card to add · right-click to remove · max 4 per setcode · exactly 50 to play</small></div><span class="chip" id="bstat"></span><span class="x" id="bx">✕ Close</span></div>
 <div class="bb"><div class="bpool"><div class="bf"><input id="bq" placeholder="Search name, stage, bioform, phenotype…"><button data-f="">All</button><button data-f="S">Specimens</button><button data-f="E">Experiments</button></div><div class="grid" id="bpool"></div></div>
 <div class="blist"><div class="bn"><input id="bname" maxlength="24" placeholder="Deck name"><button id="bsave">Save</button></div>
 <div class="bn"><select id="bsel"></select><button id="bload">Load</button><button id="bdel">Delete</button></div>
 <div id="blist"></div><small id="bmsg"></small><div class="bn"><button id="bclr">Clear</button><button id="bstart">Save &amp; Play</button></div></div></div></div>`;
 $('bname').value=active()||'My Deck';refreshB()}
$('deck').onclick=e=>{const v=$('deck'),t=e.target;if(t===v||t.closest('#bx')){v.hidden=true;return}
 const pc=t.closest('.pc'),b=t.closest('[data-a]'),f=t.closest('[data-f]');
 if(pc)addCard(pc.dataset.id,1);else if(b)addCard(b.dataset.id,b.dataset.a=='+'?1:-1);
 else if(f){bf.t=f.dataset.f;drawPool()}
 else if(t.id=='bsave')saveDeck();
 else if(t.id=='bload'){const n=$('bsel').value;if(n){DECK={...store.get()[n]};setActive(n);$('bname').value=n;refreshB();say(`Loaded “${n}”.`)}}
 else if(t.id=='bdel'){const n=$('bsel').value,o=store.get();if(n){delete o[n];store.set(o);if(active()==n)setActive('');refreshB();say(`Deleted “${n}”.`)}}
 else if(t.id=='bclr'){DECK={};say('');refreshB()}
 else if(t.id=='bstart'){if(!valid(DECK))return say(`Needs exactly 50 cards, max 4 per setcode (now ${total(DECK)} / 50).`);saveDeck();v.hidden=true;init()}};
$('deck').oncontextmenu=e=>{const pc=e.target.closest('.pc');if(pc){e.preventDefault();addCard(pc.dataset.id,-1)}};
$('deck').oninput=e=>{if(e.target.id=='bq'){bf.q=e.target.value.toLowerCase();drawPool()}};
$('bDeck').onclick=builder;

async function init(){
 try{if(!CARDS.length){const d=await(await fetch('cards.json')).json();
   CARDS=d.cards.map((c,i)=>({...c,id:c.id||d.set+'-'+String(i+1).padStart(3,'0')}));BYID=Object.fromEntries(CARDS.map(c=>[c.id,c]))}
  const sv=store.get()[active()],pd=sv&&valid(sv)?sv:starter();
  S={deck:[expand(pd),expand(starter())],hand:[[],[]],field:[[null,null,null,null],[null,null,null,null]],inc:[[],[]],life:[6,6],g:0,turn:0,ph:'main',over:0,fresh:[]};
  S.hand.forEach((h,i)=>{for(let k=0;k<4;k++)h.push(S.deck[i].pop())});S.fresh=S.hand[0].map(c=>c.id);
  $('log').textContent='';startTurn(0)}
 catch{S={};$('log').textContent='Could not load cards.json. Open the game through GitHub Pages or a local server, not by double-clicking index.html.'}}
init();
