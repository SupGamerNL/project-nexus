// Project Nexus v0.1 — player 0 = you, player 1 = AI
let S,CARDS=[],BYID={},DECK={},built=0,fromMenu=0,OPPS=[],PK=null,STARTD={};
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
const pw=p=>p?-S.g:S.g;
const gain=(p,n)=>{S.g=Math.max(-9,Math.min(9,S.g+(p?-n:n)))};
const log=m=>{$('log').textContent=(m+'\n'+$('log').textContent).slice(0,1300)};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const txt=c=>c.x||`<i>${c.fl||''}</i>`;
const fs=c=>{const n=(c.x||c.fl||'').length;return n>170?2.9:n>125?3.3:n>85?3.7:4.1};
const ef=z=>z.c.e||{},own=z=>S.field[0].includes(z)?0:1,fld=p=>S.field[p].filter(Boolean),allS=()=>[...fld(0),...fld(1)];
const has=(z,k)=>!z.fz&&(z.c.k||[]).includes(k),isBlk=z=>z&&!z.tap&&has(z,'blk');
const AN=()=>S.opp?S.opp.title:'AI',ap=()=>(S.opp&&S.opp.ai)||{},easy=()=>!S.opp&&O.diff=='easy';
const cl=c=>`${c.n} (cost ${c.c})`,zl=z=>`${z.c.n} (TL ${tl(z)})`;
// Threat Level = printed TL + temporary (m) + permanent (mp) bonuses + static effects. 1 TL = 1000 in effect text.
function tl(z){if(z.fz)return 1;const p=own(z);let v=z.c.l+z.m+z.mp;
 for(const[t,a,b]of ef(z).stat||[]){if(t=='perExp'&&S.turn==p)v+=a*S.inc[p].filter(x=>x.t=='E').length;if(t=='low'&&S.turn!=p&&S.life[p]<=a)v+=b}
 if(S.turn==p)for(const y of fld(p))if(!y.fz)for(const[t,a,b]of ef(y).stat||[])if(t=='lord'&&z.c.b==a)v+=b;
 return v}

const win=(p,why)=>{if(S.over)return;sfx(p?150:700,.5,'triangle');S.over=(p?AN()+' wins':'You win')+` (${why})!`;log(S.over);
 if(S.opp&&!p){const w=wins();w[S.opp.id]=(w[S.opp.id]||0)+1;lsSet('nexus.wins',w);lsSet('nexus.packs',packs()+1)} // victory = 1 booster pack
 const st=S;setTimeout(()=>{if(S===st)showEnd()},700)};
const hurt=(p,n)=>{sfx(110,.25,'sawtooth');S.life[p]-=n;if(S.life[p]<=0)win(1-p,'life points')};
const toHand=(p,c)=>{S.hand[p].push(c);if(!p)S.fresh.push(c.id)};
const draw=(p,n=1)=>{for(let i=0;i<n&&!S.over;i++){const c=S.deck[p].pop();if(!c)return win(1-p,'deck out');toHand(p,c);if(!p)sfx(560,.07,'sine')}};
const mill=(p,n)=>{for(let i=0;i<n;i++){const m=S.deck[p].pop();if(m)S.inc[p].push(m)}};
// src 'E' = an Experiment effect (Grizzly Enforcer-style protection applies)
const burn=(p,z,src)=>{const i=S.field[p].indexOf(z);if(i<0||(src=='E'&&z.prot))return;
 S.field[p][i]=null;S.inc[p].push(z.c);sfx(90,.18);log(`${z.c.n} goes to the incinerator.`);
 if(!z.fz&&ef(z).incin)S.pend.push([p,z,ef(z).incin])};
async function flush(){while(S.pend.length){const[p,z,o]=S.pend.shift();await run(p,z,o,'S')}}
async function run(p,z,ops,src){for(const[op,...a]of ops){if(S.over)break;await OPS[op]({p,o:1-p,z,src},...a)}await flush()}

const choose=(t,list,no='Cancel',label=zl)=>new Promise(r=>{const q=$('ask');q.hidden=false;q.innerHTML=`<p>${t}</p>`;
 const add=(x,v)=>{const b=document.createElement('button');b.textContent=x;b.onclick=()=>{q.hidden=true;r(v)};q.append(b)};
 list.forEach(z=>add(label(z),z));if(no)add(no,null)});
// The AI (and the player when manual targeting is off, for targets) takes the highest-scoring item; sc <= -99 means "skip".
async function pick(p,t,items,label,sc,opt,isT){if(!items.length)return null;
 if(p||(isT&&!O.manual)){const b=[...items].sort((a,c)=>sc(c)-sc(a))[0];return opt&&sc(b)<=-99?null:b}
 if(items.length==1&&!opt)return items[0];
 return choose(t,items,opt?'Skip':'',label||zl)}
const cnt=(x,k)=>fld(x.p).filter(y=>!(k.other&&y===x.z)&&((k.b||[]).includes(y.c.b)||(k.p||[]).includes(y.c.p))).length;
async function disc(p,n){for(let i=0;i<n&&S.hand[p].length;i++){const c=await pick(p,'Send a card from your hand to the incinerator',S.hand[p],cl,c=>-c.c);S.hand[p].splice(S.hand[p].indexOf(c),1);S.inc[p].push(c)}}
async function drop(p,c){const i=S.field[p].indexOf(null);if(i<0)return null;
 const z={c,tap:false,sick:!((c.k||[]).includes('rush')&&S.inc[p].some(x=>x.t=='E')),m:0,mp:0};
 S.field[p][i]=z;await run(p,z,ef(z).play||[],'S');return z}
const enemy=x=>z=>own(z)==x.p?-100:tl(z);
const OPS={
 draw:async(x,n,k)=>{if(k&&cnt(x,k)<(k.min||1))return;draw(x.p,n)},
 pwr:async(x,n,k)=>{if(k&&cnt(x,k)<(k.min||1))return;gain(x.p,n)},
 disc:async(x,n)=>disc(x.p,n),
 mill:async(x,n,w)=>{if(w=='both')mill(x.p,n);mill(x.o,n)},
 nf:async(x,n)=>{S.nf[x.p]+=n},
 noExp:async x=>{S.ne=x.p},
 endMain:async x=>{S.ph='survive'},
 buff:async(x,n)=>{if(x.z)x.z.m+=n},
 prot:async x=>{if(x.z)x.z.prot=1},
 peek:async x=>{const d=S.deck[x.o],c=d[d.length-1];if(!x.p)log(c?`Top card of the opponent's deck: ${c.n}`:"The opponent's deck is empty.")},
 wipe:async(x,m)=>{for(const q of[0,1])for(const y of fld(q))if(y!==x.z&&y.c.c<=m)burn(q,y,x.src)},
 dig:async(x,n,ph)=>{const t=[];for(let i=0;i<n;i++){const c=S.deck[x.p].pop();if(c)t.push(c)}
  const c=await pick(x.p,'Add a card to your hand',t.filter(c=>c.t=='S'&&ph.includes(c.p)),cl,c=>c.c);let f=0;
  t.forEach(y=>{if(y===c&&!f){f=1;toHand(x.p,y)}else S.inc[x.p].push(y)})},
 revive:async(x,k)=>{const l=S.inc[x.p].filter(c=>c.t=='S'&&c.s==k.s&&c.b==k.b);if(!l.length||!S.field[x.p].includes(null))return;
  const c=await pick(x.p,'Play a card from your incinerator for free?',l,cl,c=>c.l,1);if(!c)return;S.inc[x.p].splice(S.inc[x.p].indexOf(c),1);await drop(x.p,c)},
 putHand:async(x,k)=>{const l=S.hand[x.p].filter(c=>c.t=='S'&&c.s==k.s&&c.b==k.b);if(!l.length||!S.field[x.p].includes(null))return;
  const c=await pick(x.p,'Play which card for free?',l,cl,c=>c.l,1);if(!c)return;S.hand[x.p].splice(S.hand[x.p].indexOf(c),1);await drop(x.p,c)},
 recur:async(x,m)=>{const c=await pick(x.p,'Return which Specimen to your hand?',S.inc[x.p].filter(c=>c.t=='S'&&c.c<=m),cl,c=>c.l,1);if(c){S.inc[x.p].splice(S.inc[x.p].indexOf(c),1);toHand(x.p,c)}},
 regen:async(x,n)=>{for(let i=0;i<n;i++){const c=await pick(x.p,'Return which Specimen to your hand?',S.inc[x.p].filter(c=>c.t=='S'),cl,c=>c.l,1);if(!c)break;S.inc[x.p].splice(S.inc[x.p].indexOf(c),1);toHand(x.p,c)}hurt(x.p,1)},
 absorb:async x=>{const c=await pick(x.p,'Place which Specimen under this card?',S.inc[x.p].filter(c=>c.t=='S'),cl,c=>c.l,1);if(c&&x.z){S.inc[x.p].splice(S.inc[x.p].indexOf(c),1);x.z.mp+=Math.floor(c.l/2)}},
 tutor:async(x,ph)=>{const c=await pick(x.p,'Add which card to your hand?',S.deck[x.p].filter(c=>c.t=='S'&&ph.includes(c.p)),cl,c=>c.c,1);if(c){S.deck[x.p].splice(S.deck[x.p].indexOf(c),1);toHand(x.p,c)}shuffle(S.deck[x.p])},
 pay2:async(x,n)=>{if(S.hand[x.p].length<n||!x.z)return;
  const ok=x.p?S.hand[1].length>n:await yesno(`Send ${n} cards from your hand to the incinerator for +2 TL?`);
  if(!ok)return;await disc(x.p,n);x.z.m+=2},
 debuff:async(x,n)=>{const t=await pick(x.p,'Choose an enemy Specimen',fld(x.o),zl,tl,0,1);if(t)t.m-=n},
 sedate:async x=>{const t=await pick(x.p,'Choose an enemy Specimen that cannot attack next turn',fld(x.o),zl,tl,1,1);if(t)t.noAtk=1},
 freeze:async x=>{const t=await pick(x.p,'Choose a Specimen to freeze',allS(),zl,enemy(x),1,1);if(t)t.fz=x.p+1},
 purge:async(x,n)=>{const t=await pick(x.p,'Choose a Specimen to incinerate',allS().filter(z=>tl(z)<=n),zl,enemy(x),1,1);if(t)burn(own(t),t,x.src)},
 pathogen:async(x,n)=>{const t=await pick(x.p,'Choose a Specimen to boost',allS(),zl,z=>own(z)==x.p&&!z.sick&&!z.tap?tl(z):-100,1,1);if(t){t.m+=n;t.die=1}},
 bounce:async x=>{const t=await pick(x.p,'Choose a Specimen to return to its owner\'s hand',allS(),zl,enemy(x),1,1);if(t){const q=own(t);S.field[q][S.field[q].indexOf(t)]=null;toHand(q,t.c)}},
 bounceSelf:async(x,n)=>{const t=await pick(x.p,`Give +${n} TL to which Specimen? (this card returns to your hand)`,allS().filter(z=>z!==x.z),zl,z=>own(z)==x.p?tl(z):-100,1,1);
  if(!t)return;t.m+=n;const i=S.field[x.p].indexOf(x.z);if(i>=0){S.field[x.p][i]=null;toHand(x.p,x.z.c)}},
 steal:async(x,m)=>{if(!S.field[x.p].includes(null))return;const t=await pick(x.p,'Take control of which Specimen?',fld(x.o).filter(z=>z.c.c<=m),zl,tl,1,1);if(!t)return;
  S.field[x.o][S.field[x.o].indexOf(t)]=null;S.field[x.p][S.field[x.p].indexOf(null)]=t;t.ret=x.o;t.sick=false;t.tap=false},
 teamBuff:async(x,n,alt,b)=>{const a=fld(x.p).some(y=>y.c.b==b)?alt:n;fld(x.p).forEach(y=>y.m+=a)},
 blackout:async x=>{for(const q of[x.p,x.o])while(S.hand[q].length>2)await disc(q,1);S.nf[x.o]-=1},
 backup:async x=>{if(!fld(x.p).length){gain(x.p,1);draw(x.p,1)}},
 mutate:async(x,n)=>{const s=await pick(x.p,'Send which Specimen to the incinerator?',fld(x.p),zl,z=>-tl(z),1,1);if(!s)return;const m=s.c.c+n;burn(x.p,s,x.src);
  const c=await pick(x.p,'Play which Specimen for free?',S.hand[x.p].filter(c=>c.t=='S'&&c.c<=m),cl,c=>c.c,1);if(!c)return;S.hand[x.p].splice(S.hand[x.p].indexOf(c),1);await drop(x.p,c)}
};

async function play(p,i){const c=S.hand[p][i],z=S.field[p].indexOf(null);
 if(S.over||c.c>pw(p)+9||(c.t=='S'&&z<0)||(c.t=='E'&&S.ne===p))return;
 S.hand[p].splice(i,1);sfx(300,.1);S.g+=(p?1:-1)*c.c;log(`${p?AN():'You'} play ${c.n}.`);
 if(c.t=='S')await drop(p,c);else{await run(p,null,(c.e&&c.e.play)||[],'E');S.inc[p].push(c)}
 if(!S.over&&pw(p)<0)endTurn(true)} // power crossed to the other side: turn ends
async function activate(p,z){const a=ef(z).act;if(!a||z.used||z.fz||a.cost>pw(p))return;
 z.used=1;S.g+=(p?1:-1)*a.cost;log(`${z.c.n} activates.`);await run(p,z,a.ops,'S');if(!S.over&&pw(p)<0)endTurn(true)}
async function btlPay(z){const b=ef(z).btl,p=own(z);if(!b||z.fz||z.used||pw(p)<b.cost)return;
 if(!p&&!(await yesno(`Pay ${b.cost} power to give ${z.c.n} +${b.buff} TL?`,'Yes','No')))return;
 z.used=1;S.g+=(p?1:-1)*b.cost;z.m+=b.buff;log(`${z.c.n} gets +${b.buff} TL.`)}

async function endTurn(f){if(S.over||S.ending)return;S.ending=1;const p=S.turn;S.ph='end';
 for(const q of[0,1])for(const z of fld(q))if(z.die)burn(q,z,'E');
 await flush();
 for(const q of[0,1])for(const z of fld(q))if(z.ret!==undefined){const r=z.ret;delete z.ret;S.field[q][S.field[q].indexOf(z)]=null;const j=S.field[r].indexOf(null);if(j>=0)S.field[r][j]=z;else S.inc[r].push(z.c)}
 if(!f&&pw(p)>=0)S.g=p?3:-3; // passing: opponent starts with 3 power
 fld(p).forEach(z=>z.noAtk=0);S.field.forEach(a=>a.forEach(z=>{if(z){z.m=0;z.used=0}}));S.ne=null;
 S.ending=0;startTurn(1-p)}

async function startTurn(p){const st=S;S.turn=p;S.ph='draw';draw(p);render();
 if(S.over)return;
 await sleep(350);if(S!==st||S.over)return;
 S.ph='feed';for(const q of[0,1])fld(q).forEach(z=>{if(z.fz==p+1)z.fz=0});
 fld(p).forEach(z=>{z.tap=false;z.sick=false;z.prot=0});
 const b=S.nf[p];S.nf[p]=0;if(b)gain(p,b);render();
 for(const z of [...fld(p)])if(!z.fz&&ef(z).feed)await run(p,z,ef(z).feed,'S');
 if(S!==st||S.over)return;render();
 await sleep(350);if(S!==st||S.over)return;
 S.ph='main';log(`— ${p?AN()+"'s":'Your'} turn —`);render();
 if(p){await sleep(700);if(S===st)ai()}}

const pickBlock=(o,a)=>{const bl=S.field[o].filter(isBlk);if(!bl.length)return null;
 if(o&&easy()&&Math.random()<.5)return null;
 if(o)return bl.filter(z=>tl(z)>=tl(a)).sort((x,y)=>tl(x)-tl(y))[0]||(S.life[1]<=(ap().blk=='always'?4:2)?bl[0]:null);
 return choose(`${a.c.n} (TL ${tl(a)}) attacks! Block?`,bl,'No block')};

async function attack(p,a){const o=1-p;a.tap=true;sfx(180,.15,'sawtooth');log(`${a.c.n} attacks!`);
 if(!a.fz)await run(p,a,ef(a).atk||[],'S');render();
 const d=await pickBlock(o,a);
 if(d){log(`${d.c.n} blocks.`);await btlPay(a);await btlPay(d);
  const x=tl(a),y=tl(d);if(x>=y)burn(o,d,'B');if(y>=x)burn(p,a,'B'); // higher TL wins, tie = both
  const da=!S.field[o].includes(d),aa=!S.field[p].includes(a);
  if(da&&!aa&&!a.fz){if(x>y&&has(a,'pierce'))hurt(o,1);await run(p,a,ef(a).win||[],'S')}
  if(aa&&!da&&!d.fz)await run(o,d,ef(d).win||[],'S')}
 else hurt(o,1);
 await flush();render()}

// small sanity filter so the AI does not waste Experiments that have no use right now
const useful=(p,c)=>{if(c.t=='S')return 1;if(S.ne===p)return 0;const op=c.e&&c.e.play&&c.e.play[0][0],o=fld(1-p).length,m=fld(p).length;
 if(['purge','sedate','freeze','steal','bounce','debuff'].includes(op))return o>0&&(op!='steal'||S.field[p].includes(null));
 if(['teamBuff','pathogen'].includes(op))return m>0;
 if(op=='mutate')return m>0&&S.hand[p].some(x=>x.t=='S');
 if(op=='wipe')return o>m;
 if(op=='regen')return S.inc[p].some(x=>x.t=='S');
 return 1};
async function ai(){
 if(ap().act)for(const z of [...fld(1)])if(!S.over&&!z.used&&!z.fz&&ef(z).act&&ef(z).act.ops[0][0]=='putHand'&&pw(1)>=ef(z).act.cost)await activate(1,z);
 for(let n=0;n<9&&!S.over&&S.turn==1;n++){
  const h=S.hand[1].map((c,i)=>({c,i})).filter(x=>x.c.c<=pw(1)&&(x.c.t=='E'||S.field[1].includes(null))&&useful(1,x.c)).sort((a,b)=>ap().order=='low'?a.c.c-b.c.c:b.c.c-a.c.c);
  if(!h.length)break;if(easy()){shuffle(h);if(Math.random()<.3)break}await play(1,h[0].i);render();await sleep(600)}
 if(S.over||S.turn!=1)return;S.ph='survive';render();await sleep(450);
 for(const z of [...S.field[1]]){if(S.over||S.turn!=1)return;
  if(!z||!S.field[1].includes(z)||z.tap||z.sick||z.noAtk)continue;
  const bs=S.field[0].filter(isBlk),m=ap().att;
  if(m=='all'||(m=='strict'?bs.every(x=>tl(x)<tl(z)):bs.every(x=>tl(x)<=tl(z)))){await attack(1,z);await sleep(700)}}
 if(!S.over&&S.turn==1)endTurn()}

const group=a=>{const m=new Map();a.forEach((c,i)=>{const g=m.get(c.id);g?g.n++:m.set(c.id,{c,i,n:1})});return[...m.values()]};
const stk=n=>n>2?'s3':n>1?'s2':'',qty=n=>n>1?`<b class="qty">×${n}</b>`:'';
const card=(c,t)=>{const sp=c.t=='S';
 return `<div class="card ${c.t}"><div class="in"><div class="nm"><span>${c.n}${c.al?' / '+c.al:''}</span><i class="co">${c.c}</i></div><div class="art">${c.a?`<img src="${c.a}" alt="">`:'Card Art'}<b class="rar ${c.r}" title="${RN[c.r]||c.r}">${SH[c.r]||'?'}</b></div><div class="st">${sp?`<span class="tl">${t} TL</span><span class="bio">${c.s} ${c.b} · ${c.p}</span>`:'<span class="bio">Experiment</span>'}</div><div class="tx"><p style="font-size:${fs(c)}cqw">${txt(c)}</p></div><div class="ft"><span>${c.id}</span><span>${c.by||''}</span></div></div></div>`};
const piles=p=>{const i=S.inc[p],top=i[i.length-1];
 return `<div class="piles"><div class="pile" data-pile="d${p}"><div class="card back"><div class="in">NEXUS</div></div><small>Deck ${S.deck[p].length}</small></div><div class="pile" data-pile="i${p}">${top?card(top,top.l):'<div class="slot" data-n="INCINERATOR"></div>'}<small>Incinerator ${i.length}</small></div></div>`};
const side=p=>`<div class="half"><div class="stat"><b>${S.life[p]}</b><span>Life</span><em>Hand ${S.hand[p].length}</em></div><div class="zones">${S.field[p].map((z,i)=>`<div class="slot ${z&&z.tap?'tap':''} ${z&&z.sick?'sick':''} ${z&&z.fz?'frz':''} ${!p&&z&&!S.turn&&!S.over&&((S.ph=='survive'&&!z.tap&&!z.sick&&!z.noAtk)||(S.ph=='main'&&ef(z).act&&!z.used&&!z.fz))?'can':''}" ${p?'':`data-z=${i}`} data-n="CELL 0${i+1}">${z?card(z.c,tl(z)):''}</div>`).join('')}</div>${piles(p)}</div>`;
function render(){
 const ok=c=>S.turn==0&&S.ph=='main'&&!S.over&&c.c<=pw(0)+9&&(c.t=='E'||S.field[0].includes(null));
 $('p1').innerHTML=side(1);
 $('p0').innerHTML=side(0)+`<div class="hand">${group(S.hand[0]).map(g=>`<div data-h=${g.i} class="stk ${stk(g.n)} ${ok(g.c)?'ok':''} ${S.fresh.includes(g.c.id)?'drawn':''}">${card(g.c,g.c.l)}${qty(g.n)}</div>`).join('')}</div>`;
 $('gauge').innerHTML='<i>'+(S.opp?S.opp.short:'AI')+'</i>'+Array.from({length:19},(_,i)=>{const v=i-9;return `<span class="${v==S.g?'on':v<0?'a':v>0?'y':''}">${Math.abs(v)}</span>`}).join('')+'<i>You</i>';
 const dk=document.querySelector('[data-pile="d0"] .card');
 if(dk&&S.fresh.length&&O.spd){const f=dk.getBoundingClientRect();document.querySelectorAll('.hand .drawn').forEach((el,i)=>{const r=el.getBoundingClientRect();
  el.animate([{transform:`translate(${f.left-r.left}px,${f.top-r.top}px) scale(.7)`,opacity:.2},{transform:'none',opacity:1}],{duration:480*O.spd,delay:i*90*O.spd,easing:'ease-out',fill:'backwards'})})}
 S.fresh=[];
 $('phase').textContent=S.over||(S.turn?AN()+"'s turn":'Your turn');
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

$('board').onclick=async e=>{const pl=e.target.closest('[data-pile]');if(pl)return view(pl.dataset.pile);
 if(S.over||S.turn||S.busy)return;
 const h=e.target.closest('[data-h]'),z=e.target.closest('[data-z]');
 if(h&&h.classList.contains('ok')&&S.ph=='main'){S.busy=1;await play(0,+h.dataset.h);S.busy=0;render()}
 if(z&&S.ph=='main'){const f=S.field[0][+z.dataset.z];
  if(f&&ef(f).act&&!f.used&&!f.fz){S.busy=1;await activate(0,f);S.busy=0;render()}}
 if(z&&S.ph=='survive'){const f=S.field[0][+z.dataset.z];
  if(f&&!f.tap&&!f.sick&&!f.noAtk){S.busy=1;await attack(0,f);S.busy=0}}};
const mine=()=>!S.turn&&!S.over&&!S.busy;
$('bSurv').onclick=()=>{if(mine()){S.ph='survive';render()}};
$('bMain').onclick=()=>{if(mine()){S.ph='main';render()}};
const yesno=(t,y='Yes',n='No')=>new Promise(r=>{const q=$('ask');q.hidden=false;q.innerHTML=`<p>${t}</p>`;[[y,1],[n,0]].forEach(([x,v])=>{const b=document.createElement('button');b.textContent=x;b.onclick=()=>{q.hidden=true;r(v)};q.append(b)})});
$('bEnd').onclick=async()=>{if(!mine())return;
 if(O.confirm&&S.hand[0].some(c=>c.c<=pw(0)&&(c.t=='E'||S.field[0].includes(null)))){S.busy=1;const ok=await yesno('You can still play a card. End your turn anyway?','Yes, end turn','No');S.busy=0;if(!ok)return}
 endTurn()};
$('bMan').onclick=()=>{O.manual=+!O.manual;saveO();applyO()};
$('bMenu').onclick=()=>{hideDeck();fromMenu=0;menu()};

// ---------- deck storage + builder ----------
const store={get:()=>{try{return JSON.parse(localStorage.getItem('nexus.decks'))||{}}catch{return{}}},set:o=>{try{localStorage.setItem('nexus.decks',JSON.stringify(o))}catch{}}};
const active=()=>{try{return localStorage.getItem('nexus.active')||''}catch{return''}};
const setActive=n=>{try{localStorage.setItem('nexus.active',n)}catch{}};
const esc=t=>t.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const total=d=>Object.values(d).reduce((a,b)=>a+b,0);
const valid=d=>total(d)==50&&Object.entries(d).every(([id,n])=>BYID[id]&&n<=Math.min(4,owned(id))); // 50 cards, max 4 per setcode, only owned copies
const starter=()=>({...STARTD}); // the 50-card starter collection doubles as the default deck
const expand=d=>shuffle(Object.entries(d).flatMap(([id,n])=>BYID[id]?Array(n).fill(BYID[id]):[]));
let bf={q:'',t:'',o:0};
const say=t=>$('bmsg').textContent=t;
function drawPool(){const g=$('bpool'),st=g.scrollTop;
 g.innerHTML=CARDS.filter(c=>(!bf.t||c.t==bf.t)&&(!bf.o||owned(c.id)>0)&&(!bf.q||[c.n,c.s,c.b,c.p,c.id].join(' ').toLowerCase().includes(bf.q))).map(c=>{const n=DECK[c.id]||0,o=owned(c.id);
  return `<div class="pc ${!o?'locked':n>=Math.min(4,o)?'max':''}" data-id="${c.id}">${card(c,c.l)}${o?`<b class="qty">${n}/${o}</b>`:'<b class="lk">NOT OWNED</b>'}</div>`}).join('')||'<p>No matches.</p>';g.scrollTop=st;document.querySelectorAll('.bf [data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f=='own'?!!bf.o:b.dataset.f==bf.t))}
function drawList(){const l=Object.keys(DECK).map(i=>BYID[i]).filter(Boolean).sort((a,b)=>(a.t==b.t?0:a.t=='S'?-1:1)||a.c-b.c||a.n.localeCompare(b.n));
 $('blist').innerHTML=l.map(c=>`<div class="row" data-cid="${c.id}"><span class="rc">${c.c}</span><span class="rn">${c.n}</span><span class="rr ${c.r}" title="${RN[c.r]}">${SH[c.r]}</span><button data-a="-" data-id="${c.id}">−</button><b>${DECK[c.id]}</b><button data-a="+" data-id="${c.id}">+</button></div>`).join('')||'<p>Empty. Click cards to add them.</p>'}
function refreshB(){$('bstat').textContent=`${total(DECK)} / 50${valid(DECK)?' ✓':''}`;drawPool();drawList();
 $('bsel').innerHTML='<option value="">Saved decks…</option>'+Object.keys(store.get()).map(n=>`<option value="${esc(n)}"${n==active()?' selected':''}>${esc(n)}</option>`).join('')}
function addCard(id,d){const n=(DECK[id]||0)+d;if(d>0&&n>owned(id))return say(owned(id)?`You only own ${owned(id)} cop${owned(id)>1?'ies':'y'} of this card.`:'You do not own this card yet. Win Specimen Challenges to earn packs.');
 if(d>0&&(n>4||total(DECK)>=50))return say(n>4?'Max 4 copies per setcode.':'Deck is full (50 cards).');
 if(n<=0)delete DECK[id];else DECK[id]=n;say('');refreshB()}
function saveDeck(){const n=$('bname').value.trim()||'My Deck',o=store.get();o[n]={...DECK};store.set(o);setActive(n);$('bname').value=n;refreshB();
 say(valid(DECK)?`Saved “${n}”. It will be used in new games.`:`Saved “${n}” as a work in progress. It needs exactly 50 cards to be played.`)}
function builder(){const v=$('deck');v.hidden=false;document.body.classList.add('indeck');
 if(!built){DECK=clampDeck(store.get()[active()]||starter());built=1}
 v.innerHTML=`<div class="vp"><div class="vh"><div><h2>Deck Builder</h2><small>Click a card to add · right-click to remove · owned copies only · max 4 per setcode · exactly 50 to play</small></div><span class="chip" id="bstat"></span><span class="x" id="bx">✕ Close</span></div>
 <div class="bb"><div class="bpool"><div class="bf"><input id="bq" placeholder="Search name, stage, bioform, phenotype…"><button data-f="">All</button><button data-f="S">Specimens</button><button data-f="E">Experiments</button><button data-f="own">Owned only</button></div><div class="grid" id="bpool"></div></div>
 <div class="blist"><div class="bn"><input id="bname" maxlength="24" placeholder="Deck name"><button id="bsave">Save</button></div>
 <div class="bn"><select id="bsel"></select><button id="bload">Load</button><button id="bdel">Delete</button></div>
 <div id="blist"></div><small id="bmsg"></small><div class="bn"><button id="bclr">Clear</button><button id="bstart">Save &amp; Play</button></div></div></div></div>`;
 $('bname').value=active()||'My Deck';refreshB()}
$('deck').onclick=e=>{const v=$('deck'),t=e.target;if(t===v||t.closest('#bx')){closeDeck();return}
 const pc=t.closest('.pc'),b=t.closest('[data-a]'),f=t.closest('[data-f]');
 if(pc)addCard(pc.dataset.id,1);else if(b)addCard(b.dataset.id,b.dataset.a=='+'?1:-1);
 else if(f){if(f.dataset.f=='own')bf.o=bf.o?0:1;else bf.t=f.dataset.f;drawPool()}
 else if(t.id=='bsave')saveDeck();
 else if(t.id=='bload'){const n=$('bsel').value;if(n){DECK=clampDeck(store.get()[n]);setActive(n);$('bname').value=n;refreshB();say(`Loaded “${n}”.`)}}
 else if(t.id=='bdel'){const n=$('bsel').value,o=store.get();if(n){delete o[n];store.set(o);if(active()==n)setActive('');refreshB();say(`Deleted “${n}”.`)}}
 else if(t.id=='bclr'){DECK={};say('');refreshB()}
 else if(t.id=='bstart'){if(!valid(DECK))return say(`Needs exactly 50 cards, max 4 per setcode (now ${total(DECK)} / 50).`);saveDeck();hideDeck();init()}};
$('deck').oncontextmenu=e=>{const pc=e.target.closest('.pc');if(pc){e.preventDefault();addCard(pc.dataset.id,-1)}};
$('deck').oninput=e=>{if(e.target.id=='bq'){bf.q=e.target.value.toLowerCase();drawPool()}};
$('bDeck').onclick=()=>{fromMenu=0;builder()};

async function loadCards(){if(CARDS.length)return;
 const d=await(await fetch('cards.json')).json();
 CARDS=d.cards.map((c,i)=>({...c,id:c.id||d.set+'-'+String(i+1).padStart(3,'0')}));BYID=Object.fromEntries(CARDS.map(c=>[c.id,c]));STARTD=d.starter||Object.fromEntries(CARDS.map(c=>[c.id,1]));
 try{OPPS=await(await fetch('opponents.json')).json()}catch{OPPS=[]}}
async function init(opp){
 try{await loadCards();
  const sv=store.get()[active()],pd=sv&&valid(sv)?sv:starter();
  S={deck:[expand(pd),expand(opp?opp.deck:starter())],hand:[[],[]],field:[[null,null,null,null],[null,null,null,null]],inc:[[],[]],life:[6,6],g:0,turn:0,ph:'main',over:0,fresh:[],pend:[],nf:[0,0],ne:null,opp:opp||null};
  S.hand.forEach((h,i)=>{for(let k=0;k<4;k++)h.push(S.deck[i].pop())});S.fresh=S.hand[0].map(c=>c.id);
  $('log').textContent='';if(opp)log(`Challenge: ${opp.title}`);$('menu').hidden=true;startTurn(0)}
 catch{S={};menu()}}

// ---------- challenges, booster packs, end-of-game ----------
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch{return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const packs=()=>lsGet('nexus.packs',0),coll=()=>{const c=lsGet('nexus.coll2',null);if(c)return c;const o=lsGet('nexus.coll',{}),d={...STARTD};for(const k in o)d[k]=(d[k]||0)+o[k];return d}, // starter collection + pack cards
 owned=id=>coll()[id]||0,
 clampDeck=d=>{const o={};for(const[id,n]of Object.entries(d||{})){const m=Math.min(n,4,owned(id));if(m>0&&BYID[id])o[id]=m}return o},
 wins=()=>lsGet('nexus.wins',{});
// pack slots: [rarity, chance] lists. 3 Standard, 1 Restricted/Classified, 1 Restricted/Classified/Redacted
const SLOTS=[[['STD',1]],[['STD',1]],[['STD',1]],[['RST',.85],['CIF',.15]],[['RST',.6],['CIF',.3],['RDT',.1]]];
function rollPack(){const out=[];for(const sl of SLOTS){let c,t=0;
 do{let r=Math.random(),k=sl[sl.length-1][0];for(const[x,w]of sl){if(r<w){k=x;break}r-=w}
  const pool=CARDS.filter(y=>y.r==k);c=pool[Math.floor(Math.random()*pool.length)]}while(out.includes(c)&&++t<40);out.push(c)}return out}
function openPack(){const n=packs();if(n<1||!CARDS.length)return;lsSet('nexus.packs',n-1);
 const cs=rollPack(),co=coll(),nw=cs.map(c=>!co[c.id]);cs.forEach(c=>co[c.id]=(co[c.id]||0)+1);lsSet('nexus.coll2',co);
 PK={cs,nw,rev:cs.map(()=>0),last:-1};menu('open')}
function chalHTML(){const w=wins();
 return `<p>Each opponent is a Specimen with its own deck and its own way of fighting. Defeat one to earn a Containment Pack. You play with your saved deck (or the starter set if you have none).</p><div class="opps">${OPPS.map(o=>{const c=BYID[o.card];
  return `<div class="opp">${card(c,c.l)}<h4>${o.title}</h4><div class="tag">${o.tag} · Threat: ${o.threat}</div><p>${o.blurb}</p><div class="won">${w[o.id]?`Defeated ×${w[o.id]}`:'Not yet defeated'}</div><button data-m="fight" data-id="${o.id}">Challenge</button></div>`}).join('')||'<p>No opponents found (opponents.json).</p>'}</div>`}
function packsHTML(){const n=packs(),u=Object.keys(coll()).length;
 return `<div class="orow"><span>Containment Packs ready to open</span><b>${n}</b></div><div class="orow"><span>Cards collected</span><b>${u} / ${CARDS.length} unique</b></div><div class="orow"><span>Open a pack: 5 cards with at least one Restricted or better</span><button data-m="openpack" ${n?'':'disabled'}>Open a pack</button></div><p>Win Specimen Challenges to earn more packs. The Deck Builder only lets you use cards you own, up to 4 copies of each.</p>`}
function openHTML(){const all=PK.rev.every(Boolean),n=packs();
 return `<div class="flipgrid">${PK.cs.map((c,i)=>PK.rev[i]?`<div class="flip glow ${c.r}"><div class="${PK.last==i?'pop':''}">${card(c,c.l)}</div>${PK.nw[i]?'<b class="nw">NEW</b>':''}</div>`:`<div class="flip" data-m="flip" data-i="${i}"><div class="card back"><div class="in">NEXUS</div></div></div>`).join('')}</div><div class="orow"><span>${all?'All cards revealed.':'Click a card to flip it.'}</span><span>${all?'':'<button data-m="revall">Reveal all</button>'}${all&&n?`<button data-m="openpack">Open another (${n} left)</button>`:''}</span></div>`}
function showEnd(){const q=$('ask'),won=S.over.startsWith('You'),o=S.opp;q.hidden=false;
 q.innerHTML=`<p><b>${S.over}</b></p>${won&&o?`<p>${o.title} defeated! You earned a Containment Pack.</p>`:''}`;
 const add=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{q.hidden=true;f()};q.append(b)};
 if(won&&o)add('Open Pack',()=>menu('packs'));
 add(o?'Rematch':'Play Again',()=>init(o));
 if(o)add('Challenges',()=>menu('chal'));
 add('Main Menu',()=>menu())}

// ---------- main menu, rules, options ----------
const RULES=`<h3>Goal</h3><p>Reduce your opponent's Life from 6 to 0. You also lose if you have to draw from an empty deck, which Mill effects can cause.</p>
<h3>Setup</h3><p>A deck has exactly 50 cards, with at most 4 copies per setcode (copies are counted by setcode, not by card name). Each player starts with 6 Life and 4 cards in hand. Both players draw 1 card every turn, including whoever goes first.</p>
<h3>Turn Phases</h3><ul><li><b>Draw</b>: draw 1 card.</li><li><b>Feed</b>: your Specimens untap and shake off summoning sickness.</li><li><b>Main</b>: play Specimens and Experiments.</li><li><b>Survive</b>: the battle phase. Attack with untapped Specimens. You can switch between Main and Survive as often as you like.</li><li><b>End</b>: temporary bonuses wear off and the turn passes.</li></ul>
<h3>The Power Grid</h3><p>Both players share one gauge that runs 9 – 0 – 9. Playing a card moves the marker toward your opponent by that card's power cost. If the marker moves past 0 onto your opponent's side, your turn ends immediately and they start with that much power. A card may cost more than you have, as long as the marker stays within 9 on your opponent's side. If you end your turn voluntarily, the marker is set to 3 on your opponent's side.</p>
<h3>Card Types</h3><ul><li><b>Specimens</b> sit in one of your four cells. A Specimen cannot attack on the turn it is played (summoning sickness). Many have effects, written on the card in [brackets].</li><li><b>Experiments</b> are played from your hand anywhere on your side, resolve their effect, then go to the incinerator.</li></ul>
<h3>Combat</h3><p>Attack by clicking an untapped Specimen during the Survive phase. The attacker taps. The defender may block with an untapped Specimen with [Blocker]. Compare Threat Levels (TL): the higher TL wins and the lower one goes to the incinerator, and if they are equal both go. An unblocked attack deals 1 damage to the opponent.</p>
<h3>Reading a Card</h3><p>Top: name (and alias) and power cost. Under the art: rarity symbol. Middle row: TL and the type line, written as <i>Stage Bioform · Phenotype</i>. Below: effect or flavor text. Bottom: setcode and art credit.</p>
<h3>Clearance Levels</h3><ul><li><span class="rr STD">${SH.STD}</span> white, STD (Standard): common</li><li><span class="rr RST">${SH.RST}</span> steel-blue, RST (Restricted): uncommon</li><li><span class="rr CIF">${SH.CIF}</span> amber, CIF (Classified): rare</li><li><span class="rr RDT">${SH.RDT}</span> crimson, RDT (Redacted): super rare</li></ul>
<h3>Bioforms and Tags</h3><ul><li><b>Bioforms:</b> human, canine, galline, ursine, leporine, synthoid, amalgam.</li><li><b>Phenotypes:</b> infected, mutated, vector, cadaver, cyborg, robot, android, anomaly.</li><li><b>Stages:</b> child, teen, adult, unidentified.</li></ul>
<h3>Effect Timing and Keywords</h3><ul><li><b>[On Play]</b> happens when the card is played. <b>[Feed Phase]</b> happens at the start of your Feed Phase. <b>[Main Phase]</b> Experiments resolve when played. Some Specimens have a Main Phase ability: click them during your Main Phase when they glow.</li><li><b>[Survive Phase]</b> effects trigger in battle. <b>[Your Turn]</b> and <b>[Opponent's Turn]</b> are ongoing effects that only apply on that turn. <b>[On Incineration]</b> happens when the Specimen is sent from the field to the incinerator.</li><li><b>[Blocker]</b> can block attacks. <b>[Rush]</b> can attack the turn it is played. <b>[Piercing]</b> deals 1 damage to the opponent when it destroys a lower-TL Specimen in battle.</li><li><b>TL numbers:</b> a TL of 1 counts as 1000 in effect text, so "3000 TL or less" means TL 3 or less. Fractions always round down: +1500 TL is +1 TL, and an effect that would only be +500 TL (+0) does nothing.</li></ul>
<h3>Challenges and Booster Packs</h3><p>In Specimen Challenges you duel a named Specimen who plays its own deck in its own style. Every victory earns a Containment Pack (5 cards: 3 Standard, 1 Restricted or Classified, and 1 Restricted, Classified or Redacted). Open packs from the Booster Packs page. You begin with a 50-card starter collection, and the Deck Builder only offers cards you own, up to 4 copies of each.</p><h3>Controls</h3><ul><li>Hover any card to preview it. Click a card in your hand to play it.</li><li>Press Survive, then click one of your Specimens to attack.</li><li>Click the deck or incinerator piles to view them.</li></ul>`;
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
 `<div class="orow"><span>Challenge progress and booster packs</span><button data-m="wipe2">Reset progress</button></div>`,
 `<div class="orow"><span>Defaults</span><button data-m="reset">Reset options</button></div>`].join('');
function menu(v='main'){const m=$('menu');m.hidden=false;
 const page=(t,sub,body,bk='back',bl='← Menu')=>`<div class="vp mp"><div class="vh"><div><h2>${t}</h2><small>${sub}</small></div><span class="x" data-m="${bk}">${bl}</span></div><div class="mtext">${body}</div></div>`;
 if(v=='rules')m.innerHTML=page('Rules','How to play Project Nexus',RULES);
 else if(v=='opts')m.innerHTML=page('Options','Saved automatically in this browser',optsHTML());
 else if(v=='chal')m.innerHTML=page('Specimen Challenges','Defeat a Specimen to earn a Containment Pack',chalHTML());
 else if(v=='packs')m.innerHTML=page('Booster Packs','Containment Pack · 5 cards',packsHTML());
 else if(v=='open')m.innerHTML=page('Pack Opened','Click a card to flip it',openHTML(),'packs','← Packs');
 else{const live=S&&S.hand&&!S.over;
  m.innerHTML=`<div class="mw"><div class="logo">Project <b>Nexus</b></div><p class="sub">// CONTAINMENT FACILITY</p><div class="haz"></div><div class="mb">${live?'<button data-m="resume">Continue Game</button>':''}<button data-m="play">Play vs AI</button><button data-m="chal">Specimen Challenges</button><button data-m="packs">Booster Packs${packs()?` <small>(${packs()})</small>`:''}</button><button disabled>Local 2-Player <small>(coming soon)</small></button><button data-m="deck">Deck Builder</button><button data-m="rules">Rules</button><button data-m="opts">Options</button></div><small id="mnote"></small><p class="ver">Work in progress · v0.2</p></div>`;
  $('mnote').textContent=CARDS.length?'':'Could not load cards.json. Open the game through GitHub Pages or a local server, not by double-clicking.'}}
$('menu').onclick=e=>{const t=e.target.closest('button,.x,.flip');if(!t||t.disabled)return;const m=t.dataset.m,o=t.dataset.o;
 if(m=='play'){init()}
 else if(m=='chal')menu('chal');else if(m=='packs')menu('packs');
 else if(m=='fight'){init(OPPS.find(x=>x.id==t.dataset.id))}
 else if(m=='openpack')openPack();
 else if(m=='flip'){PK.rev[+t.dataset.i]=1;PK.last=+t.dataset.i;sfx(520,.08,'triangle');menu('open')}
 else if(m=='revall'){PK.rev=PK.rev.map(()=>1);PK.last=-1;menu('open')}
 else if(m=='wipe2'){if(t.dataset.arm){['nexus.packs','nexus.coll','nexus.coll2','nexus.wins'].forEach(k=>{try{localStorage.removeItem(k)}catch{}});delete t.dataset.arm;t.textContent='Reset'}else{t.dataset.arm=1;t.textContent='Click again to confirm'}}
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
