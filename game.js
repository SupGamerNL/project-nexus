// Project Nexus v0.1 — player 0 = you, player 1 = AI
let S;
const $=id=>document.getElementById(id), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SH={STD:'□',RST:'△'};
// Power grid: S.g > 0 is YOUR side, S.g < 0 is the AI's side (range -9..9)
const pw=p=>p?-S.g:S.g, tl=z=>z.c.l+z.m;
const log=m=>{$('log').textContent=(m+'\n'+$('log').textContent).slice(0,900)};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const FX={draw:n=>`Draw ${n}.`,dmg:n=>`Deal ${n} damage.`,heal:n=>`Gain ${n} life.`,mill:n=>`Opponent mills ${n}.`,
 kill:n=>`Incinerate an enemy Specimen, TL ${n} or less.`,buff:n=>`Your strongest Specimen gets +${n} TL this turn.`,grid:n=>`Gain ${n} power.`};
const txt=c=>c.x||[(c.k||[]).includes('blk')?'Block.':'',...(c.f||[]).map(([a,n])=>FX[a](n))].join(' ');
const isBlk=z=>z&&!z.tap&&(z.c.k||[]).includes('blk');

const win=(p,why)=>{S.over=(p?'AI wins':'You win')+` (${why})!`;log(S.over)};
const hurt=(p,n)=>{S.life[p]-=n;if(S.life[p]<=0)win(1-p,'life points')};
const draw=(p,n=1)=>{for(let i=0;i<n&&!S.over;i++){const c=S.deck[p].pop();if(!c)return win(1-p,'deck out');S.hand[p].push(c)}};
const burn=(p,z)=>{const i=S.field[p].indexOf(z);if(i>=0){S.field[p][i]=null;S.inc[p].push(z.c);log(`${z.c.n} goes to the incinerator.`)}};
const best=(p,max=99)=>S.field[p].filter(z=>z&&tl(z)<=max).sort((a,b)=>tl(b)-tl(a))[0];

function fx(p,c){const o=1-p;for(const[a,n]of c.f||[]){
 if(a=='draw')draw(p,n);
 if(a=='dmg')hurt(o,n);
 if(a=='heal')S.life[p]+=n;
 if(a=='mill')for(let i=0;i<n;i++){const m=S.deck[o].pop();if(m)S.inc[o].push(m)}
 if(a=='grid')S.g=Math.max(-9,Math.min(9,S.g+(p?-n:n)));
 if(a=='kill'){const z=best(o,n);if(z)burn(o,z)}
 if(a=='buff'){const z=best(p);if(z)z.m+=n}}}

function play(p,i){const c=S.hand[p][i],z=S.field[p].indexOf(null);
 if(S.over||c.c>pw(p)+9||(c.t=='S'&&z<0))return;
 S.hand[p].splice(i,1);S.g+=(p?1:-1)*c.c;log(`${p?'AI':'You'} play ${c.n}.`);
 if(c.t=='S')S.field[p][z]={c,tap:false,sick:true,m:0};else S.inc[p].push(c);
 fx(p,c);
 if(!S.over&&pw(p)<0)endTurn(true)} // power crossed to the other side: turn ends

function endTurn(forced){if(S.over)return;const p=S.turn;
 if(!forced&&pw(p)>=0)S.g=p?3:-3; // passing: opponent starts with 3 power
 S.field.forEach(a=>a.forEach(z=>z&&(z.m=0)));S.ph='end';startTurn(1-p)}

async function startTurn(p){S.turn=p;S.ph='draw';draw(p);
 if(S.over)return render();
 S.field[p].forEach(z=>z&&(z.tap=false,z.sick=false)); // feed phase: untap
 S.ph='main';log(`— ${p?'AI':'Your'} turn —`);render();
 if(p){await sleep(700);ai()}}

const pickBlock=(o,a)=>{const bl=S.field[o].filter(isBlk);if(!bl.length)return null;
 if(o)return bl.filter(z=>tl(z)>=tl(a)).sort((x,y)=>tl(x)-tl(y))[0]||(S.life[1]<=2?bl[0]:null);
 return new Promise(r=>{const q=$('ask');q.hidden=false;q.innerHTML=`<p>${a.c.n} (TL ${tl(a)}) attacks! Block?</p>`;
  const add=(t,v)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{q.hidden=true;r(v)};q.append(b)};
  bl.forEach(z=>add(`${z.c.n} (TL ${tl(z)})`,z));add('No block',null)})};

async function attack(p,a){const o=1-p;a.tap=true;log(`${a.c.n} attacks!`);render();
 const d=await pickBlock(o,a);
 if(d){log(`${d.c.n} blocks.`);const x=tl(a),y=tl(d);if(x>=y)burn(o,d);if(y>=x)burn(p,a)} // higher TL wins, tie = both
 else hurt(o,1);
 render()}

async function ai(){
 for(let n=0;n<9&&!S.over&&S.turn==1;n++){
  const h=S.hand[1].map((c,i)=>({c,i})).filter(x=>x.c.c<=pw(1)&&(x.c.t=='E'||S.field[1].includes(null))).sort((a,b)=>b.c.c-a.c.c);
  if(!h.length)break;play(1,h[0].i);render();await sleep(600)}
 for(const z of [...S.field[1]]){if(S.over||S.turn!=1)return;
  if(!z||!S.field[1].includes(z)||z.tap||z.sick)continue;
  if(S.field[0].filter(isBlk).every(x=>tl(x)<=tl(z))){await attack(1,z);await sleep(700)}}
 if(!S.over&&S.turn==1)endTurn()}

const card=(c,t)=>`<div class="card ${c.t}"><i class="co">${c.c}</i><b>${c.n}</b><small>${c.t=='S'?`Specimen · ${c.b} / ${c.p}`:'Experiment'}</small><p>${txt(c)}</p><em>${SH[c.r]||'?'} ${c.id}</em>${c.t=='S'?`<u>${t}</u>`:''}</div>`;
function render(){
 const side=p=>`<div class="info">Life ${S.life[p]} · Deck ${S.deck[p].length} · Hand ${S.hand[p].length} · Incinerator ${S.inc[p].length}</div>
 <div class="zones">${S.field[p].map((z,i)=>`<div class="slot ${z&&z.tap?'tap':''} ${z&&z.sick?'sick':''}" ${p?'':`data-z=${i}`}>${z?card(z.c,tl(z)):''}</div>`).join('')}</div>`;
 const ok=c=>S.turn==0&&S.ph=='main'&&!S.over&&c.c<=pw(0)+9&&(c.t=='E'||S.field[0].includes(null));
 $('p1').innerHTML=side(1);
 $('p0').innerHTML=side(0)+`<div class="hand">${S.hand[0].map((c,i)=>`<div data-h=${i} class="${ok(c)?'ok':''}">${card(c,c.l)}</div>`).join('')}</div>`;
 $('gauge').innerHTML='<i>AI</i>'+Array.from({length:19},(_,i)=>{const v=i-9;return `<span class="${v==S.g?'on':v<0?'a':v>0?'y':''}">${Math.abs(v)}</span>`}).join('')+'<i>You</i>';
 $('phase').textContent=S.over||`${S.turn?'AI turn':'Your turn'} · ${S.ph}`}

$('board').onclick=async e=>{if(S.over||S.turn||S.busy)return;
 const h=e.target.closest('[data-h]'),z=e.target.closest('[data-z]');
 if(h&&S.ph=='main'){play(0,+h.dataset.h);render()}
 if(z&&S.ph=='survive'){const f=S.field[0][+z.dataset.z];
  if(f&&!f.tap&&!f.sick){S.busy=1;await attack(0,f);S.busy=0}}};
const mine=()=>!S.turn&&!S.over&&!S.busy;
$('bSurv').onclick=()=>{if(mine()){S.ph='survive';render()}};
$('bMain').onclick=()=>{if(mine()){S.ph='main';render()}};
$('bEnd').onclick=()=>{if(mine())endTurn()};
$('bNew').onclick=()=>init();

async function init(){
 try{const d=await(await fetch('cards.json')).json();
  const cs=d.cards.map((c,i)=>({...c,id:d.set+'-'+String(i+1).padStart(3,'0')}));
  // placeholder 50-card deck: 2 copies of each card + 1 extra of the first two (max 4 per setcode)
  const mk=()=>{const a=[];cs.forEach((c,i)=>{a.push(c,c);if(i<2)a.push(c)});return shuffle(a)};
  S={deck:[mk(),mk()],hand:[[],[]],field:[[null,null,null,null],[null,null,null,null]],inc:[[],[]],life:[6,6],g:0,turn:0,ph:'main',over:0};
  S.hand.forEach((h,i)=>{for(let k=0;k<4;k++)h.push(S.deck[i].pop())});
  $('log').textContent='';startTurn(0)}
 catch{S={};$('log').textContent='Could not load cards.json. Open the game through GitHub Pages or a local server, not by double-clicking index.html.'}}
init();
