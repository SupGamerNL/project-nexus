// Project Nexus v0.1 — player 0 = you, player 1 = AI
let S,CARDS=[],BYID={},DECK={},built=0,fromMenu=0;
const OD={vol:70,snd:1,spd:1,zoom:1,manual:1,log:1,confirm:0,diff:'normal'};
let O={...OD,...(()=>{try{return JSON.parse(localStorage.getItem('nexus.opts'))||{}}catch{return{}}})()};
const saveO=()=>{try{localStorage.setItem('nexus.opts',JSON.stringify(O))}catch{}};
const applyO=()=>{document.body.classList.toggle('nolog',!O.log);$('bMan').textContent='Manual targeting: '+(O.manual?'On':'Off')};
let ac;
function sfx(f,d=.12,type='square',v=.12){if(!O.snd||!O.vol)return;
 try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.value=f;
  g.gain.setValueAtTime(v*O.vol/100,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d)}catch{}}
const $=id=>document.getElementById(id), sleep=ms=>new Promise(r=>setTimeout(r,ms*O.spd));
// rarity symbols are drawn as SVG shapes (same stroke, size and style), not text characters
const sym=r=>{const p={STD:'<rect x="3" y="3" width="14" height="14"/>',RST:'<polygon points="10,2.5 18,17 2,17"/>',CIF:'<polygon points="10,2 18,10 10,18 2,10"/>',RDT:'<polygon points="10,2 18,10 10,18 2,10" fill="currentColor"/>'}[r];
 return `<svg class="sy" viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="miter">${p}</svg>`};
const RN={STD:'Standard',RST:'Restricted',CIF:'Classified',RDT:'Redacted'};
const SH={STD:sym('STD'),RST:sym('RST'),CIF:sym('CIF'),RDT:sym('RDT')};
// Power grid: S.g > 0 is YOUR side, S.g < 0 is the AI's side (range -9..9)
const pw=p=>p?-S.g:S.g, tl=z=>z.c.l+z.m;
const log=m=>{$('log').textContent=(m+'\n'+$('log').textContent).slice(0,1300)};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const FX={draw:n=>`Draw ${n}.`,dmg:n=>`Deal ${n} damage.`,heal:n=>`Gain ${n} life.`,mill:n=>`Opponent mills ${n}.`,
 kill:n=>`Incinerate an enemy Specimen, TL ${n} or less.`,buff:n=>`Your strongest Specimen gets +${n} TL this turn.`,grid:n=>`Gain ${n} power.`};
const txt=c=>c.x||[(c.k||[]).includes('blk')?'Block.':'',...(c.f||[]).map(([a,n])=>FX[a](n))].join(' ').trim()||c.fl||'';
const isBlk=z=>z&&!z.tap&&(z.c.k||[]).includes('blk');

const win=(p,why)=>{sfx(p?150:700,.5,'triangle');S.over=(p?'AI wins':'You win')+` (${why})!`;log(S.over)};
const hurt=(p,n)=>{sfx(110,.25,'sawtooth');S.life[p]-=n;if(S.life[p]<=0)win(1-p,'life points')};
const draw=(p,n=1)=>{for(let i=0;i<n&&!S.over;i++){const c=S.deck[p].pop();if(!c)return win(1-p,'deck out');S.hand[p].push(c);if(!p){S.fresh.push(c.id);sfx(560,.07,'sine')}}};
const burn=(p,z)=>{const i=S.field[p].indexOf(z);if(i>=0){S.field[p][i]=null;S.inc[p].push(z.c);sfx(90,.18);log(`${z.c.n} goes to the incinerator.`)}};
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
 S.hand[p].splice(i,1);sfx(300,.1);S.g+=(p?1:-1)*c.c;log(`${p?'AI':'You'} play ${c.n}.`);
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
 if(o&&O.diff=='easy'&&Math.random()<.5)return null;
 if(o)return bl.filter(z=>tl(z)>=tl(a)).sort((x,y)=>tl(x)-tl(y))[0]||(S.life[1]<=2?bl[0]:null);
 return choose(`${a.c.n} (TL ${tl(a)}) attacks! Block?`,bl,'No block')};

async function attack(p,a){const o=1-p;a.tap=true;sfx(180,.15,'sawtooth');log(`${a.c.n} attacks!`);render();
 const d=await pickBlock(o,a);
 if(d){log(`${d.c.n} blocks.`);const x=tl(a),y=tl(d);if(x>=y)burn(o,d);if(y>=x)burn(p,a)} // higher TL wins, tie = both
 else hurt(o,1);
 render()}

async function ai(){
 for(let n=0;n<9&&!S.over&&S.turn==1;n++){
  const h=S.hand[1].map((c,i)=>({c,i})).filter(x=>x.c.c<=pw(1)&&(x.c.t=='E'||S.field[1].includes(null))).sort((a,b)=>b.c.c-a.c.c);
  if(!h.length)break;if(O.diff=='easy'){shuffle(h);if(Math.random()<.3)break}play(1,h[0].i);render();await sleep(600)}
 if(S.over||S.turn!=1)return;S.ph='survive';render();await sleep(450);
 for(const z of [...S.field[1]]){if(S.over||S.turn!=1)return;
  if(!z||!S.field[1].includes(z)||z.tap||z.sick)continue;
  if(S.field[0].filter(isBlk).every(x=>tl(x)<=tl(z))){await attack(1,z);await sleep(700)}}
 if(!S.over&&S.turn==1)endTurn()}

const group=a=>{const m=new Map();a.forEach((c,i)=>{const g=m.get(c.id);g?g.n++:m.set(c.id,{c,i,n:1})});return[...m.values()]};
const stk=n=>n>2?'s3':n>1?'s2':'',qty=n=>n>1?`<b class="qty">×${n}</b>`:'';
const card=(c,t)=>{const sp=c.t=='S';
 return `<div class="card ${c.t}"><div class="in"><div class="nm"><span>${c.n}${c.al?' / '+c.al:''}</span><i class="co">${c.c}</i></div><div class="art">${c.a?`<img src="${c.a}" alt="">`:'Card Art'}<b class="rar ${c.r}" title="${RN[c.r]||c.r}">${SH[c.r]||'?'}</b></div><div class="st">${sp?`<span class="tl">${t} TL</span><span class="bio">${c.s} ${c.b} · ${c.p}</span>`:'<span class="bio">Experiment</span>'}</div><div class="tx"><p>${txt(c)}</p></div><div class="ft"><span>${c.id}</span><span>${c.by||''}</span></div></div></div>`};
const piles=p=>{const i=S.inc[p],top=i[i.length-1];
 return `<div class="piles"><div class="pile" data-pile="d${p}"><div class="card back"><div class="in">NEXUS</div></div><small>Deck ${S.deck[p].length}</small></div><div class="pile" data-pile="i${p}">${top?card(top,top.l):'<div class="slot" data-n="INCINERATOR"></div>'}<small>Incinerator ${i.length}</small></div></div>`};
const side=p=>`<div class="half"><div class="stat"><b>${S.life[p]}</b><span>Life</span><em>Hand ${S.hand[p].length}</em></div><div class="zones">${S.field[p].map((z,i)=>`<div class="slot ${z&&z.tap?'tap':''} ${z&&z.sick?'sick':''} ${!p&&z&&!z.tap&&!z.sick&&S.ph=='survive'&&!S.turn&&!S.over?'can':''}" ${p?'':`data-z=${i}`} data-n="CELL 0${i+1}">${z?card(z.c,tl(z)):''}</div>`).join('')}</div>${piles(p)}</div>`;
function render(){
 const ok=c=>S.turn==0&&S.ph=='main'&&!S.over&&c.c<=pw(0)+9&&(c.t=='E'||S.field[0].includes(null));
 $('p1').innerHTML=side(1);
 $('p0').innerHTML=side(0)+`<div class="hand">${group(S.hand[0]).map(g=>`<div data-h=${g.i} class="stk ${stk(g.n)} ${ok(g.c)?'ok':''} ${S.fresh.includes(g.c.id)?'drawn':''}">${card(g.c,g.c.l)}${qty(g.n)}</div>`).join('')}</div>`;
 $('gauge').innerHTML='<i>AI</i>'+Array.from({length:19},(_,i)=>{const v=i-9;return `<span class="${v==S.g?'on':v<0?'a':v>0?'y':''}">${Math.abs(v)}</span>`}).join('')+'<i>You</i>';
 const dk=document.querySelector('[data-pile="d0"] .card');
 if(dk&&S.fresh.length&&O.spd){const f=dk.getBoundingClientRect();document.querySelectorAll('.hand .drawn').forEach((el,i)=>{const r=el.getBoundingClientRect();
  el.animate([{transform:`translate(${f.left-r.left}px,${f.top-r.top}px) scale(.7)`,opacity:.2},{transform:'none',opacity:1}],{duration:480*O.spd,delay:i*90*O.spd,easing:'ease-out',fill:'backwards'})})}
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
const hideDeck=()=>{$('deck').hidden=true;document.body.classList.remove('indeck')};
const closeDeck=()=>{hideDeck();if(fromMenu){fromMenu=0;menu()}};
const shut=()=>{$('view').hidden=true;closeDeck()};
$('view').onclick=e=>{if(e.target.closest('.vh')||!e.target.closest('.vp'))shut()};
document.onkeydown=e=>{if(e.key=='Escape')shut()};
let zt;
const zoomOf=e=>{if(!O.zoom&&!e.target.closest('#deck,#view'))return null;const r=e.target.closest('[data-cid]');if(r){const c=BYID[r.dataset.cid];return card(c,c.l)}const c=e.target.closest('.card');return c&&!c.classList.contains('back')&&!c.closest('#zoom')?c.outerHTML:null};
document.onmouseover=e=>{const h=zoomOf(e);if(h){clearTimeout(zt);$('zoom').innerHTML=h}};
document.onmouseout=e=>{if(zoomOf(e)){clearTimeout(zt);zt=setTimeout(()=>$('zoom').innerHTML='',150)}};

async function humanPlay(i){const c=S.hand[0][i];let tg;
 if(O.manual){const[a,n]=(c.f||[]).find(([a])=>a=='kill'||a=='buff')||[];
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
const yesno=t=>new Promise(r=>{const q=$('ask');q.hidden=false;q.innerHTML=`<p>${t}</p>`;[['Yes, end turn',1],['No',0]].forEach(([x,v])=>{const b=document.createElement('button');b.textContent=x;b.onclick=()=>{q.hidden=true;r(v)};q.append(b)})});
$('bEnd').onclick=async()=>{if(!mine())return;
 if(O.confirm&&S.hand[0].some(c=>c.c<=pw(0)&&(c.t=='E'||S.field[0].includes(null)))){S.busy=1;const ok=await yesno('You can still play a card. End your turn anyway?');S.busy=0;if(!ok)return}
 endTurn()};
$('bMan').onclick=()=>{O.manual=+!O.manual;saveO();applyO()};
$('bMenu').onclick=()=>{hideDeck();fromMenu=0;menu()};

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
 $('blist').innerHTML=l.map(c=>`<div class="row" data-cid="${c.id}"><span class="rc">${c.c}</span><span class="rn">${c.n}</span><span class="rr ${c.r}" title="${RN[c.r]}">${SH[c.r]}</span><button data-a="-" data-id="${c.id}">−</button><b>${DECK[c.id]}</b><button data-a="+" data-id="${c.id}">+</button></div>`).join('')||'<p>Empty. Click cards to add them.</p>'}
function refreshB(){$('bstat').textContent=`${total(DECK)} / 50${valid(DECK)?' ✓':''}`;drawPool();drawList();
 $('bsel').innerHTML='<option value="">Saved decks…</option>'+Object.keys(store.get()).map(n=>`<option value="${esc(n)}"${n==active()?' selected':''}>${esc(n)}</option>`).join('')}
function addCard(id,d){const n=(DECK[id]||0)+d;if(d>0&&(n>4||total(DECK)>=50))return say(n>4?'Max 4 copies per setcode.':'Deck is full (50 cards).');
 if(n<=0)delete DECK[id];else DECK[id]=n;say('');refreshB()}
function saveDeck(){const n=$('bname').value.trim()||'My Deck',o=store.get();o[n]={...DECK};store.set(o);setActive(n);$('bname').value=n;refreshB();
 say(valid(DECK)?`Saved “${n}”. It will be used in new games.`:`Saved “${n}” as a work in progress. It needs exactly 50 cards to be played.`)}
function builder(){const v=$('deck');v.hidden=false;document.body.classList.add('indeck');
 if(!built){DECK={...(store.get()[active()]||starter())};built=1}
 v.innerHTML=`<div class="vp"><div class="vh"><div><h2>Deck Builder</h2><small>Click a card to add · right-click to remove · max 4 per setcode · exactly 50 to play</small></div><span class="chip" id="bstat"></span><span class="x" id="bx">✕ Close</span></div>
 <div class="bb"><div class="bpool"><div class="bf"><input id="bq" placeholder="Search name, stage, bioform, phenotype…"><button data-f="">All</button><button data-f="S">Specimens</button><button data-f="E">Experiments</button></div><div class="grid" id="bpool"></div></div>
 <div class="blist"><div class="bn"><input id="bname" maxlength="24" placeholder="Deck name"><button id="bsave">Save</button></div>
 <div class="bn"><select id="bsel"></select><button id="bload">Load</button><button id="bdel">Delete</button></div>
 <div id="blist"></div><small id="bmsg"></small><div class="bn"><button id="bclr">Clear</button><button id="bstart">Save &amp; Play</button></div></div></div></div>`;
 $('bname').value=active()||'My Deck';refreshB()}
$('deck').onclick=e=>{const v=$('deck'),t=e.target;if(t===v||t.closest('#bx')){closeDeck();return}
 const pc=t.closest('.pc'),b=t.closest('[data-a]'),f=t.closest('[data-f]');
 if(pc)addCard(pc.dataset.id,1);else if(b)addCard(b.dataset.id,b.dataset.a=='+'?1:-1);
 else if(f){bf.t=f.dataset.f;drawPool()}
 else if(t.id=='bsave')saveDeck();
 else if(t.id=='bload'){const n=$('bsel').value;if(n){DECK={...store.get()[n]};setActive(n);$('bname').value=n;refreshB();say(`Loaded “${n}”.`)}}
 else if(t.id=='bdel'){const n=$('bsel').value,o=store.get();if(n){delete o[n];store.set(o);if(active()==n)setActive('');refreshB();say(`Deleted “${n}”.`)}}
 else if(t.id=='bclr'){DECK={};say('');refreshB()}
 else if(t.id=='bstart'){if(!valid(DECK))return say(`Needs exactly 50 cards, max 4 per setcode (now ${total(DECK)} / 50).`);saveDeck();hideDeck();init()}};
$('deck').oncontextmenu=e=>{const pc=e.target.closest('.pc');if(pc){e.preventDefault();addCard(pc.dataset.id,-1)}};
$('deck').oninput=e=>{if(e.target.id=='bq'){bf.q=e.target.value.toLowerCase();drawPool()}};
$('bDeck').onclick=()=>{fromMenu=0;builder()};

async function loadCards(){if(CARDS.length)return;
 const d=await(await fetch('cards.json')).json();
 CARDS=d.cards.map((c,i)=>({...c,id:c.id||d.set+'-'+String(i+1).padStart(3,'0')}));BYID=Object.fromEntries(CARDS.map(c=>[c.id,c]))}
async function init(){
 try{await loadCards();
  const sv=store.get()[active()],pd=sv&&valid(sv)?sv:starter();
  S={deck:[expand(pd),expand(starter())],hand:[[],[]],field:[[null,null,null,null],[null,null,null,null]],inc:[[],[]],life:[6,6],g:0,turn:0,ph:'main',over:0,fresh:[]};
  S.hand.forEach((h,i)=>{for(let k=0;k<4;k++)h.push(S.deck[i].pop())});S.fresh=S.hand[0].map(c=>c.id);
  $('log').textContent='';$('menu').hidden=true;startTurn(0)}
 catch{S={};menu()}}

// ---------- main menu, rules, options ----------
const RULES=`<h3>Goal</h3><p>Reduce your opponent's Life from 6 to 0. You also lose if you have to draw from an empty deck, which Mill effects can cause.</p>
<h3>Setup</h3><p>A deck has exactly 50 cards, with at most 4 copies per setcode (copies are counted by setcode, not by card name). Each player starts with 6 Life and 4 cards in hand. Both players draw 1 card every turn, including whoever goes first.</p>
<h3>Turn Phases</h3><ul><li><b>Draw</b>: draw 1 card.</li><li><b>Feed</b>: your Specimens untap and shake off summoning sickness.</li><li><b>Main</b>: play Specimens and Experiments.</li><li><b>Survive</b>: the battle phase. Attack with untapped Specimens. You can switch between Main and Survive as often as you like.</li><li><b>End</b>: temporary bonuses wear off and the turn passes.</li></ul>
<h3>The Power Grid</h3><p>Both players share one gauge that runs 9 – 0 – 9. Playing a card moves the marker toward your opponent by that card's power cost. If the marker moves past 0 onto your opponent's side, your turn ends immediately and they start with that much power. A card may cost more than you have, as long as the marker stays within 9 on your opponent's side. If you end your turn voluntarily, the marker is set to 3 on your opponent's side.</p>
<h3>Card Types</h3><ul><li><b>Specimens</b> sit in one of your four cells. A Specimen cannot attack on the turn it is played (summoning sickness). Some have a Block ability and some have an effect when played.</li><li><b>Experiments</b> are played from your hand anywhere on your side, resolve their effect, then go to the incinerator.</li></ul>
<h3>Combat</h3><p>Attack by clicking an untapped Specimen during the Survive phase. The attacker taps. The defender may block with an untapped Specimen that has Block. Compare Threat Levels (TL): the higher TL wins and the lower one goes to the incinerator, and if they are equal both go. An unblocked attack deals 1 damage to the opponent.</p>
<h3>Reading a Card</h3><p>Top: name (and alias) and power cost. Under the art: rarity symbol. Middle row: TL and the type line, written as <i>Stage Bioform · Phenotype</i>. Below: effect or flavor text. Bottom: setcode and art credit.</p>
<h3>Clearance Levels</h3><ul><li><span class="rr STD">${SH.STD}</span> white, STD (Standard): common</li><li><span class="rr RST">${SH.RST}</span> steel-blue, RST (Restricted): uncommon</li><li><span class="rr CIF">${SH.CIF}</span> amber, CIF (Classified): rare</li><li><span class="rr RDT">${SH.RDT}</span> crimson, RDT (Redacted): super rare</li></ul>
<h3>Bioforms and Tags</h3><ul><li><b>Bioforms:</b> human, canine, galline, ursine, leporine, synthoid, amalgam.</li><li><b>Phenotypes:</b> infected, mutated, vector, cadaver, cyborg, robot, android, anomaly.</li><li><b>Stages:</b> child, teen, adult, unidentified.</li></ul>
<h3>Effect Glossary</h3><ul><li><b>Draw N</b>: draw cards. <b>Deal N</b>: damage to the opponent. <b>Gain N life</b>.</li><li><b>Mill N</b>: the top N cards of the opponent's deck go to their incinerator.</li><li><b>Incinerate</b>: destroy an enemy Specimen with TL N or less.</li><li><b>+N TL</b>: boost one of your Specimens until end of turn. <b>Gain N power</b>: move the grid marker toward your side.</li></ul>
<h3>Controls</h3><ul><li>Hover any card to preview it. Click a card in your hand to play it.</li><li>Press Survive, then click one of your Specimens to attack.</li><li>Click the deck or incinerator piles to view them.</li></ul>`;
const tog=(k,l)=>`<div class="orow"><span>${l}</span><button class="${O[k]?'on':''}" data-o="${k}">${O[k]?'On':'Off'}</button></div>`;
const seg=(k,l,a)=>`<div class="orow"><span>${l}</span><span class="seg">${a.map(([v,n])=>`<button class="${O[k]==v?'on':''}" data-o="${k}" data-v="${v}">${n}</button>`).join('')}</span></div>`;
const optsHTML=()=>[
 `<div class="orow"><span>Master volume <b id="vv">${O.vol}</b></span><input type="range" min="0" max="100" value="${O.vol}" data-r="1"></div>`,
 tog('snd','Sound effects'),
 seg('spd','Animation speed',[[1,'Normal'],[.5,'Fast'],[0,'Off']]),
 seg('diff','AI difficulty',[['easy','Easy'],['normal','Normal']]),
 tog('zoom','Card preview on hover'),tog('manual','Manual targeting for effects'),tog('confirm','Confirm before ending a turn with playable cards'),tog('log','Show event log'),
 `<div class="orow"><span>Fullscreen</span><button data-m="full">Toggle fullscreen</button></div>`,
 `<div class="orow"><span>Saved decks</span><button data-m="wipe">Delete all saved decks</button></div>`,
 `<div class="orow"><span>Defaults</span><button data-m="reset">Reset options</button></div>`].join('');
function menu(v='main'){const m=$('menu');m.hidden=false;
 const page=(t,sub,body)=>`<div class="vp mp"><div class="vh"><div><h2>${t}</h2><small>${sub}</small></div><span class="x" data-m="back">← Menu</span></div><div class="mtext">${body}</div></div>`;
 if(v=='rules')m.innerHTML=page('Rules','How to play Project Nexus',RULES);
 else if(v=='opts')m.innerHTML=page('Options','Saved automatically in this browser',optsHTML());
 else{const live=S&&S.hand&&!S.over;
  m.innerHTML=`<div class="mw"><div class="logo">Project <b>Nexus</b></div><p class="sub">// CONTAINMENT FACILITY</p><div class="haz"></div><div class="mb">${live?'<button data-m="resume">Continue Game</button>':''}<button data-m="play">Play vs AI</button><button disabled>Local 2-Player <small>(coming soon)</small></button><button data-m="deck">Deck Builder</button><button data-m="rules">Rules</button><button data-m="opts">Options</button></div><small id="mnote"></small><p class="ver">Work in progress · v0.2</p></div>`;
  $('mnote').textContent=CARDS.length?'':'Could not load cards.json. Open the game through GitHub Pages or a local server, not by double-clicking.'}}
$('menu').onclick=e=>{const t=e.target.closest('button,.x');if(!t||t.disabled)return;const m=t.dataset.m,o=t.dataset.o;
 if(m=='play'){init()}
 else if(m=='resume')$('menu').hidden=true;
 else if(m=='deck'){if(!CARDS.length)return;$('menu').hidden=true;fromMenu=1;builder()}
 else if(m=='rules')menu('rules');else if(m=='opts')menu('opts');else if(m=='back')menu();
 else if(o){if(t.dataset.v!==undefined){const v=t.dataset.v;O[o]=isNaN(+v)?v:+v}else O[o]=+!O[o];saveO();applyO();menu('opts');sfx(440,.06)}
 else if(m=='full'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})}
 else if(m=='wipe'){if(t.dataset.arm){try{localStorage.removeItem('nexus.decks');localStorage.removeItem('nexus.active')}catch{}built=0;delete t.dataset.arm;t.textContent='Deleted'}else{t.dataset.arm=1;t.textContent='Click again to confirm'}}
 else if(m=='reset'){O={...OD};saveO();applyO();menu('opts')}};
$('menu').oninput=e=>{if(e.target.dataset.r){O.vol=+e.target.value;$('vv').textContent=O.vol;saveO()}};
$('menu').onchange=e=>{if(e.target.dataset.r)sfx(440,.1)};
applyO();loadCards().catch(()=>{}).finally(()=>menu());
