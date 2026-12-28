const D=[10000,5000,2000,1000,500,100,50,10],$=s=>document.querySelector(s);
let S={v:1,events:[]},db,view={n:'home'},last=0,q=Promise.resolve();
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const yen=n=>(n<0?'−':'')+'¥'+Math.abs(n).toLocaleString();
const when=t=>new Date(t).toLocaleString('ja-JP');
const total=c=>D.reduce((a,d)=>a+d*(c?.[d]||0),0);
const num=s=>{s=s.normalize('NFKC').replace(/\D/g,'');return s===''?undefined:+s};
const copy=o=>JSON.parse(JSON.stringify(o));
function save(){const data=copy(S);q=q.then(()=>new Promise((ok,ng)=>{const t=db.transaction('s','readwrite');t.objectStore('s').put(data,'state');t.oncomplete=ok;t.onabort=()=>ng(t.error)})).then(()=>{$('#st').textContent='保存 '+new Date().toLocaleTimeString('ja-JP')}).catch(e=>{$('#st').textContent='保存に失敗';alert('保存に失敗しました。空き容量を確認してください\n'+e)})}
function revise(r,ch){const old=copy(r);delete old.hist;(r.hist??=[]).push({...old,revisedAt:Date.now(),reason:prompt('修正・取消の理由（任意）')||''});Object.assign(r,ch)}
const valid=a=>a.filter(x=>!x.void).sort((a,b)=>a.at-b.at);

function calc(day,c){const lines=[];let stock=0;
 for(const[pid,it]of Object.entries(day.open.items)){if(it.at>c.at||c.qty[pid]==null)continue;
  let from=-Infinity,have=it.qty,price=it.price;
  const marks=valid(day.price).filter(x=>x.pid===pid&&x.at<=c.at).concat({at:c.at,qty:c.qty[pid],price:null});
  for(const m of marks){const adj=valid(day.stock).filter(x=>x.pid===pid&&x.at>from&&x.at<=m.at).reduce((a,x)=>a+x.delta,0);
   const sold=have+adj-m.qty;lines.push({pid,name:it.name,price,sold,sales:sold*price});stock+=sold*price;have=m.qty;price=m.price;from=m.at}}
 const moved=valid(day.cash).filter(x=>x.at<=c.at).reduce((a,x)=>a+x.sign*total(x.counts),0);
 const cash=total(c.cash)-total(day.open.cash)-moved;return{cash,stock,diff:cash-stock,lines}}
const latest=d=>d.open?valid(d.closes).pop():null;
const stale=(d,c)=>JSON.stringify(calc(d,c))!==JSON.stringify(c.res);
const sums=r=>`現金売上 ${yen(r.cash)}\n在庫売上 ${yen(r.stock)}\n差額 ${yen(r.diff)}`;

function go(v){view=v;history.pushState(v,'');render()}
onpopstate=e=>{view=e.state||{n:'home'};render()};
const E=()=>S.events.find(e=>e.id===view.e),Dy=()=>E().days.find(d=>d.id===view.d);
let acts={};
const B=(label,fn,cls='list')=>{const k=id();acts[k]=fn;return`<button class="${cls}" data-a="${k}">${label}</button>`};
function show(title,html){$('#app').innerHTML=(view.n==='home'?'':B('戻る',()=>history.back(),''))+`<h1>${esc(title)}</h1>`+html;scrollTo(0,0)}
function redraw(){const y=scrollY;save();render();scrollTo(0,y)}

function render(){acts={};const n=view.n;
if(n!=='home'&&!E()||view.d&&!Dy()){view={n:'home'}}
({home,event,products,product,day,form,logs})[view.n]()}

function home(){const list=a=>S.events.filter(e=>!!e.arch===a).map(e=>B(`${esc(e.name)}<small>累計 現金 ${yen(evSum(e,'cash'))}／在庫 ${yen(evSum(e,'stock'))}</small>`,()=>go({n:'event',e:e.id}))).join('');
show('頒布帳',list(false)+B('イベントを作成',()=>{const name=prompt('イベント名');if(name){S.events.push({id:id(),name,products:[],days:[]});redraw()}},'main')+`<details><summary>アーカイブ</summary>${list(true)}</details><h2>バックアップ</h2>`+B('全データを書き出す（JSON）',backup)+`<label>バックアップから復元<input type="file" accept=".json" class="wide" id="imp"></label>`);
$('#imp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());
 if(d.v!==1||!Array.isArray(d.events))throw'形式かバージョンが違います';
 for(const ev of d.events){if(!ev.id||!Array.isArray(ev.products))throw'イベントが壊れています';for(const y of ev.days){if(![y.cash,y.stock,y.price,y.closes].every(Array.isArray))throw'開催日が壊れています';if(y.open)y.closes.forEach(c=>calc(y,c))}}
 if(!confirm('現在のデータをすべて置き換えます。先に現在のデータを書き出します。'))return;backup();if(!confirm('書き出したファイルを確認してください。復元を実行しますか？'))return;S={v:1,events:d.events};redraw()}catch(x){alert('復元できません: '+x)}}}
const evSum=(e,k)=>e.days.reduce((a,d)=>a+(latest(d)?.res[k]||0),0);
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)}
const stamp=()=>new Date().toISOString().slice(0,19).replace(/\D/g,'');
function backup(){download(`hanpu-${stamp()}.json`,JSON.stringify({...S,exportedAt:new Date().toISOString()}),'application/json')}
function csv(name,rows){download(`${name}-${stamp()}.csv`,'\ufeff'+rows.map(r=>r.map(v=>{let s=String(v);if(typeof v==='string'&&/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n'),'text/csv')}

function event(){const e=E(),days=[...e.days].sort((a,b)=>a.date.localeCompare(b.date));
show(e.name,`<small>イベント累計（各日の最新の締め）</small><div>現金 <span class="big">${yen(evSum(e,'cash'))}</span></div><div>在庫 <span class="big">${yen(evSum(e,'stock'))}</span></div>`+
days.map(d=>B(`${esc(d.date)}<small>${latest(d)?'差額 '+yen(latest(d).res.diff):'締めなし（累計に含まれません）'}</small>`,()=>go({n:'day',e:e.id,d:d.id}))).join('')+
`<h2>開催日を追加</h2><input type="date" id="dt" class="wide">`+B('開催日を追加',()=>{const v=$('#dt').value;if(!v||e.days.some(d=>d.date===v))return alert('未登録の日付を選んでください');e.days.push({id:id(),date:v,open:null,cash:[],stock:[],price:[],closes:[],drafts:{}});redraw()})+
B('商品管理',()=>go({n:'products',e:e.id}),'main')+
B('CSV: 商品別売上',()=>{const r=[['開催日','商品','価格','販売数','売上']];for(const d of days){const c=latest(d);if(!c)continue;const m={};for(const l of c.res.lines){const x=m[l.pid+'|'+l.price]??=[d.date,l.name,l.price,0,0];x[3]+=l.sold;x[4]+=l.sales}r.push(...Object.values(m))}csv('product-sales',r)})+
B('CSV: 日別集計',()=>csv('daily',[['開催日','現金売上','在庫売上','差額'],...days.filter(latest).map(d=>{const r=latest(d).res;return[d.date,r.cash,r.stock,r.diff]})]))+
B(e.arch?'アーカイブから戻す':'イベントをアーカイブ',()=>{e.arch=!e.arch;redraw()}))}

const pic=p=>p.img?`<img src="${esc(p.img)}" alt="">`:'';
function products(){const e=E();show('商品管理',e.products.map((p,i)=>`<div class="row">${pic(p)}${B(`${esc(p.name)}<small>${yen(p.price)}${p.arch?'（アーカイブ）':''}</small>`,()=>go({n:'product',e:e.id,p:p.id}),'g')}${i?B('上へ',()=>{e.products.splice(i-1,2,p,e.products[i-1]);redraw()},''):''}</div>`).join('')+B('商品を追加',()=>go({n:'product',e:e.id}),'main'))}
function product(){const e=E(),p=e.products.find(x=>x.id===view.p)||{name:'',price:'',img:''};let img=p.img;
show(view.p?'商品を編集':'商品を追加',`<label>商品名<input id="nm" class="wide" value="${esc(p.name)}"></label><label>頒布価格<input id="pr" class="wide" inputmode="numeric" value="${p.price}"></label><label>商品画像<input type="file" accept="image/*" id="im" class="wide"></label><div id="pv">${pic(p)}</div>`+
B('保存',()=>{const name=$('#nm').value.trim(),price=num($('#pr').value);if(!name||price==null||price%10)return alert('商品名と、10円単位の価格を入力してください');Object.assign(p,{name,price,img,updated:Date.now()});if(!p.id){p.id=id();p.created=Date.now();e.products.push(p)}save();history.back()},'main')+
(view.p?B(p.arch?'販売中に戻す':'アーカイブする',()=>{p.arch=!p.arch;save();history.back()}):''));
$('#im').onchange=async ev=>{try{const b=await createImageBitmap(ev.target.files[0]),c=document.createElement('canvas'),m=Math.min(b.width,b.height);c.width=c.height=128;c.getContext('2d').drawImage(b,(b.width-m)/2,(b.height-m)/2,m,m,0,0,128,128);img=c.toDataURL('image/jpeg',.8);$('#pv').innerHTML=pic({img})}catch{alert('画像を読み込めません')}}}

function day(){const e=E(),d=Dy(),o=d.open,F=(t,extra)=>go({n:'form',e:e.id,d:d.id,t,...extra});
if(!o)return show(e.name+' '+d.date,`<p>開始時の現金と在庫を数えて登録します。</p>`+B('開始の登録',()=>F('open'),'main'));
const c=latest(d),after=c?c.at:o.at,bal=total(c?c.cash:o.cash)+valid(d.cash).filter(x=>x.at>after).reduce((a,x)=>a+x.sign*total(x.counts),0);
const added=e.products.filter(p=>!p.arch&&!o.items[p.id]);
show(e.name+' '+d.date,(c?`<small>最終締め ${when(c.at)}</small><div>現金売上 <span class="big">${yen(c.res.cash)}</span></div><div>在庫売上 <span class="big">${yen(c.res.stock)}</span></div><div class="${c.res.diff?'bad':''}">差額 <span class="big">${yen(c.res.diff)}</span></div>`:'<p>まだ締めていません。</p>')+
(d.closes.some(x=>!x.void&&stale(d,x))?'<p class="bad">要再確認の締めがあります。履歴を確認してください。</p>':'')+
`<p>現金残高 ${yen(bal)}<small>最後に数えた額＋以後の抜き差し</small></p>`+
added.map(p=>B(`${esc(p.name)} を当日に追加<small>開始0で登録。搬入数は在庫調整で入力</small>`,()=>{o.items[p.id]={name:p.name,price:p.price,qty:0,at:Date.now()};redraw()})).join('')+
B('現金の抜き差し',()=>F('cash'))+B('在庫調整',()=>F('stock'))+B('価格変更（今日だけ）',()=>F('price'))+B('履歴・修正・取消',()=>go({n:'logs',e:e.id,d:d.id}))+B('開始値を修正',()=>F('open'))+B('締める',()=>F('close'),'main'))}

function form(){const e=E(),d=Dy(),t=view.t,o=d.open,rec=view.r&&d[t==='close'?'closes':t].find(x=>x.id===view.r);
const key=t+(view.r||''),items=o?Object.entries(o.items):e.products.filter(p=>!p.arch).map(p=>[p.id,p]);
const order=e.products.map(p=>p.id);items.sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
const shown=rec&&t==='close'?items.filter(([,it])=>!(it.at>rec.at)):items;
let init={cash:{},qty:{},price:{},sign:1,memo:'',pid:items[0]?.[0]};
if(t==='open'&&o){init.cash={...o.cash};for(const[k,it]of items){init.qty[k]=it.qty;init.price[k]=it.price}}
if(t==='open'&&!o)for(const[k,p]of items)init.price[k]=p.price;
if(rec)init={...init,...copy({cash:rec.cash||rec.counts||{},qty:t==='close'?rec.qty:{n:t==='stock'?Math.abs(rec.delta):rec.qty},price:{n:rec.price},sign:t==='stock'?Math.sign(rec.delta):rec.sign||1,memo:rec.memo||'',pid:rec.pid})};
const f=d.drafts[key]??=init;
const inp=(k,v,label,extra='')=>`<div class="row"><div class="g">${label}</div>${extra}<input inputmode="numeric" data-k="${k}" class="${v==null?'blank':''}" value="${v??''}"></div>`;
const cash=()=>'<h2>現金（枚数）</h2>'+D.map(x=>inp('cash.'+x,f.cash[x],yen(x))).join('')+`<p>合計 <span class="big" id="tt">${yen(total(f.cash))}</span></p>`;
const select=(a)=>`<select data-k="${a}" class="wide" ${rec?'disabled':''}>${a==='pid'?items.map(([k,it])=>`<option value="${k}" ${f.pid===k?'selected':''}>${esc(it.name)}</option>`).join(''):(t==='cash'?['現金を追加','現金を取り出す']:['増やす（追加搬入など）','減らす（見本・破損など）']).map((s,i)=>`<option value="${i?-1:1}" ${f.sign==(i?-1:1)?'selected':''}>${s}</option>`).join('')}</select>`;
const memo=`<input data-k="memo" class="wide" placeholder="理由（任意）" value="${esc(f.memo)}">`;
let h='';
if(t==='open'||t==='close'){const prev=t==='close'?valid(d.closes).filter(x=>!rec||x.at<rec.at).pop():null;
 h=cash()+'<h2>在庫</h2><input id="find" class="wide" placeholder="商品を検索">'+shown.map(([k,it])=>{const p=e.products.find(x=>x.id===k)||{},ref=prev?.qty[k];return`<div class="item" data-n="${esc(it.name)}">`+inp('qty.'+k,f.qty[k],`${pic(p)} ${esc(it.name)}<small>${yen(o?it.price:p.price)}${ref!=null?'／前回 '+ref:''}</small>`,ref!=null?B('前回と同じ',()=>{f.qty[k]=ref;redraw()},''):'')+(t==='open'?inp('price.'+k,f.price[k],'当日の価格'):'')+'</div>'}).join('')}
if(t==='cash')h=select('sign')+cash()+memo;
if(t==='stock')h=select('pid')+select('sign')+inp('qty.n',f.qty.n,'数量')+memo;
if(t==='price')h='<p>数える間は販売を止めてください。</p>'+select('pid')+inp('qty.n',f.qty.n,'今の在庫数')+inp('price.n',f.price.n,'新しい価格');
const title={open:'開始の登録',close:'締め',cash:'現金の抜き差し',stock:'在庫調整',price:'価格変更'}[t];
const done=()=>{delete d.drafts[key];save();history.back()};
show(title,h+B(t==='close'?'確認して締める':'保存',()=>{const n=f.qty.n,at=rec?rec.at:Date.now();
 if(t!=='open'&&t!=='close'&&!f.pid&&t!=='cash')return alert('商品を選んでください');
 if(t==='open'||t==='close'){if(shown.some(([k])=>f.qty[k]==null))return alert('未入力の在庫があります（破線の欄）');
  if(!total(f.cash)&&!confirm('現金がすべて空欄か0です。0円でよいですか？'))return;
  if(D.some(x=>f.cash[x]>500)&&!confirm('500枚を超える金種があります。正しいですか？'))return}
 if(t==='open'){if(!shown.length)return alert('先に商品を登録してください');if(shown.some(([k])=>f.price[k]==null||f.price[k]%10))return alert('価格は10円単位で入力してください');
  const its={};for(const[k,it]of shown)its[k]={name:it.name,price:f.price[k],qty:f.qty[k],at:it.at&&o?it.at:0};
  if(o)revise(o,{cash:f.cash,items:its});else d.open={at:Date.now(),cash:f.cash,items:its}}
 if(t==='close'){const c={at,cash:f.cash,qty:f.qty};c.res=calc(d,c);const r=c.res;
  const msg=sums(r)+'\n'+r.lines.map(l=>`${l.name} ${yen(l.price)} × ${l.sold}`).join('\n')+'\n抜き差し '+valid(d.cash).filter(x=>x.at<=at).length+'件／在庫調整 '+valid(d.stock).filter(x=>x.at<=at).length+'件'+
   (r.lines.some(l=>l.sold<0)?'\n注意: 販売数がマイナスの商品があります':'')+(r.cash<0?'\n注意: 現金売上がマイナスです':'')+(Math.abs(r.diff)>=1000?'\n注意: 差額が大きいです':'');
  if(!confirm(msg+'\n\nこの内容で確定しますか？'))return;if(rec)revise(rec,c);else d.closes.push({id:id(),...c})}
 if(t==='cash'){if(!total(f.cash))return alert('枚数を入力してください');const c={at,sign:+f.sign,counts:f.cash,memo:f.memo};if(rec)revise(rec,c);else d.cash.push({id:id(),...c})}
 if(t==='stock'){if(!n)return alert('数量を入力してください');const c={at,pid:f.pid,delta:n*f.sign,memo:f.memo};if(rec)revise(rec,c);else d.stock.push({id:id(),...c})}
 if(t==='price'){const price=f.price.n;if(n==null||price==null||price%10)return alert('在庫数と10円単位の価格を入力してください');const c={at,pid:f.pid,qty:n,price};if(rec)revise(rec,c);else d.price.push({id:id(),...c})}
 done()},'main')+B('入力を破棄して戻る',done));
const find=$('#find');if(find)find.oninput=()=>document.querySelectorAll('.item').forEach(x=>x.hidden=!x.dataset.n.toLowerCase().includes(find.value.toLowerCase()))}

function logs(){const d=Dy(),name=p=>esc(d.open.items[p]?.name);
const sec=(title,type,key,text)=>`<h2>${title}</h2>`+[...d[key]].sort((a,b)=>b.at-a.at).map(x=>`<div class="row"><div class="g"><small>${when(x.at)}</small>${x.void?'<b class="bad">取消済 </b>':''}${text(x)}${x.hist?`<details><summary>修正前の記録 ${x.hist.length}件</summary>${x.hist.map(h=>`<small>${when(h.revisedAt)} ${esc(h.reason)}<br>${text(h)}</small>`).join('')}</details>`:''}</div>${x.void?'':B('修正',()=>go({n:'form',e:view.e,d:d.id,t:type,r:x.id}),'')+B('取消',()=>{if(confirm('この記録を取り消しますか？')){revise(x,{void:true});redraw()}},'')}</div>`).join('');
const closes=valid(d.closes);
show('履歴',sec('締め','close','closes',x=>{const i=closes.findIndex(c=>c.id===x.id),p=closes[i-1],r=x.res;return`現金 ${yen(r.cash)}／在庫 ${yen(r.stock)}／差額 ${yen(r.diff)}<small>現金残高 ${yen(total(x.cash))}${p?`／前回からの現金 ${yen(r.cash-p.res.cash)}・在庫 ${yen(r.stock-p.res.stock)}`:''}</small>${r.lines.map(l=>`<small>${esc(l.name)} ${yen(l.price)}×${l.sold}</small>`).join('')}`+(!x.void&&d.closes.includes(x)&&stale(d,x)?'<b class="bad">要再確認（「修正」で確定し直す）</b>':'')})+
sec('現金の抜き差し','cash','cash',x=>`${x.sign>0?'追加':'取り出し'} ${yen(total(x.counts))} ${esc(x.memo)}<small>${D.filter(v=>x.counts[v]).map(v=>yen(v)+'×'+x.counts[v]).join('、')}</small>`)+
sec('在庫調整','stock','stock',x=>`${name(x.pid)} ${x.delta>0?'+':''}${x.delta} ${esc(x.memo)}`)+
sec('価格変更','price','price',x=>`${name(x.pid)} ${yen(x.price)}（変更時の在庫 ${x.qty}）`)+
(d.open.hist?`<h2>開始値の修正前</h2>`+d.open.hist.map(h=>`<small>${when(h.revisedAt)} ${esc(h.reason)}／現金 ${yen(total(h.cash))}／${Object.values(h.items).map(i=>esc(i.name)+' '+i.qty+'（'+yen(i.price)+'）').join('、')}</small>`).join(''):''))}

document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||Date.now()-last<400)return;last=Date.now();acts[b.dataset.a]?.()});
document.addEventListener('focusin',e=>{if(e.target.inputMode==='numeric')e.target.select()});
document.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k||view.n!=='form')return;const f=Dy().drafts[view.t+(view.r||'')];if(!f)return;const[a,b]=k.split('.');
 if(b){f[a][b]=num(e.target.value);e.target.classList.toggle('blank',f[a][b]==null);if($('#tt'))$('#tt').textContent=yen(total(f.cash))}else f[a]=e.target.value;save()});

const open=indexedDB.open('hanpu',1);
open.onupgradeneeded=()=>open.result.createObjectStore('s');
open.onerror=()=>{$('#app').textContent='保存領域を開けません。シークレットモードを解除してください。'};
open.onsuccess=()=>{db=open.result;const g=db.transaction('s').objectStore('s').get('state');g.onerror=open.onerror;g.onsuccess=()=>{S=g.result||S;history.replaceState(view,'');render();navigator.storage?.persist?.()}};
navigator.serviceWorker?.register('sw.js');
