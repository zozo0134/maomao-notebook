/* 书架：两个人存同人文的地方。书放在私密书仓，对过暗号才读得到。
   txt / epub 自己排版，pdf 用 vendor/pdfjs；图文是一包图（cbz），左右翻；
   丢进来的链接先占一行（data.wait=true，file_path 已经定好），九九取完图传到那个 file_path 再把 wait 去掉；进度各记各的（prog_a / prog_b）。 */
window.MaoShelf=(()=>{
"use strict";
const MAX=50*1024*1024;
const COLS=["#f28aac","#c79be0","#8fb8e6","#86c9a8","#f0b56c","#e88f82","#b79c84","#7f8fb8"];
const V="vendor/";
let won=false,alb=null,F={k:"all",by:"kind"},ft=[],X,el,books=[],sig="",ok=null,q="",on=false,sheet=null,busy=false,adding=null;
const $=s=>document.querySelector(s);
const E=s=>X.esc(s);
const D=b=>b&&b.data&&typeof b.data==="object"?b.data:{};
const other=()=>X.me()==="a"?"b":"a";
const prog=(b,w)=>{const p=b["prog_"+w];return p&&typeof p==="object"?p:null};
const FMT=f=>f==="cbz"?"图文":f||"";
const KN={pic:"图文",short:"短篇",long:"长篇"};
const kind=b=>!isCard(b)?"long":D(b).fmt==="cbz"?"pic":"short";
const tagsOf=b=>Array.isArray(D(b).tags)?D(b).tags.filter(t=>typeof t==="string"&&t):[];
const cutTags=v=>[...new Set(String(v||"").split(/[\s,，、;；#＃]+/).map(t=>t.trim().slice(0,12)).filter(Boolean))].slice(0,8);
const allTags=()=>{const c={};books.forEach(b=>tagsOf(b).forEach(t=>c[t]=(c[t]||0)+1));return Object.keys(c).sort((a,b)=>c[b]-c[a]||a.localeCompare(b,"zh"))};
const NOW="没写作者",BY={kind:["类型",b=>KN[kind(b)]],writer:["作者",b=>String(D(b).writer||"").trim()||NOW]};
const tagFld=v=>{const l=allTags().slice(0,20);return `<label class="fld">标签，空格隔开<input id="eG" maxlength="120" value="${E(v||"")}" placeholder="比如 甜 现代 日常"></label>${l.length?`<div class="chips">${l.map(t=>`<button type="button" data-tg="${E(t)}">#${E(t)}</button>`).join("")}</div>`:""}`};
const isCard=b=>{const d=D(b);return d.wait||(d.look?d.look==="card":d.fmt==="cbz"||(d.fmt==="txt"&&+d.size>0&&+d.size<=60000))};
const linkOf=b=>/^https?:\/\//i.test(D(b).link||"")?D(b).link:"";
const pct=p=>p?Math.max(0,Math.min(100,Math.round(+p.p||0))):0;
const mb=n=>n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round((+n||0)/1024))+" KB";
const noTable=e=>/PGRST205|42P01/.test(e&&e.message||"");
const JH={"Content-Type":"application/json",Prefer:"return=representation"};

const css=document.createElement("style");css.textContent=`
#shelf{flex:1;padding:14px 12px 90px}
.s-bar{display:flex;gap:8px;align-items:center;margin-bottom:14px}
.s-bar input{flex:1;font-size:16px;border:1.5px solid var(--line);border-radius:999px;min-height:42px;padding:0 14px;background:var(--card);color:inherit}
.s-g{margin-bottom:22px}
.s-g h3{margin:0 0 8px;font-size:15px;color:var(--deep)}.s-g h3 small{font-weight:400;color:var(--soft)}
.s-row{display:grid;grid-template-columns:repeat(auto-fill,48px);grid-auto-rows:200px;column-gap:5px;align-items:end;padding:0 10px;border-radius:12px;background:repeating-linear-gradient(to bottom,light-dark(#fff8fb,#33212b) 0 188px,light-dark(#f3b9cd,#7a4a5f) 188px 191px,light-dark(#e79db7,#63394c) 191px 200px);overflow:hidden}
.bk{position:relative;width:48px;margin:0 0 12px;padding:16px 4px 6px;border:0;border-radius:6px 6px 2px 2px;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:4px;box-shadow:inset 5px 0 6px -3px rgba(255,255,255,.45),inset -5px 0 7px -3px rgba(60,20,40,.28);text-align:start}
.bk b{writing-mode:vertical-rl;flex:1;min-height:0;max-width:38px;overflow:hidden;font-size:13.5px;line-height:1.3;font-weight:700;letter-spacing:.04em;text-shadow:0 1px 2px rgba(60,20,40,.4);overflow-wrap:anywhere}
.bk i{flex:none;font-style:normal;font-size:10px;line-height:1;background:rgba(60,20,40,.28);border-radius:4px;padding:3px 4px}
.bk u{position:absolute;top:0;left:8px;width:9px;background:#fff6c9;text-decoration:none;clip-path:polygon(0 0,100% 0,100% 100%,50% calc(100% - 4px),0 100%);box-shadow:0 1px 2px rgba(0,0,0,.2)}
.bk em{position:absolute;top:3px;right:4px;font-style:normal;font-size:10px;line-height:1;background:#fff;color:#c43d6f;border-radius:4px;padding:2px 3px;font-weight:700}
.p2{display:grid;grid-template-columns:auto 1fr auto;gap:6px 10px;align-items:center;font-size:13px;color:var(--soft);margin:12px 0}
.p2 span{height:8px;border-radius:9px;background:var(--line);overflow:hidden}.p2 span i{display:block;height:100%;background:var(--pink)}
.chips [aria-pressed=true]{background:#ff8fb5;border-color:#ff8fb5;color:#fff}
.up{border:1.5px solid var(--line);border-radius:14px;padding:8px 10px;margin-top:8px;background:var(--bg)}
.up small{color:var(--soft);font-size:12px;overflow-wrap:anywhere}.up .bad{color:var(--deep);font-weight:700}
.upt{display:flex;align-items:center;gap:6px}.upt small{flex:1}
.up button{border:0;background:transparent;color:var(--soft);min-width:36px;min-height:36px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.chips button{border:1.5px solid var(--line);background:var(--bg);color:var(--deep);border-radius:999px;min-height:34px;padding:0 12px;font-size:13px}
#rd{position:fixed;inset:0;z-index:25;display:flex;flex-direction:column;background:var(--rb);color:var(--ri);--rb:#fffaf6;--ri:#40333a;--rl:#eadfe0;--rs:#8d7a83}
#rd[data-bg=pink]{--rb:#fff0f4;--ri:#54303f;--rl:#f6cfdc;--rs:#9b6f80}
#rd[data-bg=green]{--rb:#e6f0e2;--ri:#2f3d30;--rl:#c5d8bf;--rs:#66785f}
#rd[data-bg=night]{--rb:#1d181b;--ri:#c9bcc1;--rl:#3a3036;--rs:#94858c}
.rh,.rf{flex:none;display:flex;align-items:center;gap:6px;padding:6px 10px;border-color:var(--rl);font-size:13px;color:var(--rs)}
.rh{border-bottom:1px solid var(--rl);padding-top:calc(6px + env(safe-area-inset-top))}
.rf{border-top:1px solid var(--rl);padding-bottom:calc(6px + env(safe-area-inset-bottom));justify-content:space-between}
.rh b{flex:1;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}
.rh button,.rf button{border:0;background:transparent;color:var(--ri);min-height:44px;min-width:44px;padding:0 10px;border-radius:12px;font-size:14px}
.rf button:disabled{opacity:.3}
.rset{flex:none;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:8px 14px;border-bottom:1px solid var(--rl);font-size:13px;color:var(--rs)}
.rset div{display:flex;gap:8px;align-items:center}
.rset button{border:1.5px solid var(--rl);background:transparent;color:var(--ri);min-width:40px;min-height:40px;border-radius:12px;font-size:14px}
.rset .bg{border-radius:50%}.rset .on{border-color:#ff8fb5;box-shadow:0 0 0 2px #ff8fb5}
#rd [hidden]{display:none!important}
.rbd{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.rt{max-width:680px;margin:0 auto;padding:26px 22px 60px;font-size:var(--fs,18px);line-height:1.85;overflow-wrap:anywhere}
.rt h2{font-size:1.25em;line-height:1.4;margin:0 0 1.2em}
.rt p{margin:0 0 .7em;text-indent:2em}.rt h1,.rt h3,.rt h4{font-size:1.15em;line-height:1.4}
.rt .ctr{text-align:center;text-indent:0}.rt img{max-width:100%;height:auto;display:block;margin:.8em auto}
.rt p:has(img){text-indent:0}.rt blockquote{margin:1em 0;padding-inline-start:1em;border-inline-start:3px solid var(--rl)}
.rt table{max-width:100%;border-collapse:collapse}.rt td,.rt th{border:1px solid var(--rl);padding:4px 8px}
.rt pre{white-space:pre-wrap}.rt [data-go]{color:#d9578a;text-decoration:underline;cursor:pointer}
.rn{display:block;margin:36px auto 0;border:1.5px solid var(--rl);background:transparent;color:var(--ri);border-radius:999px;min-height:46px;padding:0 26px;font-size:15px}
.rw{display:grid;place-items:center;min-height:60%;padding:30px;text-align:center;color:var(--rs)}
.toc{position:absolute;inset:0;z-index:2;background:var(--rb);overflow:auto;padding:calc(8px + env(safe-area-inset-top)) 14px 40px}
.toc button{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--rl);background:transparent;color:var(--ri);min-height:46px;padding:8px 6px;font-size:15px}
.toc button.on{color:#d9578a;font-weight:700}.toc .tx0{position:sticky;top:0;background:var(--rb);text-align:right;color:var(--rs)}
.s-k{display:flex;align-items:center;gap:20px;margin:2px 4px 14px;border-bottom:1.5px solid var(--line)}
.s-k button{flex:none;position:relative;border:0;background:transparent;color:var(--soft);padding:0;min-height:42px;font-size:15px}.s-k button small{font-size:11.5px;opacity:.75;margin-left:1px}
.s-k button[aria-pressed=true]{color:var(--deep);font-weight:700}.s-k button[aria-pressed=true]::after{content:"";position:absolute;left:0;right:0;bottom:-1.5px;height:3px;border-radius:3px;background:#ff8fb5}
.s-k select{margin-left:auto;border:0;background:transparent;color:var(--soft);font-size:13.5px;min-height:42px;max-width:96px}
.s-t{display:flex;gap:8px;overflow-x:auto;margin:0 -12px 18px;padding:0 16px;scrollbar-width:none}.s-t::-webkit-scrollbar{display:none}
.s-t button{flex:none;border:0;background:light-dark(#fbdde7,#4a2f3b);color:var(--deep);border-radius:999px;min-height:32px;padding:0 12px;font-size:13px}.s-t button[aria-pressed=true]{background:#ff8fb5;color:#fff}
.cv.q4{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:3px;background:var(--line)}.cv.q4>span{overflow:hidden;min-width:0;min-height:0;background:var(--card)}.cv.q4 img,.ph .cv img{object-fit:cover!important;object-position:top!important}
.cd.al{overflow:visible}.cd.al .op{position:relative;z-index:1;background:var(--card);border-radius:14px;overflow:hidden}
.cd.al::before{content:"";position:absolute;inset:-6px 10px auto;height:30px;border:1.5px solid var(--line);border-radius:14px;background:var(--card)}
.ahd{display:flex;align-items:center;gap:8px;margin-bottom:12px}.ahd b{flex:1;font-size:17px;color:var(--deep)}.ahd small{color:var(--soft);font-size:13px}
.phs{display:grid;grid-template-columns:repeat(auto-fill,minmax(106px,1fr));gap:12px 8px}
.ph{position:relative;min-width:0}.ph .op{display:block;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left}
.ph .cv{aspect-ratio:1;border-radius:10px;background:var(--card);border:1px solid var(--line)}.ph .cv i{right:5px;bottom:5px;font-size:10px;padding:3px 6px}.ph .cv em{top:5px;left:5px}
.ph .in{display:block;padding:4px 30px 0 2px;min-height:38px}.ph .in b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;font-weight:500;line-height:1.4;overflow-wrap:anywhere}
.ph .mo{position:absolute;right:-4px;bottom:0;width:36px;height:40px;border:0;background:transparent;color:var(--soft);font-size:16px}
#sWhat{display:block;box-sizing:border-box;width:100%;margin-top:4px;padding:10px 12px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:light-dark(#54303f,#f0dfe6);font:inherit;font-size:16px;line-height:1.6;resize:vertical}
#wish{flex:1;padding:16px 12px 90px}.wh{display:flex;align-items:center;gap:10px;margin-bottom:8px}.wh h3{flex:1;margin:0;font-size:16px;color:var(--deep)}.wh h3 small{font-weight:400;color:var(--soft)}.ws p{margin:4px 0 12px;color:var(--soft);font-size:14px}
.ws button em{font-style:normal;color:#ff4d7d;font-size:12px;font-weight:700;margin-right:6px}
.ws{margin:0 0 20px;padding:12px 14px 4px;border:1.5px dashed var(--line);border-radius:16px;background:var(--card)}
.ws [data-bk]{display:flex;gap:10px;align-items:baseline;width:100%;min-height:44px;padding:9px 0;border:0;border-top:1px solid var(--line);background:transparent;color:inherit;text-align:left;font-size:14px}
.wh+[data-bk]{border-top:0}.ws [data-bk] span{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.5}.ws [data-bk] small{flex:none;color:var(--soft);font-size:12px}.ws [data-bk] small.ok{color:var(--deep);font-weight:700}
.wq{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}.wq button{border:1.5px solid var(--line);background:var(--bg);color:var(--deep);border-radius:999px;min-height:34px;padding:0 12px;font-size:13px}
.cds{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:12px;margin-bottom:14px}
.cd{position:relative;background:var(--card);border:1.5px solid var(--line);border-radius:16px;overflow:hidden}
.cd .op{display:block;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left}
.cv{position:relative;display:block;aspect-ratio:1/1.12;overflow:hidden;background:var(--bg)}
.cv img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
.cv .ex{display:block;height:100%;padding:14px 13px 0;font-size:13px;line-height:1.75;white-space:pre-line;overflow:hidden;color:light-dark(#6a4a58,#dcc6cf);-webkit-mask-image:linear-gradient(#000 65%,transparent);mask-image:linear-gradient(#000 65%,transparent)}
.cd .in{display:block;padding:8px 40px 10px 12px;border-top:1.5px solid var(--line);min-height:62px}
.cd .in b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:14px;line-height:1.4;overflow-wrap:anywhere}
.cd .in small{display:block;color:var(--soft);font-size:12px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cd .mo{position:absolute;right:0;bottom:4px;width:42px;height:44px;border:0;background:transparent;color:var(--soft);font-size:18px}
.cv i{position:absolute;right:8px;bottom:8px;font-style:normal;font-size:11px;line-height:1;background:rgba(60,20,40,.55);color:#fff;border-radius:999px;padding:4px 7px}
.cv em{position:absolute;top:8px;left:8px;font-style:normal;font-size:11px;line-height:1;background:#ff8fb5;color:#fff;border-radius:999px;padding:4px 7px;font-weight:700}
.cv u{position:absolute;left:0;bottom:0;height:3px;background:#ff8fb5;text-decoration:none}
.cd.wait{border-style:dashed}.cd.wait .cv{display:grid;place-items:center;color:var(--soft);font-size:13px}
.s-bar input{min-width:0}.s-bar .btn{flex:none}.sheet a.src{color:var(--deep);overflow-wrap:anywhere}
.pics{touch-action:pan-y pinch-zoom}.pic{min-height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center}
.pic img{display:block;width:calc(min(100%,720px)*var(--z,1));max-width:none;height:auto;flex:none;-webkit-user-drag:none}.pic.big{align-items:flex-start}
.pic p{width:min(100%,720px);margin:0;padding:18px 20px;font-size:var(--fs,18px);line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
.ths{flex:none;display:flex;gap:6px;overflow-x:auto;padding:8px 10px;border-top:1px solid var(--rl)}
.ths button{flex:none;width:44px;height:56px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:var(--rl)}.ths button.on{border-color:#ff8fb5}
.ths img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.pg{margin:0 auto 10px;background:#fff;position:relative}.pg canvas{display:block;width:100%;height:100%}
`;
document.head.appendChild(css);

/* ---------- 架子 ---------- */
async function refresh(){if(!X.me()||!X.room())return;
 try{const rows=await X.rest("books?select=*&order=id.asc&limit=1000"),s=JSON.stringify(rows);ok=true;
  if(s!==sig){books=rows;sig=s;if(on||won)draw()}
  else if(on&&!el.childElementCount)draw();
  dots()}
 catch(e){if(noTable(e))ok=false;else if(ok===null&&on)ok="net";if(on&&!books.length)draw()}}
const seenKey=()=>"mao_bseen_"+X.me();
/* 许愿：books 里的一行，data.wait=true；想要什么写在 data.wish，或者只有一个 data.link。九九办完写 data.reply、data.done */
const isW=b=>!!(D(b).wait||D(b).wish),real=()=>books.filter(b=>!isW(b));
const wishTxt=b=>{const w=D(b).wish||{};if(w.site)return w.what||"网页的愿望";return [w.who,w.who||w.what?w.where:"",w.range,w.what].filter(x=>typeof x==="string"&&x).join(" · ")||w.note||linkOf(b)||"许了个愿"};
const siteW=b=>!!(D(b).wish&&D(b).wish.site),wk=()=>"mao_wseen_"+X.me(),wseen=()=>{try{const o=JSON.parse(X.store(wk())||"{}");return {id:+o.id||0,done:Array.isArray(o.done)?o.done:[]}}catch(e){return {id:0,done:[]}}};
const wNew=b=>{const o=wseen();return isW(b)&&((b.author!==X.me()&&b.id>o.id&&!D(b).done)||(!!D(b).done&&!o.done.includes(b.id)))};
const dots=()=>{X.dot(real().some(isNew));if(X.wdot)X.wdot(books.some(wNew))};
const isNew=b=>b.author!==X.me()&&!prog(b,X.me())&&b.id>(+X.store(seenKey())||0);
function spine(b){const d=D(b),p=pct(prog(b,X.me())),h=158+((b.id*7)%4)*9;
 return `<button type="button" class="bk${d.wait?" wait":""}" data-bk="${b.id}" style="height:${h}px;background-color:${COLS.includes(d.color)?d.color:COLS[b.id%COLS.length]}" aria-label="${E(b.title)}">${prog(b,X.me())?`<u style="height:${16+Math.round(p*.5)}px"></u>`:""}${isNew(b)?"<em>新</em>":""}<b>${E(b.title)}</b><i>${d.wait?"等取":E(FMT(d.fmt))}</i></button>`}
function card(b){const d=D(b),p=prog(b,X.me());
 return `<div class="cd"><button type="button" class="op" data-op="${b.id}"><span class="cv"><span data-cv="${b.id}" style="display:contents"></span>${isNew(b)?"<em>新</em>":""}${d.fmt==="cbz"&&d.n?`<i>${+d.n} 张</i>`:""}${p?`<u style="width:${pct(p)}%"></u>`:""}</span><span class="in"><b>${E(b.title)}</b><small>${E(d.writer||FMT(d.fmt))}</small>${tagsOf(b).length?`<small>${tagsOf(b).map(t=>"#"+E(t)).join(" ")}</small>`:""}</span></button><button type="button" class="mo" data-bk="${b.id}" aria-label="${E(b.title)} 的信息">⋯</button></div>`}
/* 相册：同一个作者的图文有两篇以上就叠成一本，点进去一格一格摆开；搜索、点标签时照样一篇篇摊开 */
const wOf=b=>String(D(b).writer||"").trim(),alName=w=>(w.replace(/[（(].*$/,"").trim()||w||"没写作者")+" 的相册";
const inAl=b=>!isW(b)&&kind(b)==="pic",when=b=>D(b).posted||String(b.created_at||"").slice(0,10);
const alList=w=>books.filter(b=>inAl(b)&&wOf(b)===w).sort((a,b)=>when(a)<when(b)?1:when(a)>when(b)?-1:b.id-a.id);
const cnt=l=>`${l.length} 篇 · ${l.reduce((n,b)=>n+(+D(b).n||0),0)} 张`;
function cards(l){if(q.trim()||ft.length)return l.map(card).join("");const seen=new Set();
 return l.map(b=>{const w=wOf(b),a=inAl(b)?l.filter(x=>inAl(x)&&wOf(x)===w):[];if(a.length<2)return card(b);if(seen.has(w))return "";seen.add(w);const all=alList(w);
  return `<div class="cd al"><button type="button" class="op" data-al="${E(w)}"><span class="cv q4">${all.slice(0,4).map(x=>`<span data-cv="${x.id}"></span>`).join("")}${all.some(isNew)?"<em>新</em>":""}</span><span class="in"><b>${E(alName(w))}</b><small>${cnt(all)}</small></span></button></div>`}).join("")}
function album(){const l=alList(alb);return `<div class="ahd"><button type="button" class="btn" data-alx>‹ 书架</button><b>${E(alName(alb))}</b><small>${cnt(l)}</small></div><div class="phs">${l.map(b=>{const p=prog(b,X.me());return `<div class="ph"><button type="button" class="op" data-op="${b.id}"><span class="cv"><span data-cv="${b.id}" style="display:contents"></span>${isNew(b)?"<em>新</em>":""}<i>${+D(b).n||""} 张</i>${p?`<u style="width:${pct(p)}%"></u>`:""}</span><span class="in"><b>${E(b.title)}</b></span></button><button type="button" class="mo" data-bk="${b.id}" aria-label="${E(b.title)} 的信息">⋯</button></div>`}).join("")}</div>`}
/* 封面：图文存一张小图在书旁边（<file_path>.t.jpg），没有就现做一张补上；短篇取开头几行 */
const cvs={};let cvIo=null;
function cover(b){return cvs[b.id]||(cvs[b.id]=(async()=>{
 if(D(b).fmt==="txt"){const t=decode(await getFile(b)).replace(/^\uFEFF/,"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(t.length>1&&t[0].length<40)t.shift();return {t:t.join("\n").slice(0,220)}}
 if(D(b).fmt!=="cbz")return {t:""};
 const tp=b.file_path+".t.jpg",g=await fetch(FU("authenticated/books/"+tp),{headers:FH()});if(g.ok)return {u:URL.createObjectURL(await g.blob())};
 if(!window.fflate)await loadJs(V+"fflate.js");const k0=[];const buf=new Uint8Array(await getFile(b));window.fflate.unzipSync(buf,{filter:f=>{if(/\.(jpe?g|png|webp|gif)$/i.test(f.name)&&!/^__MACOSX/.test(f.name))k0.push(f.name);return false}});
 const k=k0.sort((a,c)=>a.localeCompare(c,"en",{numeric:true}))[0];if(!k)return {t:""};const im=await createImageBitmap(new Blob([window.fflate.unzipSync(buf,{filter:f=>f.name===k})[k]]));
 const w=Math.min(480,im.width),h=Math.round(Math.min(im.height*w/im.width,w*1.4)),c=document.createElement("canvas");c.width=w;c.height=h;const q2=c.getContext("2d");q2.fillStyle="#fff";q2.fillRect(0,0,w,h);q2.drawImage(im,0,0,w,im.height*w/im.width);
 const o=await new Promise(y=>c.toBlob(y,"image/jpeg",.82));put(tp,o,"jpg",()=>{}).catch(()=>{});return {u:URL.createObjectURL(o)}})().catch(e=>{console.warn("cover",e);delete cvs[b.id];return {t:""}}))}
function covers(){if(cvIo)cvIo.disconnect();cvIo=new IntersectionObserver(es=>es.forEach(async x=>{if(!x.isIntersecting)return;cvIo.unobserve(x.target);for(const n of x.target.querySelectorAll("[data-cv]")){const b=books.find(y=>y.id===+n.dataset.cv);if(!b)continue;
  const c=await cover(b);if(!n.isConnected)return;const e=document.createElement(c.u?"img":"span");if(c.u){e.alt="";e.onload=()=>{if(e.naturalWidth>e.naturalHeight)e.style.objectFit="contain",e.style.objectPosition="center"};e.src=c.u}else{e.className="ex";e.textContent=c.t}n.replaceChildren(e)}}),{rootMargin:"300px"});
 el.querySelectorAll(".cd:not(.wait) .cv,.ph .cv").forEach(n=>cvIo.observe(n))}
function wrows(l){return l.sort((a,b)=>!!D(a).done-!!D(b).done||b.id-a.id).map(b=>`<button type="button" data-bk="${b.id}"><span>${wNew(b)?"<em>新</em>":""}${E(wishTxt(b))}</span><small${D(b).done?' class="ok"':""}>${D(b).done?(siteW(b)?"做好了":"取来了"):E(X.NAME[b.author]||"")+" · "+(D(b).doing?"在做":"等九九")}</small></button>`).join("")}
function drawWish(){const w=X.wel;if(!w)return;if(ok!==true){w.innerHTML=`<div class="empty"><p>${ok===false?"书架还没通电，许愿也得等等。":ok==="net"?"网有点慢，还在试…":"翻愿望中…"}</p></div>`;return}
 const all=books.filter(isW),box=(t,l,at,bt,em)=>`<div class="ws"><div class="wh"><h3>${t} <small>${l.filter(b=>!D(b).done).length||""}</small></h3><button type="button" class="btn main" ${at}>${bt}</button></div>${l.length?wrows(l):`<p>${em}</p>`}</div>`;
 w.innerHTML=box("想看的文",all.filter(b=>!siteW(b)),"data-lk","许愿","想存谁的文，写下来，九九去取。")+box("网页想改的",all.filter(siteW),"data-ls","提一个","想加什么、哪里不顺手，都能提。")}
function bars(at){const n=k=>real().filter(b=>k==="all"||kind(b)===k).length,bt=(a,v,on,t)=>`<button type="button" data-${a}="${E(v)}" aria-pressed="${on}">${t}</button>`;
 return `<div class="s-k">${[["all","全部"],...Object.entries(KN)].filter(([k])=>k==="all"||n(k)).map(([k,t])=>bt("fk",k,F.k===k,`${t} <small>${n(k)}</small>`)).join("")}<select data-bysel aria-label="怎么排">${Object.entries(BY).map(([k,v])=>`<option value="${k}"${F.by===k?" selected":""}>按${v[0]}</option>`).join("")}</select></div>${at.length?`<div class="s-t">${at.map(t=>bt("ft",t,ft.includes(t),"#"+E(t))).join("")}</div>`:""}`}
function draw(){if(won)drawWish();if(!on)return;
 if(alb!==null&&alList(alb).length){el.innerHTML=album();covers();return}alb=null;
 const sx=[...el.querySelectorAll(".s-t")].map(n=>n.scrollLeft);setTimeout(()=>el.querySelectorAll(".s-t").forEach((n,i)=>n.scrollLeft=sx[i]||0));
 const act=document.activeElement,foc=act&&act.id==="sq"?[act.selectionStart,act.selectionEnd]:null;
 const at=allTags();ft=ft.filter(t=>at.includes(t));if(F.k!=="all"&&!real().some(b=>kind(b)===F.k))F.k="all";
 const ws=q.trim().toLowerCase().split(/\s+/).filter(Boolean),hay=b=>[b.title,D(b).writer,D(b).cp,KN[kind(b)],...tagsOf(b).map(t=>"#"+t)].join(" ").toLowerCase();
 const l=real().filter(b=>(F.k==="all"||kind(b)===F.k)&&ft.every(t=>tagsOf(b).includes(t))&&ws.every(w=>hay(b).includes(w)));
 let body;
 if(ok===false)body=`<div class="empty"><p>书架搭好了，还没通电。<br>等 zozo 在后台跑完那一步，就能往上放了。</p></div>`;
 else if(ok==="net"&&!books.length)body=`<div class="empty"><p>网有点慢，还在试…</p></div>`;
 else if(ok===null)body=`<div class="empty"><p>翻书架中…</p></div>`;
 else if(!real().length)body=`<div class="empty"><svg viewBox="0 0 64 64" width="90" height="90" aria-hidden="true"><use href="#cat"/></svg><p>架子还空着喵。txt、epub、pdf、一组图都能放，想要谁的文就许个愿。</p></div>`;
 else if(!l.length)body=`<div class="empty"><p>没找到</p></div>`;
 else{const g={},of=BY[F.by][1];l.forEach(b=>(g[of(b)]=g[of(b)]||[]).push(b));const ord=Object.values(KN),ks=Object.keys(g).sort((a,b)=>F.by==="kind"?ord.indexOf(a)-ord.indexOf(b):(a===NOW)-(b===NOW)||a.localeCompare(b,"zh"));
  body=ks.map(s=>`<div class="s-g"><h3>${E(s)} <small>${g[s].length}</small></h3>${(c=>c.length?`<div class="cds">${cards(c.reverse())}</div>`:"")(g[s].filter(isCard))}${(c=>c.length?`<div class="s-row">${c.map(spine).join("")}</div>`:"")(g[s].filter(b=>!isCard(b)))}</div>`).join("")}
 el.innerHTML=`${ok===true?`<div class="s-bar">${books.length?`<input id="sq" type="search" placeholder="搜书名、作者、标签" aria-label="搜书架" value="${E(q)}">`:""}<label class="btn main">放一本<input type="file" id="sf" accept=".txt,.epub,.pdf,text/plain,application/pdf,application/epub+zip,image/jpeg,image/png,image/webp,image/gif" multiple hidden></label><button type="button" class="btn" data-lk>许愿</button></div>${real().length?bars(at):""}`:""}${body}`;
 covers();
 if(foc){const i=$("#sq");if(i){i.focus({preventScroll:true});i.setSelectionRange(foc[0],foc[1])}}
}

/* ---------- 小抽屉 ---------- */
function openSheet(html){if(!sheet){sheet=document.createElement("div");sheet.className="ov";document.body.appendChild(sheet);
  sheet.addEventListener("click",sheetClick)}
 sheet.innerHTML=`<div class="sheet" role="dialog">${html}</div>`;sheet.hidden=false;document.body.style.overflow="hidden"}
function closeSheet(){if(!sheet||sheet.hidden||busy)return;sheet.hidden=true;sheet.innerHTML="";adding=null;document.body.style.overflow=""}
const smsg=t=>{const m=sheet&&sheet.querySelector(".msg");if(m)m.textContent=t};
const top0=t=>`<div class="sh-top"><h3>${t}</h3><button type="button" class="x" data-sx aria-label="关上">✕</button></div>`;
const WQ={where:["微博","小红书","AO3"],range:["现在能看到的全部","最近半年","最近一个月"],what:["全都要","长篇","短打","图文"]};
function linkSheet(b){const d=b?D(b):{},w=d.wish||{},ws=[...new Set(real().map(wOf).filter(Boolean))].slice(0,8),wq=(k,l)=>l.length?`<div class="wq">${l.map(t=>`<button type="button" data-wq="${k}" data-v="${E(t)}">${E(k==="Who"?alName(t).replace(/ 的相册$/,""):t)}</button>`).join("")}</div>`:"";
 openSheet(`${top0(b?"改愿望":"许个愿")}<p>都是选填，写一样就能许。写得细，九九取得准。</p><label class="fld">想要谁的<input id="wWho" maxlength="60" value="${E(w.who||"")}" placeholder="作者的名字"></label>${wq("Who",ws)}
  <label class="fld">在哪个平台<input id="wWhere" maxlength="20" value="${E(w.where||"")}" placeholder="别的平台就自己写"></label>${wq("Where",WQ.where)}
  <label class="fld">链接，主页或者某一条都行<input id="lU" maxlength="2000" value="${E(d.link||"")}" placeholder="贴了就不怕重名找错人"></label>
  <label class="fld">什么时候的<input id="wRange" maxlength="40" value="${E(w.range||"")}" placeholder="比如 去年十月到现在"></label>${wq("Range",WQ.range)}
  <label class="fld">要什么<input id="wWhat" maxlength="60" value="${E(w.what||"")}" placeholder="比如 只要甜的长篇"></label>${wq("What",WQ.what)}
  <label class="fld">还有要说的，可以空着<input id="wNote" maxlength="200" value="${E(w.note||"")}" placeholder="比如 吐槽不要"></label>
  <div class="btns"><button type="button" class="btn main" data-lsave="${b?b.id:""}">${b?"改好了":"许愿"}</button></div><div class="msg" role="status"></div>`)}
const WP=["碎碎念","书架","许愿","看书的时候","整个网页"];
function siteSheet(b){const w=b?D(b).wish:{};
 openSheet(`${top0(b?"改一改":"网页想改的")}<label class="fld">想要什么<textarea id="sWhat" maxlength="400" rows="4" placeholder="比如 想给回复也能贴贴纸">${E(w.what||"")}</textarea></label>
  <label class="fld">在哪一块，可以空着<input id="wWhere" maxlength="20" value="${E(w.where||"")}"></label><div class="wq">${WP.map(t=>`<button type="button" data-wq="Where" data-v="${t}">${t}</button>`).join("")}</div>
  <div class="btns"><button type="button" class="btn main" data-ssave="${b?b.id:""}">${b?"改好了":"提上去"}</button></div><div class="msg" role="status"></div>`)}
async function putWish(old,title,data){busy=true;smsg("许着…");try{const o=await X.rest(old?`books?id=eq.${old.id}`:"books",{method:old?"PATCH":"POST",headers:JH,body:JSON.stringify(old?{title,data}:{author:X.me(),title,file_path:rnd()+".cbz",data})});
  if(!Array.isArray(o)||!o[0])throw 0;books=old?books.map(x=>x.id===old.id?o[0]:x):books.concat(o[0]);sig="";busy=false;closeSheet();draw();if(!won&&X.go)X.go("wish")}catch(e){busy=false;smsg("没许上，等一下再试")}}
function saveSite(id){const what=$("#sWhat").value.trim(),where=$("#wWhere").value.trim();if(!what){smsg("写一句想要什么");return}
 const old=books.find(b=>b.id===+id);return putWish(old,what.replace(/\s+/g," ").slice(0,100),{...(old?D(old):{wait:true}),wish:{site:true,what,where}})}
async function saveLink(id){const v=k=>$("#w"+k).value.trim(),w={who:v("Who"),where:v("Where"),range:v("Range"),what:v("What"),note:v("Note")},raw=$("#lU").value.trim(),m=/https?:\/\/[^\s\u3000-\u9fff，。；）】》"'<>]+/i.exec(raw),link=m?m[0]:"";
 if(raw&&!link||link.length>600){smsg("链接没认出来");return}if(!w.where&&link)w.where=/weibo\.|t\.cn\//i.test(link)?"微博":/xiaohongshu|xhslink/i.test(link)?"小红书":/archiveofourown|ao3\.org/i.test(link)?"AO3":"";
 if(!link&&!w.who&&!w.what&&!w.note){smsg("写一样就行，想要谁的或者要什么");return}
 const old=books.find(b=>b.id===+id);if(!old&&link&&real().some(b=>linkOf(b)===link)){smsg("这条已经在架子上了");return}
 const data={...(old?D(old):{fmt:"cbz",wait:true}),link,wish:w},title=([w.who,w.where,w.range,w.what].filter(Boolean).join(" · ")||w.note||"一条链接").slice(0,100);
 return putWish(old,title,data)}
function bookSheet(b){const d=D(b),bar=w=>{const p=prog(b,w);return `<div>${E(X.NAME[w])}</div><span><i style="width:${pct(p)}%"></i></span><div>${p?pct(p)+"%":"还没翻"}</div>`};
 const mine=b.author===X.me(),t=new Date(b.created_at),lk=linkOf(b),src=lk?`<p><a class="src" href="${E(lk)}" target="_blank" rel="noopener noreferrer">${isW(b)?E(lk):"原帖"}</a></p>`:"",rm=mine?`<button type="button" class="btn" data-rm="${b.id}">拿下来</button>`:"";
 if(isW(b)){const w=d.wish||{},ln=(k,v)=>v?`<p>${k}：${E(v)}</p>`:"";openSheet(`${top0(w.site?(d.done?"做好了":d.doing?"九九在做":"等九九来做"):d.done?"取来了":"等九九来取")}${w.site?`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${E(w.what||"")}</p>${ln("在哪一块",w.where)}`:""}${w.site?"":ln("谁的",w.who)}${w.site?"":ln("平台",w.where)+ln("什么时候的",w.range)+ln("要什么",w.what)}${ln("备注",w.note)}${src}${d.reply?`<div class="up">🦊 ${E(d.reply)}</div>`:""}<p>${E(X.NAME[b.author]||"")} ${t.getMonth()+1}/${t.getDate()} 许的</p><div class="btns">${mine&&!d.done?`<button type="button" class="btn" data-wed="${b.id}">改一改</button>`:""}${rm}</div><div class="msg" role="status"></div>`);return}
 openSheet(`${top0(E(b.title))}
  ${d.writer||d.cp?`<p>${[d.writer,d.cp].filter(Boolean).map(E).join(" · ")}</p>`:""}
  ${tagsOf(b).length?`<p>${tagsOf(b).map(t=>"#"+E(t)).join(" ")}</p>`:""}${src}<p>${E(FMT(d.fmt))}${d.n?` ${+d.n} 张`:""} · ${mb(d.size)} · ${E(X.NAME[b.author]||"")} ${t.getMonth()+1}/${t.getDate()} 放的</p>
  <div class="p2">${bar("a")}${bar("b")}</div>
  <div class="btns"><button type="button" class="btn main" data-read="${b.id}">${prog(b,X.me())?"接着看":"打开看"}</button><button type="button" class="btn" data-edit="${b.id}">改信息</button><button type="button" class="btn" data-dl="${b.id}">下载</button>${rm}</div>
  <div class="msg" role="status"></div>`)}
function editSheet(b){const d=D(b),cur=COLS.includes(d.color)?d.color:COLS[b.id%COLS.length];
 openSheet(`${top0("改信息")}<label class="fld">书名<input id="eT" maxlength="100" value="${E(b.title)}"></label>
  <div class="row2"><label class="fld">作者<input id="eW" maxlength="40" value="${E(d.writer||"")}"></label><label class="fld">CP<input id="eC" maxlength="40" value="${E(d.cp||"")}"></label></div>
  ${tagFld(tagsOf(b).join(" "))}
  <div class="fld">归到</div><div class="chips" id="eL">${[["card",d.fmt==="cbz"?"图文":"短篇"],["book","长篇"]].map(([k,n])=>`<button type="button" data-look="${k}" aria-pressed="${(k==="card")===isCard(b)}">${n}</button>`).join("")}</div>
  <div class="fld">书脊颜色</div><div class="sw">${COLS.map((c,i)=>`<button type="button" data-ec="${c}" class="${c===cur?"on":""}" style="background:${c}" aria-label="颜色 ${i+1}"></button>`).join("")}</div>
  <div class="btns"><button type="button" class="btn main" data-esave="${b.id}">改好了</button></div><div class="msg" role="status"></div>`)}

/* ---------- 放书 ---------- */
const extOf=n=>(/\.([a-z0-9]+)$/i.exec(n)||[])[1]?.toLowerCase()||"";
function guess(name){let t=name.replace(/\.[a-z0-9]+$/i,"").replace(/[_]+/g," ").trim(),w="";
 const m=/^(.*?)《(.+?)》(.*)$/.exec(t);
 if(m){t=m[2];const r=(m[3]||m[1]).replace(/^[\s\-—－by作者：:]+/i,"").replace(/[\s\-—－]+$/,"").trim();if(r&&r.length<=20)w=r}
 else{const n=/^(.+?)\s*(?:\s[-—－]\s|——|\s*作者[：:]|\s+by\s*[：:]?)\s*(.{1,20})$/i.exec(t);if(n){t=n[1].trim();w=n[2].trim()}}
 return {t:t.slice(0,100)||"没名字",w}}
async function pick(files){
 if(ok!==true||busy)return;
 const l=[],isP=f=>/^image\/(jpeg|png|webp|gif)$/.test(f.type),ps=[...files].filter(isP);
 if(ps.length){try{const f=await packPics(ps);l.push({f,fmt:"cbz",n:ps.length,bad:f.size>MAX?`${mb(f.size)}，超过 50MB 放不进去`:"",t:"",w:""})}catch(e){l.push({f:{name:"这组图"},fmt:"cbz",bad:"没打包成，再选一次",t:"",w:""})}}
 for(const f of files){if(isP(f))continue;let fmt=extOf(f.name),bad="";
  const h=new Uint8Array(await f.slice(0,5).arrayBuffer()),s=String.fromCharCode(...h);
  if(s.startsWith("%PDF"))fmt="pdf";else if(fmt==="epub"&&!s.startsWith("PK"))bad="这个 epub 坏了，打不开";
  if(!["txt","epub","pdf"].includes(fmt))bad="只收 txt、epub、pdf 和图片";
  else if(!f.size)bad="这个文件是空的";else if(f.size>MAX)bad=`${mb(f.size)}，超过 50MB 放不进去`;
  const g=guess(f.name);
  if(fmt==="epub"&&!bad)try{const z=await openEpub(await f.arrayBuffer(),true);if(z.title)g.t=z.title.slice(0,100);if(z.creator)g.w=z.creator.slice(0,40)}catch(e){}
  l.push({f,fmt,bad,t:g.t,w:g.w})}
 if(!l.length)return;adding=l;addSheet()}
async function packPics(ps){if(!window.fflate)await loadJs(V+"fflate.js");const o={};
 for(let i=0;i<ps.length;i++)o[String(i+1).padStart(3,"0")+"."+ps[i].type.split("/")[1].replace("jpeg","jpg")]=new Uint8Array(await ps[i].arrayBuffer());
 return new File([window.fflate.zipSync(o,{level:0})],`${ps.length} 张图`,{type:"application/zip"})}
function addSheet(){const good=adding.filter(a=>!a.bad&&!a.done).length;
 openSheet(`${top0("放到书架上")}
  ${adding.map((a,i)=>`<div class="up"><div class="upt"><small class="${a.bad?"bad":""}">${E(a.f.name)}　${a.bad?E(a.bad):mb(a.f.size)}</small><button type="button" data-arm="${i}" aria-label="不放这本">✕</button></div>${a.bad?"":`<div class="row2"><input data-at="${i}" maxlength="100" value="${E(a.t)}" placeholder="书名" aria-label="书名"><input data-aw="${i}" maxlength="40" value="${E(a.w)}" placeholder="作者" aria-label="作者" style="flex:.6"></div>`}</div>`).join("")}
  <div class="row2"><label class="fld">CP，可以空着<input id="aC" maxlength="40" value="${E(adding.cp||"")}"></label></div>${tagFld(adding.tg)}
  <div class="btns"><button type="button" class="btn main" data-aup${good?"":" disabled"}>放上去${good>1?` ${good} 本`:""}</button></div><div class="msg" role="status"></div>`)}
const FU=p=>`${X.U}/storage/v1/object/${p}`;
const FH=()=>({apikey:X.K,"x-room":X.room()||""});
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,"0")).join("");
const MIME={jpg:"image/jpeg",cbz:"application/zip",txt:"text/plain",epub:"application/epub+zip",pdf:"application/pdf"};
function put(name,f,fmt,cb){return new Promise((yes,no)=>{const r=new XMLHttpRequest();r.open("POST",FU("books/"+name));
 Object.entries({...FH(),"Content-Type":MIME[fmt]}).forEach(([k,v])=>r.setRequestHeader(k,v));
 r.upload.onprogress=e=>{if(e.lengthComputable)cb(Math.round(e.loaded/e.total*100))};
 r.onload=()=>r.status<300?yes():no(new Error("upload "+r.status+" "+r.responseText.slice(0,80)));r.onerror=()=>no(new Error("net"));r.send(f)})}
const dropFile=p=>fetch(FU("books/"+p),{method:"DELETE",headers:FH()}).catch(()=>{});
async function uploadAll(){
 const cp=$("#aC").value.trim();adding.cp=cp;const tg=adding.tg=$("#eG").value,tags=cutTags(tg);
 const l=adding.filter(a=>!a.bad&&!a.done);if(!l.length)return;busy=true;sheet.querySelectorAll("button,input").forEach(x=>x.disabled=true);
 let fail="";
 for(let i=0;i<l.length;i++){const a=l[i],nm=rnd()+"."+a.fmt;
  const say=p=>smsg(`${l.length>1?`${i+1}/${l.length} `:""}《${a.t}》${p}%`);
  try{say(0);await put(nm,a.f,a.fmt,say);
   try{const out=await X.rest("books",{method:"POST",headers:JH,body:JSON.stringify({author:X.me(),title:(a.t.trim()||"没名字").slice(0,100),file_path:nm,data:{writer:a.w.trim(),cp,tags,fmt:a.fmt,size:a.f.size,...(a.n?{n:a.n}:{})}})});
    if(!Array.isArray(out)||!out[0])throw new Error("not saved");books=books.concat(out[0]);sig="";a.done=true}
   catch(e){dropFile(nm);throw e}}
  catch(e){fail=e.message;break}}
 busy=false;draw();
 if(!fail){closeSheet();return}
 adding=Object.assign(adding.filter(a=>!a.done),{cp,tg});addSheet();smsg(/413/.test(fail)?"文件太大，放不进去":"没放上去，网不好的话再点一次")}

/* ---------- 取书（看过的存在这台设备上，不重复下载） ---------- */
const CK=p=>location.origin+location.pathname.replace(/[^/]*$/,"")+"__book/"+p;
async function getFile(b,cb){
 let c=null;try{c=await caches.open("mao-books");const h=await c.match(CK(b.file_path));if(h)return await h.arrayBuffer()}catch(e){}
 const r=await fetch(FU("authenticated/books/"+b.file_path),{headers:FH()});if(!r.ok)throw new Error("get "+r.status);
 const total=+D(b).size||0;let buf;
 if(r.body&&r.body.getReader){const rd=r.body.getReader(),ch=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;if(total&&cb)cb(Math.min(99,Math.round(n/total*100)))}
  const u=new Uint8Array(n);let o=0;ch.forEach(x=>{u.set(x,o);o+=x.length});buf=u.buffer}
 else buf=await r.arrayBuffer();
 try{if(c)await c.put(CK(b.file_path),new Response(buf.slice(0)))}catch(e){}
 return buf}

/* ---------- txt ---------- */
function decode(buf,enc){const u=new Uint8Array(buf);
 if(enc&&enc!=="auto")return new TextDecoder(enc).decode(u);
 if(u[0]===0xFF&&u[1]===0xFE)return new TextDecoder("utf-16le").decode(u);
 if(u[0]===0xFE&&u[1]===0xFF)return new TextDecoder("utf-16be").decode(u);
 const s=new TextDecoder("utf-8").decode(u);const bad=(s.match(/\uFFFD/g)||[]).length;
 return bad<=Math.max(2,s.length*.0005)?s:new TextDecoder("gb18030").decode(u)}
const CH=/^(?:第\s*[0-9０-９零〇一二两三四五六七八九十百千万]{1,9}\s*[章节回卷部篇幕话][^。！？]{0,36}|(?:番外|楔子|序章|序言|序|前言|引子|尾声|后记|终章|完结)(?:[\s:：·—\-0-9零一二三四五六七八九十（(].{0,24})?|chapter\s*\d+.{0,40}|[（(【]?\d{1,3}[)）】]?\s*[.、．]?)$/i;
function parseTxt(s){const ls=s.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").split("\n").map(x=>x.replace(/^[\s\u3000]+|[\s\u3000]+$/g,""));
 let out=[],cur={t:"",ps:[],n:0};const push=()=>{if(cur.ps.length||cur.t)out.push(cur)};
 for(const l of ls){if(!l)continue;if(l.length<48&&CH.test(l)){push();cur={t:l,ps:[],n:l.length}}else{cur.ps.push(l);cur.n+=l.length}}push();
 if(out.length&&!out[0].t)out[0].t=out.length>1?"开头":"";
 const fin=[];for(const c of out){if(c.n<=24000){fin.push(c);continue}
  let part={t:c.t,ps:[],n:0},k=1;for(const p of c.ps){if(part.n>=8000){fin.push(part);k++;part={t:(c.t?c.t+" ":"")+`（${k}）`,ps:[],n:0}}part.ps.push(p);part.n+=p.length}fin.push(part)}
 return fin.map((c,i)=>({title:c.t||`第 ${i+1} 段`,size:Math.max(1,c.n),build:box=>{if(c.t){const h=document.createElement("h2");h.textContent=c.t;box.appendChild(h)}
  const f=document.createDocumentFragment();c.ps.forEach(p=>{const e=document.createElement("p");e.textContent=p;f.appendChild(e)});box.appendChild(f)}}))}

/* ---------- epub：自己拆，只留文字和图，脚本样式一概不要 ---------- */
const loadJs=src=>new Promise((y,n)=>{const s=document.createElement("script");s.src=src;s.onload=y;s.onerror=()=>n(new Error("js"));document.head.appendChild(s)});
const norm=p=>{const o=[];p.split("/").forEach(x=>{if(x==="..")o.pop();else if(x&&x!==".")o.push(x)});return o.join("/")};
const dec=p=>{try{return decodeURIComponent(p)}catch(e){return p}};
const T8=u=>new TextDecoder().decode(u);
const byTag=(d,n)=>[...d.getElementsByTagNameNS("*",n)];
async function openEpub(buf,metaOnly){
 if(!window.fflate)await loadJs(V+"fflate.js");
 const u=new Uint8Array(buf);let sum=0;
 const z=window.fflate.unzipSync(u,{filter:f=>{if(metaOnly&&!/\.(opf|xml)$/i.test(f.name))return false;sum+=f.originalSize;if(sum>4e8)throw new Error("too big");return true}});
 const low={};Object.keys(z).forEach(k=>low[k.toLowerCase()]=k);const get=p=>z[p]||z[low[p.toLowerCase()]];
 const xml=t=>new DOMParser().parseFromString(t,"application/xml");
 const c=get("META-INF/container.xml");if(!c)throw new Error("epub");
 const opfP=dec(byTag(xml(T8(c)),"rootfile")[0].getAttribute("full-path")),opf=xml(T8(get(opfP))),dir=opfP.includes("/")?opfP.replace(/[^/]*$/,""):"";
 const res=(base,h)=>norm(base+dec(h.split("#")[0]));
 const title=(byTag(opf,"title")[0]||{}).textContent?.trim()||"",creator=(byTag(opf,"creator")[0]||{}).textContent?.trim()||"";
 if(metaOnly)return {title,creator};
 const man={};let nav=null,ncx=null;byTag(opf,"item").forEach(i=>{const h=i.getAttribute("href");if(!h)return;const o={p:res(dir,h),m:i.getAttribute("media-type")||""};man[i.getAttribute("id")]=o;if(/\bnav\b/.test(i.getAttribute("properties")||""))nav=o.p;if(/ncx/.test(o.m))ncx=o.p});
 const names={};const nm=(p,t)=>{t=(t||"").replace(/\s+/g," ").trim();if(t&&!names[p])names[p]=t.slice(0,60)};
 try{if(nav&&get(nav)){const d=page(T8(get(nav))),b=nav.replace(/[^/]*$/,"");byTag(d,"a").forEach(a=>{const h=a.getAttribute("href");if(h)nm(res(b,h),a.textContent)})}
  if(ncx&&get(ncx)){const d=xml(T8(get(ncx))),b=ncx.replace(/[^/]*$/,"");byTag(d,"navPoint").forEach(n=>{const s=byTag(n,"content")[0],t=byTag(n,"text")[0];if(s&&t)nm(res(b,s.getAttribute("src")||""),t.textContent)})}}catch(e){}
 const enc=get("META-INF/encryption.xml");if(enc&&/\.x?html?["']/i.test(T8(enc)))throw new Error("drm");
 const urls={};const img=p=>{if(urls[p])return urls[p];const f=get(p);if(!f)return "";const x=extOf(p),m={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp",svg:"image/svg+xml",avif:"image/avif"}[x];return m?urls[p]=URL.createObjectURL(new Blob([f],{type:m})):""};
 const spine=byTag(opf,"itemref").map(r=>man[r.getAttribute("idref")]).filter(o=>o&&get(o.p));
 if(!spine.length)throw new Error("epub");
 const chs=spine.map((o,i)=>({path:o.p,title:names[o.p]||"",size:Math.max(1,get(o.p).length),build:box=>{const d=page(T8(get(o.p)));clean(d.getElementsByTagNameNS("*","body")[0]||d.documentElement,box,o.p,res,img)}}));
 chs.forEach((c,i)=>{if(!c.title){const h=/<h[1-3][^>]*>([\s\S]{1,300}?)<\/h[1-3]>/i.exec(T8(get(c.path)).slice(0,20000));c.title=h?h[1].replace(/<[^>]+>/g,"").replace(/&[a-z#0-9]+;/gi," ").trim().slice(0,60):"";if(!c.title)c.title=i===0?"封面":`第 ${i+1} 节`}});
 return {title,creator,chs,free:()=>Object.values(urls).forEach(x=>URL.revokeObjectURL(x))}}
function page(t){const d=new DOMParser().parseFromString(t,"application/xhtml+xml");if(!d.getElementsByTagName("parsererror").length)return d;
 return new DOMParser().parseFromString(t.replace(/<\?xml[^>]*\?>/,"").replace(/<(?!(?:br|hr|img|meta|link|input|col|image)\b)([a-z][\w:-]*)([^<>]*?)\/>/gi,"<$1$2></$1>"),"text/html")}
const KEEP=new Set("p div h1 h2 h3 h4 h5 h6 br hr em strong i b u s del sub sup blockquote ul ol li table thead tbody tr td th ruby rt rp pre code figure figcaption small span".split(" "));
const DROP=new Set("script style head title link meta iframe object embed form input button textarea select audio video template noscript".split(" "));
function clean(src,out,base,res,img){
 const bdir=base.replace(/[^/]*$/,"");
 (function go(n,to){for(const c of n.childNodes){
  if(c.nodeType===3||c.nodeType===4){to.appendChild(document.createTextNode(c.nodeValue));continue}
  if(c.nodeType!==1)continue;const t=c.localName.toLowerCase();if(DROP.has(t))continue;
  if(t==="img"||t==="image"){const h=c.getAttribute("src")||c.getAttribute("href")||c.getAttribute("xlink:href")||c.getAttributeNS("http://www.w3.org/1999/xlink","href");
   const u=h&&!/^(https?:|data:)/i.test(h)?img(res(bdir,h)):"";if(u){const e=document.createElement("img");e.src=u;e.alt=c.getAttribute("alt")||"";to.appendChild(e)}continue}
  let e=to;const h=t==="a"?c.getAttribute("href"):null;
  if(h&&!/^[a-z][a-z0-9+.-]*:/i.test(h)){e=document.createElement("span");e.dataset.go=h.startsWith("#")?base+h:res(bdir,h)+(h.includes("#")?"#"+h.split("#")[1]:"")}
  else if(KEEP.has(t))e=document.createElement(t);
  const id=c.getAttribute("id");if(id){if(e===to)e=document.createElement("span");e.dataset.id=id}
  if(e!==to){if(/center/i.test((c.getAttribute("style")||"").match(/text-align:\s*(\w+)/)?.[1]||c.getAttribute("align")||"")||/(^|[\s_-])cent(er|re)/i.test(c.getAttribute("class")||""))e.classList.add("ctr");to.appendChild(e)}
  go(c,e)}})(src,out)}

/* ---------- 图文：一屏一张，左右翻 ---------- */
async function openPics(buf){const me0=R;if(!window.fflate)await loadJs(V+"fflate.js");if(R!==me0)return;
 const z=window.fflate.unzipSync(new Uint8Array(buf)),M={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif"};
 const ks=Object.keys(z).filter(k=>M[extOf(k)]&&!/^__MACOSX/.test(k)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));if(!ks.length)throw new Error("empty");
 const tk=Object.keys(z).find(k=>/\.txt$/i.test(k));R.text=tk?T8(z[tk]).trim():"";
 R.pics=ks.map(k=>URL.createObjectURL(new Blob([z[k]],{type:M[extOf(k)]})));const us=R.pics;R.free=()=>us.forEach(u=>URL.revokeObjectURL(u));
 const t=document.createElement("div");t.className="ths";t.innerHTML=us.map((u,i)=>`<button type="button" data-th="${i}" aria-label="第 ${i+1} 张"><img src="${u}" alt="" loading="lazy"></button>`).join("");
 R.ths=t;if(us.length>1)R.w.querySelector(".rf").before(t);R.body.classList.add("pics");
 let s=null;R.body.addEventListener("touchstart",e=>{s=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{passive:true});
 R.body.addEventListener("touchmove",e=>{if(e.touches.length>1)s=null},{passive:true});
 R.body.addEventListener("touchend",e=>{if(!s||R!==me0)return;const c=e.changedTouches[0],x=c.clientX-s[0],y=c.clientY-s[1];s=null;if(R.zoom>1||pinched())return;if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.5)jump(R.ch+(x<0?1:-1))},{passive:true});
 const p=bestProg(R.b);showPic(p?Math.min(us.length-1,+p.ch||0):0)}
const pinched=()=>!!window.visualViewport&&visualViewport.scale>1.05;
function showPic(i){if(!R||!R.pics[i])return;R.ch=i;const d=document.createElement("div");d.className="pic"+(R.zoom>1?" big":"");d.style.setProperty("--z",R.zoom);
 if(i===0&&R.text){const p=document.createElement("p");p.textContent=R.text;d.appendChild(p)}
 const m=document.createElement("img");m.src=R.pics[i];m.alt=`第 ${i+1} 张`;m.draggable=false;d.appendChild(m);R.body.replaceChildren(d);R.body.scrollTop=0;R.body.scrollLeft=0;
 R.ths.querySelectorAll("button").forEach((b,k)=>b.classList.toggle("on",k===i));const o=R.ths.children[i];if(o)R.ths.scrollLeft=o.offsetLeft-R.ths.offsetLeft-R.ths.clientWidth/2+22;
 foot();track()}

/* ---------- 翻书 ---------- */
let R=null;
const cfg=()=>{try{return {fs:18,bg:"cream",...JSON.parse(X.store("mao_rd")||"{}")}}catch(e){return {fs:18,bg:"cream"}}};
const saveCfg=o=>X.store("mao_rd",JSON.stringify({...cfg(),...o}));
const locKey=b=>`mao_bp_${X.me()}_${b.id}`;
function bestProg(b){let l=null;try{l=JSON.parse(X.store(locKey(b))||"null")}catch(e){}const s=prog(b,X.me());return l&&(!s||(+l.at||0)>(+s.at||0))?l:s}
let alY=0;
async function read(b,keep){
 closeSheet();if(R)return;const c=cfg(),me=X.me();
 const w=document.createElement("div");w.id="rd";w.dataset.bg=c.bg;w.style.setProperty("--fs",c.fs+"px");w.setAttribute("role","dialog");w.setAttribute("aria-label",b.title);
 w.innerHTML=`<div class="rh"><button type="button" data-r="x">‹ ${alb!==null?"相册":"书架"}</button><b>${E(b.title)}</b><button type="button" data-r="set" aria-label="字号和底色">Aa</button></div><div class="rset" hidden></div><div class="rbd" tabindex="-1"><div class="rw"><p>拿书中…</p></div></div><div class="rf"><button type="button" data-r="prev" disabled>上一章</button><button type="button" data-r="toc" hidden>目录</button><span></span><button type="button" data-r="next" disabled>下一章</button></div><div class="toc" hidden></div>`;
 document.body.appendChild(w);document.body.style.overflow="hidden";
 const me0=R={b,me,w,body:w.querySelector(".rbd"),fmt:D(b).fmt,list:alb!==null?alList(alb).map(x=>x.id):null,ch:0,chs:null,free:null,dirty:false,last:0,zoom:1};
 w.addEventListener("click",rdClick);["wheel","touchmove"].forEach(n=>R.body.addEventListener(n,()=>{if(R===me0)me0.moved=true},{passive:true}));R.body.addEventListener("scroll",()=>{if(R===me0)track()},{passive:true});
 if(!keep)history.pushState({mao:"rd"},"");
 const say=t=>{const p=w.querySelector(".rw p");if(p)p.textContent=t};
 try{const buf=await getFile(b,p=>say(`拿书中 ${p}%`));if(R!==me0)return;say("翻开…");
  if(R.fmt==="pdf")await openPdf(buf);else if(R.fmt==="cbz")await openPics(buf);
  else{if(R.fmt==="epub"){const e=await openEpub(buf);R.chs=e.chs;R.free=e.free}else{R.buf=buf;R.chs=parseTxt(decode(buf))}
   if(!R.chs.length)throw new Error("empty");if(R!==me0)return;
   const p=bestProg(b);show(p?Math.min(R.chs.length-1,+p.ch||0):0,p?+p.r||0:0)}
  if(R===me0){setHtml();if(!prog(b,me)){R.dirty=true;flush()}}
 }catch(e){if(R!==me0)return;console.warn(e);
  say(e.message==="drm"?"这本 epub 上了锁，打不开":e.message==="pw"?"这本 PDF 有密码，打不开":/^get|fetch|network|load failed/i.test(e.message)?"书没拿到，网好一点再来":"这本打不开，文件可能坏了。可以回去点「下载」用别的软件看")}
}
function show(i,r){const c=R.chs[i];if(!c)return;R.ch=i;R.body.innerHTML="";const t=document.createElement("div");t.className="rt";c.build(t);
 if(i<R.chs.length-1){const n=document.createElement("button");n.type="button";n.className="rn";n.dataset.r="next";n.textContent="下一章";t.appendChild(n)}
 R.body.appendChild(t);const go=()=>{R.body.scrollTop=typeof r==="number"&&r>0?r*(R.body.scrollHeight-R.body.clientHeight):0};go();
 const mine=R;if(r>0)t.querySelectorAll("img").forEach(m=>m.addEventListener("load",()=>{if(R===mine&&R.ch===i&&!R.moved)go()},{once:true}));R.moved=false;
 foot();track(true)}
function foot(){const n=R.pdf?R.pdf.numPages:(R.pics||R.chs).length,f=k=>R.w.querySelector(`.rf [data-r=${k}]`);
 f("prev").disabled=R.ch<=0;f("next").disabled=R.ch>=n-1;f("toc").hidden=!!R.pdf||!!R.pics||n<2;
 if(R.pics){f("prev").textContent="上一张";f("next").textContent="下一张";if(R.ch>=n-1&&nextB()){f("next").textContent="下一篇";f("next").disabled=false}}
 if(R.pdf){f("prev").textContent="上一页";f("next").textContent="下一页"}}
function track(quiet){if(!R)return;const b=R.body,m=b.scrollHeight-b.clientHeight,r=m>0?Math.min(1,b.scrollTop/m):1;let p;
 if(R.pdf){let i=0;const y=b.scrollTop+b.clientHeight*.4;while(i<R.pages.length-1&&R.pages[i+1].el.offsetTop<=y)i++;R.ch=i;R.pos={ch:i,r:0,p:m>0&&b.scrollTop>=m-4?100:(i+1)/R.pages.length*100};foot();p=`${i+1} / ${R.pages.length}`}
 else if(R.pics){R.pos={ch:R.ch,r:0,p:(R.ch+1)/R.pics.length*100};p=`${R.ch+1} / ${R.pics.length}`}
 else if(R.chs){const tot=R.chs.reduce((s,c)=>s+c.size,0),bef=R.chs.slice(0,R.ch).reduce((s,c)=>s+c.size,0);R.pos={ch:R.ch,r:+r.toFixed(4),p:Math.min(100,(bef+R.chs[R.ch].size*(m>0?r:1))/tot*100)};p=Math.round(R.pos.p)+"%"}
 else return;
 R.pos.p=+R.pos.p.toFixed(1);R.pos.at=Date.now();R.w.querySelector(".rf span").textContent=p;
 R.dirty=true;X.store(locKey(R.b),JSON.stringify(R.pos));
 clearTimeout(R.t);R.t=setTimeout(flush,4000)}
function flush(){if(!R||!R.dirty||!R.pos)return;R.dirty=false;clearTimeout(R.t);const b=R.b,k="prog_"+R.me,pos=R.pos;b[k]=pos;const i=books.findIndex(x=>x.id===b.id);if(i>=0)books[i]={...books[i],[k]:pos};
 X.rest(`books?id=eq.${b.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({[k]:pos}),keepalive:true}).catch(()=>{})}
function closeRd(fromPop){if(!R)return;flush();clearTimeout(R.t);if(R.io)R.io.disconnect();if(R.pdf)try{R.task.destroy()}catch(e){}if(R.free)R.free();R.w.remove();R=null;document.body.style.overflow="";if(on)draw();if(!fromPop&&history.state&&history.state.mao==="rd")history.back()}
window.addEventListener("popstate",e=>{if(R)closeRd(true);else if(alb!==null&&!(e.state&&e.state.mao==="al")){alb=null;if(on){draw();scrollTo(0,alY)}}});
const nextB=()=>{if(!R||!R.list)return null;const i=R.list.indexOf(R.b.id);return i<0?null:books.find(b=>b.id===R.list[i+1])||null};
document.addEventListener("visibilitychange",()=>{if(document.hidden)flush()});
window.addEventListener("pagehide",flush);
function setHtml(){const c=cfg(),s=R.w.querySelector(".rset");
 s.innerHTML=(R.pdf||R.pics?`<div>大小 <button type="button" data-z="-1" aria-label="缩小">－</button><button type="button" data-z="1" aria-label="放大">＋</button></div>`:`<div>字号 <button type="button" data-fs="-1" aria-label="字小一点">－</button><button type="button" data-fs="1" aria-label="字大一点">＋</button></div>`)
 +`<div>底色 ${[["cream","#fffaf6","米白"],["pink","#fff0f4","粉"],["green","#e6f0e2","豆绿"],["night","#1d181b","夜里"]].map(([k,v,n])=>`<button type="button" class="bg${c.bg===k?" on":""}" data-bg="${k}" style="background:${v}" aria-label="${n}"></button>`).join("")}</div>`
 +(R.fmt==="txt"?`<div>乱码的话 ${[["auto","自动"],["gb18030","简体"],["big5","繁体"]].map(([k,n])=>`<button type="button" data-enc="${k}" class="${(R.enc||"auto")===k?"on":""}">${n}</button>`).join("")}</div>`:"")}
function jump(i){if(!R)return;if(R.pics){if(i>=R.pics.length){const n=nextB();if(n){closeRd(true);read(n,true)}return}showPic(i);return}if(R.pdf){const p=R.pages[i];if(p)R.body.scrollTop=p.el.offsetTop-4}else show(i,0)}
function rdClick(e){const t=e.target,a=t.closest("[data-r]");
 if(a){const k=a.dataset.r;if(k==="x")closeRd();else if(k==="set"){const s=R.w.querySelector(".rset");if(s.innerHTML)s.hidden=!s.hidden}
  else if(k==="prev")jump(R.ch-1);else if(k==="next")jump(R.ch+1);
  else if(k==="toc"){const o=R.w.querySelector(".toc");o.innerHTML=`<button type="button" class="tx0" data-ti="x">关上 ✕</button>`+R.chs.map((c,i)=>`<button type="button" data-ti="${i}" class="${i===R.ch?"on":""}">${E(c.title)}</button>`).join("");o.hidden=false;const c=o.querySelector(".on");if(c)c.scrollIntoView({block:"center"})}
  return}
 const th=t.closest("[data-th]");if(th){showPic(+th.dataset.th);return}
 if(R.pics&&R.body.contains(t)){if(!pinched()&&R.zoom===1&&!String(getSelection()))jump(R.ch+(e.clientX<innerWidth/2?-1:1));return}
 const ti=t.closest("[data-ti]");if(ti){R.w.querySelector(".toc").hidden=true;if(ti.dataset.ti!=="x")show(+ti.dataset.ti,0);return}
 const g=t.closest("[data-go]");if(g){const [p,id]=g.dataset.go.split("#"),i=R.chs.findIndex(c=>c.path===p);if(i<0)return;if(i!==R.ch)show(i,0);if(id){const x=[...R.body.querySelectorAll("[data-id]")].find(n=>n.dataset.id===dec(id));if(x)x.scrollIntoView({block:"start"})}return}
 const fs=t.closest("[data-fs]");if(fs){const n=Math.max(14,Math.min(30,cfg().fs+2*+fs.dataset.fs)),r=R.pos?R.pos.r:0;saveCfg({fs:n});R.w.style.setProperty("--fs",n+"px");R.body.scrollTop=r*(R.body.scrollHeight-R.body.clientHeight);return}
 const bg=t.closest("[data-bg]");if(bg&&bg!==R.w){saveCfg({bg:bg.dataset.bg});R.w.dataset.bg=bg.dataset.bg;setHtml();return}
 const en=t.closest("[data-enc]");if(en){R.enc=en.dataset.enc;R.chs=parseTxt(decode(R.buf,R.enc));setHtml();show(0,0);return}
 const z=t.closest("[data-z]");if(z&&R.pics){const y=R.body.scrollTop/R.zoom;R.zoom=Math.max(1,Math.min(4,R.zoom*(+z.dataset.z>0?1.25:.8)));if(R.zoom<1.01)R.zoom=1;showPic(R.ch);R.body.scrollTop=y*R.zoom;return}
 if(z)zoomPdf(R.zoom*(+z.dataset.z>0?1.25:.8))}

/* ---------- pdf ---------- */
async function openPdf(buf){const me0=R,base=new URL(V+"pdfjs/",location.href).href;
 const L=await import(base+"pdf.min.mjs");L.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.mjs";
 const task=L.getDocument({data:new Uint8Array(buf),cMapUrl:base+"cmaps/",cMapPacked:true,standardFontDataUrl:base+"standard_fonts/",wasmUrl:base+"wasm/"});
 let pw=false;task.onPassword=()=>{pw=true;task.destroy()};
 let pdf;try{pdf=await task.promise}catch(e){throw new Error(pw?"pw":"pdf "+e.message)}
 if(R!==me0){task.destroy();return}
 const v=(await pdf.getPage(1)).getViewport({scale:1});if(R!==me0)return;
 R.task=task;R.pdf=pdf;R.body.innerHTML="";R.pages=[];
 R.io=new IntersectionObserver(es=>es.forEach(x=>{const p=me0.pages[+x.target.dataset.i];p.vis=x.isIntersecting;if(p.vis)paint(me0,p);else{if(p.job){p.job.cancel();p.job=null}p.el.replaceChildren();p.w=0}}),{root:R.body,rootMargin:"900px 0px"});
 const f=document.createDocumentFragment();for(let i=0;i<pdf.numPages;i++){const e=document.createElement("div");e.className="pg";e.dataset.i=i;R.pages.push({i,el:e,ar:v.height/v.width,w:0});f.appendChild(e)}
 R.body.appendChild(f);layout();R.pages.forEach(p=>R.io.observe(p.el));
 const p=bestProg(R.b);if(p&&p.ch)jump(Math.min(pdf.numPages-1,+p.ch));foot();track()}
const pgW=r=>Math.round(Math.min(900,r.body.clientWidth)*r.zoom);
function layout(){const w=pgW(R);R.pages.forEach(p=>{p.el.style.width=w+"px";p.el.style.height=Math.round(w*p.ar)+"px"})}
function zoomPdf(z){z=Math.max(1,Math.min(4,z));if(z===R.zoom)return;const i=R.ch,off=(R.body.scrollTop-R.pages[i].el.offsetTop)/R.zoom,x=(R.body.scrollLeft+R.body.clientWidth/2)/R.zoom;R.zoom=z;layout();R.body.scrollTop=R.pages[i].el.offsetTop+off*z;R.body.scrollLeft=x*z-R.body.clientWidth/2;const r=R;R.pages.forEach(p=>{if(p.vis)paint(r,p)})}
async function paint(r,p){const w=pgW(r);if(p.w===w)return;p.w=w;if(p.job){p.job.cancel();p.job=null}
 try{const pg=await r.pdf.getPage(p.i+1);if(R!==r||!p.vis||p.w!==w)return;const v1=pg.getViewport({scale:1}),ar=v1.height/v1.width;
  if(Math.abs(ar-p.ar)>.002){const before=p.el.offsetTop<r.body.scrollTop,h0=p.el.offsetHeight;p.ar=ar;p.el.style.height=Math.round(w*ar)+"px";if(before)r.body.scrollTop+=p.el.offsetHeight-h0}
  let s=w/v1.width*Math.min(2.5,window.devicePixelRatio||1);const lim=9e6,area=v1.width*v1.height*s*s;if(area>lim)s*=Math.sqrt(lim/area);
  const v=pg.getViewport({scale:s}),c=document.createElement("canvas");c.width=Math.floor(v.width);c.height=Math.floor(v.height);
  p.job=pg.render({canvas:c,canvasContext:c.getContext("2d"),viewport:v});await p.job.promise;p.job=null;if(p.w===w&&p.vis)p.el.replaceChildren(c)}
 catch(e){if(e&&e.name!=="RenderingCancelledException"){p.w=0;console.warn(e)}}}
window.addEventListener("resize",()=>{if(R&&R.pdf){const i=R.ch;layout();jump(i);const r=R;R.pages.forEach(p=>{if(p.vis)paint(r,p)})}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(R)closeRd();else closeSheet();return}if(!R||e.target.matches("input"))return;if(e.key==="ArrowLeft"&&R.ch>0)jump(R.ch-1);if(e.key==="ArrowRight")jump(R.ch+1)});

/* ---------- 点来点去 ---------- */
async function sheetClick(e){const t=e.target,by=n=>{const x=t.closest(`[data-${n}]`);return x?[x,books.find(b=>b.id===+x.dataset[n])]:null};
 if(t===sheet||t.closest("[data-sx]")){closeSheet();return}if(busy)return;let m;
 const tg=t.closest("[data-tg]");if(tg){const i=$("#eG"),l=cutTags(i.value),v=tg.dataset.tg;i.value=(l.includes(v)?l.filter(x=>x!==v):[...l,v]).join(" ");return}
 const lo=t.closest("[data-look]");if(lo){sheet.querySelectorAll("[data-look]").forEach(x=>x.setAttribute("aria-pressed",x===lo));return}
 const ec=t.closest("[data-ec]");if(ec){sheet.querySelectorAll("[data-ec]").forEach(x=>x.classList.toggle("on",x===ec));return}
 const ar=t.closest("[data-arm]");if(ar){adding.cp=$("#aC").value;adding.tg=$("#eG").value;const o=adding;adding=Object.assign(o.filter((_,i)=>i!==+ar.dataset.arm),{cp:o.cp,tg:o.tg});if(adding.length)addSheet();else closeSheet();return}
 const lsv=t.closest("[data-lsave]");if(lsv){saveLink(lsv.dataset.lsave);return}
 const wq=t.closest("[data-wq]");if(wq){$("#w"+wq.dataset.wq).value=wq.dataset.v;return}
 if((m=by("wed"))&&m[1]){(siteW(m[1])?siteSheet:linkSheet)(m[1]);return}
 const ss=t.closest("[data-ssave]");if(ss){saveSite(ss.dataset.ssave);return}
 if(t.closest("[data-aup]")){uploadAll();return}
 if((m=by("read"))&&m[1]){read(m[1]);return}
 if((m=by("edit"))&&m[1]){editSheet(m[1]);return}
 if((m=by("esave"))&&m[1]){const b=m[1],title=$("#eT").value.trim();if(!title){smsg("书名不能空着");return}
  const c=sheet.querySelector("[data-ec].on"),data={...D(b),writer:$("#eW").value.trim(),cp:$("#eC").value.trim(),tags:cutTags($("#eG").value),color:c?c.dataset.ec:D(b).color},lkb=sheet.querySelector("[data-look][aria-pressed=true]");if(lkb&&(lkb.dataset.look==="card")!==isCard(b))data.look=lkb.dataset.look;
  busy=true;smsg("改着…");try{const o=await X.rest(`books?id=eq.${b.id}`,{method:"PATCH",headers:JH,body:JSON.stringify({title,data})});if(!o||!o[0])throw 0;books=books.map(x=>x.id===b.id?o[0]:x);sig="";busy=false;closeSheet();draw()}catch(err){busy=false;smsg("没改成，等一下再试")}return}
 if((m=by("dl"))&&m[1]){const b=m[1];busy=true;smsg("拿书中…");try{const buf=await getFile(b,p=>smsg(`拿书中 ${p}%`)),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([buf],{type:MIME[D(b).fmt]||"application/octet-stream"}));a.download=b.title.replace(/[\\/:*?"<>|]/g," ").trim()+"."+(D(b).fmt||"txt");a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);smsg("好了，在下载里")}catch(err){smsg("没拿到，网好一点再来")}busy=false;return}
 if((m=by("rm"))&&m[1]){const [x,b]=m;if(!x.classList.contains("arm")){x.classList.add("arm");x.textContent="两个人都会看不到，再点一下";setTimeout(()=>{if(x.isConnected){x.classList.remove("arm");x.textContent="拿下来"}},3500);return}
  busy=true;smsg("拿下来…");try{await X.rest(`books?id=eq.${b.id}`,{method:"DELETE"});await dropFile(b.file_path);if(D(b).fmt==="cbz")dropFile(b.file_path+".t.jpg");try{(await caches.open("mao-books")).delete(CK(b.file_path))}catch(e){}books=books.filter(y=>y.id!==b.id);sig="";busy=false;closeSheet();draw()}catch(err){busy=false;smsg("没拿下来，等一下再试")}}}
function init(x){X=x;el=x.el;if(x.wel)x.wel.addEventListener("click",e=>{if(busy)return;if(e.target.closest("[data-lk]")){linkSheet();return}if(e.target.closest("[data-ls]")){siteSheet();return}const b=e.target.closest("[data-bk]");if(b){const o=books.find(y=>y.id===+b.dataset.bk);if(o)bookSheet(o)}});try{const o=JSON.parse(x.store("mao_shv")||"{}");if(BY[o.by])F.by=o.by;if(KN[o.k])F.k=o.k}catch(e){}
 el.addEventListener("click",e=>{if(e.target.closest("[data-lk]")){if(!busy)linkSheet();return}const fb=e.target.closest("[data-fk],[data-ft]");if(fb){const v=fb.dataset;if(v.fk)F.k=v.fk;else ft=ft.includes(v.ft)?ft.filter(t=>t!==v.ft):[...ft,v.ft];x.store("mao_shv",JSON.stringify(F));draw();return}const al=e.target.closest("[data-al]");if(al){alY=scrollY;alb=al.dataset.al;history.pushState({mao:"al"},"");draw();scrollTo(0,0);return}if(e.target.closest("[data-alx]")){history.back();return}const op=e.target.closest("[data-op]");if(op){const o=books.find(y=>y.id===+op.dataset.op);if(o)read(o);return}const b=e.target.closest("[data-bk]");if(b){const o=books.find(y=>y.id===+b.dataset.bk);if(o)bookSheet(o)}});
 el.addEventListener("input",e=>{if(e.target.id==="sq"&&!e.isComposing){q=e.target.value;draw()}});
 el.addEventListener("compositionend",e=>{if(e.target.id==="sq"){q=e.target.value;draw()}});
 el.addEventListener("change",e=>{if(e.target.matches("[data-bysel]")){F.by=e.target.value;x.store("mao_shv",JSON.stringify(F));draw();return}if(e.target.id==="sf"){const f=[...e.target.files];e.target.value="";pick(f)}});
 document.addEventListener("input",e=>{if(!adding)return;const t=e.target;if(t.dataset.at!==undefined)adding[+t.dataset.at].t=t.value;if(t.dataset.aw!==undefined)adding[+t.dataset.aw].w=t.value});
 el.addEventListener("dragover",e=>e.preventDefault());el.addEventListener("drop",e=>{e.preventDefault();pick([...e.dataTransfer.files])})}
return {init,refresh,hide(){on=false;alb=null},
 show(){on=true;draw();refresh().then(()=>{const m=Math.max(0,...real().map(b=>b.id));setTimeout(()=>{if(on){X.store(seenKey(),String(m));X.dot(false)}},1500)})},
 hideWish(){won=false},showWish(){won=true;drawWish();refresh().then(()=>{setTimeout(()=>{if(won&&ok===true){const l=books.filter(isW);X.store(wk(),JSON.stringify({id:Math.max(0,...l.map(b=>b.id)),done:l.filter(b=>D(b).done).map(b=>b.id)}));dots()}},1500)})},
 leave(){won=false;if(X.wel)X.wel.innerHTML="";on=false;alb=null;closeRd();if(sheet){busy=false;closeSheet()}books=[];sig="";ok=null;q="";if(el)el.innerHTML=""}};
})();
