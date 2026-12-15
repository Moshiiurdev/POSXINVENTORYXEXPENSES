/* Functions only: all page text lives in index.html (templates) and the design in style.css */
/* Shared state, helpers and roles */
let DB,S,view,cart=[],pay='Cash',cat='All',qs='',cu='',dpct=0;
const $=s=>document.querySelector(s),uid=()=>Math.random().toString(36).slice(2,9),A={};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ECAT=['Rent','Utilities','Salaries','Supplies','Marketing','Maintenance','Transport','Taxes & fees','Other'];
const sum=(a,k)=>a.reduce((x,y)=>x+(+y[k]||0),0);
const grp=(a,k,v)=>{const o={};a.forEach(x=>o[k(x)]=(o[k(x)]||0)+v(x));return Object.entries(o).sort((a,b)=>b[1]-a[1])};
/* Server connection: every request carries the secure session cookie; the server decides what each person may read or change */
const API=(window.AUDITRACK_API||'').replace(/\/$/,''),KEY=window.AUDITRACK_KEY||'';
const tok=()=>{try{return localStorage.getItem('auditrack_t')||''}catch(e){return''}},setTok=t=>{try{t?localStorage.setItem('auditrack_t',t):localStorage.removeItem('auditrack_t')}catch(e){}};
const api=async(m,u,b)=>{try{const h={'Content-Type':'application/json'};if(tok())h['X-Auditrack-Token']=tok();if(KEY)h.apikey=KEY;const r=await fetch(API?API+u.replace(/^\/api/,''):u,{method:m,headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}return{ok:r.ok,s:r.status,...j}}catch(e){return{ok:false,s:0,error:'Cannot reach the server. Check your connection.'}}};
const REP=['products','recipes','suppliers','po','expenses','customers','budgets'],APP=['sales','moves','logs'];
let cv={},snap={},len={},busy=0,dirty=0,pend=0,tm;
function boot(j){if(j.token)setTok(j.token);DB={biz:[{...j.biz,id:j.bid}],data:{[j.bid]:{...j.data,users:j.users}}};S={bid:j.bid,uid:j.user.id};cv={...j.cv};const d=D();REP.forEach(k=>snap[k]=JSON.stringify(d[k]));APP.forEach(k=>len[k]=d[k].length);snap.biz=JSON.stringify(BZ())}
function save(){dirty=1;clearTimeout(tm);tm=setTimeout(push,250)}
async function push(){if(!S)return;if(busy){dirty=1;return}dirty=0;busy=1;
 const d=D(),ch={},ns={};(U().role=='Cashier'?[]:REP).forEach(k=>{const s=JSON.stringify(d[k]);if(s!==snap[k]){ch[k]=d[k];ns[k]=s}});
 APP.forEach(k=>{if(d[k].length>len[k]){ch[k]=d[k].slice(len[k]);ns[k]=d[k].length}});
 const body={cv,ch,n:d.n},bj=JSON.stringify(BZ());if(bj!==snap.biz){body.biz=BZ();ns.biz=bj}
 const r=await api('POST','/api/sync',body);busy=0;
 if(r.s==401||r.s==403){setTok('');S=null;DB=null;auth();toast(r.error||'Your session ended. Please sign in again.');return}
 if(!r.ok){dirty=1;toast(r.error||'Could not save. Retrying…');setTimeout(push,5000);return}
 merge(r,ns);if(dirty)push()}
function merge(r,ns){const d=D();let ch=0;for(const k in ns){if(k=='biz'||REP.includes(k))snap[k]=ns[k];else len[k]=ns[k]}
 for(const k in r.cols){const rows=r.cols[k];if(REP.includes(k)){if(JSON.stringify(d[k])!==JSON.stringify(rows))ch=1;d[k]=rows;snap[k]=JSON.stringify(rows)}
  else{const have=new Set(d[k].map(x=>x.id)),tail=d[k].slice(len[k]);if(rows.some(y=>!have.has(y.id)))ch=1;d[k]=[...rows,...tail.filter(x=>!rows.some(y=>y.id==x.id))];len[k]=rows.length}}
 cv={...r.cv};d.n=Math.max(d.n,r.n);if(JSON.stringify(BZ())==(ns.biz??snap.biz)){const old=JSON.stringify(BZ());Object.assign(BZ(),r.biz);snap.biz=JSON.stringify(BZ());if(snap.biz!=old)ch=1}
 if(JSON.stringify(d.users)!=JSON.stringify(r.users)){d.users=r.users;ch=1}
 if(r.conflicts.length){toast('Some changes were not saved because another device changed the same data first. Your screen was refreshed.');ch=1}
 if(ch)refresh()}
function refresh(){cart=cart.filter(l=>P(l.id));if($('#md .ov')||/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)){pend=1;return}pend=0;shell()}
setInterval(()=>{if(!S)return;if(!busy&&!dirty)push();if(pend)refresh()},12000);
addEventListener('beforeunload',e=>{if(S&&(dirty||busy)){e.preventDefault();e.returnValue=''}});
const D=()=>DB.data[S.bid],U=()=>D().users.find(u=>u.id==S.uid),BZ=()=>DB.biz.find(b=>b.id==S.bid);
const money=n=>BZ().cur+(+n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const dt=t=>new Date(t).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
const log=a=>D().logs.push({id:uid(),t:Date.now(),by:U().name,a});
const P=id=>D().products.find(p=>p.id==id),nm=(c,id)=>(D()[c].find(x=>x.id==id)||{}).name||'—';
const ROLES=['Admin','Cashier','Inventory Staff'];
const ACC={Cashier:['pos','sales'],'Inventory Staff':['products','inventory','recipes','suppliers','po']};
const can=k=>{const a=ACC[U().role];return!a||a.includes(k)};
const hasR=id=>D().recipes.some(r=>r.product==id);
const av=(p,n)=>{const rs=D().recipes.filter(r=>r.product==p.id);return rs.length?rs.every(r=>(P(r.ing)||{stock:0}).stock>=r.qty*n):p.stock>=n};
const lowStock=()=>D().products.filter(p=>p.min>0&&p.stock<=p.min&&!hasR(p.id));
const tbl=(h,r)=>`<div class="tw"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
/* All page text lives in index.html. JS clones the <template>s there and fills in the data. */
const tpl=id=>document.getElementById(id).content.cloneNode(true);
const mount=(sel,id)=>$(sel).replaceChildren(tpl(id));
const fill=(o,r)=>{for(const k in o)r.querySelectorAll(`[data-f=${k}]`).forEach(e=>e.textContent=o[k])};
const rws=(n,a)=>{$(`[data-rows=${n}]`).innerHTML=a.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')};
const modal=id=>{$('#md').innerHTML='<div class="ov" data-a="xo"><div class="mdl"></div></div>';$('.mdl').append(tpl(id))};

/* Generic CRUD modules: products, inventory, recipes, suppliers, purchase orders, expenses, customers, employees, transactions, audit logs */
/* module definitions: f = [key,label,type,extra]  types: t text, n number, m money, s select, r:<collection>, d date, D datetime, p password, c computed */
const M={
products:{t:'Products',c:'products',f:[['name','Name','t'],['barcode','Barcode','t'],['cat','Category','t'],['price','Price','m'],['cost','Unit cost','m'],['stock','Stock','n'],['min','Low-stock alert at','n']]},
inventory:{t:'Inventory',c:'moves',ro:1,a:'Record movement',f:[['product','Product','r:products'],['type','Type','s',['Stock in','Stock out','Set count']],['qty','Quantity','n'],['note','Note','t'],['t','Date','D']],
 on:r=>{const p=P(r.product);r.t=Date.now();p.stock=r.type=='Stock in'?p.stock+r.qty:r.type=='Stock out'?Math.max(0,p.stock-r.qty):r.qty}
},
recipes:{t:'Recipes',c:'recipes',f:[['product','Product sold','r:products'],['ing','Ingredient used','r:products'],['qty','Qty per unit sold','n']]},
suppliers:{t:'Suppliers',c:'suppliers',f:[['name','Supplier','t'],['contact','Contact person','t'],['phone','Phone','t'],['email','Email','t']]},
po:{t:'Purchase orders',c:'po',f:[['supplier','Supplier','r:suppliers'],['product','Product','r:products'],['qty','Quantity','n'],['cost','Unit cost','m'],['status','Status','s',['Pending','Received']]],
 act:[['Receive',r=>{const p=P(r.product);if(p){p.stock+=r.qty;p.cost=r.cost}r.status='Received';log('Received purchase order for '+nm('products',r.product))},r=>r.status=='Pending']]},
expenses:{t:'Expenses',c:'expenses',flt:e=>inP(e,xr(xp)),f:[['date','Date','d'],['cat','Category','s',ECAT],['desc','Description','t'],['amount','Amount','m']]},
customers:{t:'Customers',c:'customers',f:[['name','Name','t'],['phone','Phone','t'],['email','Email','t'],['spent','Total spent','c',r=>money(sum(D().sales.filter(s=>s.cust==r.id),'total'))]]},
employees:{t:'Employees',c:'users',f:[['name','Name','t'],['email','Email (login)','t'],['role','Role','s',ROLES],['pass','Password','p']]},
sales:{t:'Transactions',c:'sales',ro:1,nf:1,flt:s=>U().role!='Cashier'||s.uid==U().id,f:[['no','Receipt','t'],['t','Date','D'],['byName','Cashier','t'],['pay','Payment','t'],['total','Total','m']],act:[['Receipt',r=>{rcpt(r.id);return 1}]]},
logs:{t:'Audit logs',c:'logs',ro:1,nf:1,f:[['t','Time','D'],['by','User','t'],['a','Activity','t']]}};

const cell=(f,r)=>{const y=f[2],v=r[f[0]];return y=='m'?money(v):y=='D'?dt(v):y=='c'?f[3](r):y=='p'?'••••••':y[0]=='r'?esc(nm(y.slice(2),v)):esc(v)};
function mod(k){const m=M[k],d=D();let rs=d[m.c];if(m.flt)rs=rs.filter(m.flt);if(m.ro)rs=[...rs].reverse();if(k=='expenses')rs=[...rs].sort((a,b)=>ed(b)-ed(a));
 mount('#v','t-mod');$('#addb').hidden=!!m.nf;if(m.a)$('#addb').textContent='+ '+m.a;
 if(k=='expenses')exmon();
 if(k=='inventory'){mount('#pre','t-stock');rws('stock',d.products.map(p=>[esc(p.name),p.stock,p.min>0&&p.stock<=p.min?'<span class="tag lo">Low stock</span>':'<span class="tag">OK</span>']))}
 $('#mt').innerHTML=tbl([...m.f.map(f=>f[1]),''],rs.slice(0,300).map(r=>[...m.f.map(f=>cell(f,r)),`<div class="r">${(m.act||[]).map((a,j)=>!a[2]||a[2](r)?`<button class="btn s" data-a="act" data-i="${r.id}" data-j="${j}">${a[0]}</button>`:'').join('')}${m.ro?'':`<button class="btn s" data-a="ed" data-i="${r.id}">Edit</button><button class="btn s" data-a="del" data-i="${r.id}">Delete</button>`}</div>`]))}
function form(k,r){const m=M[k],n=!r;r=r||{};modal('t-form');$('#fadd').hidden=!n;$('#fed').hidden=n;$('#ft').textContent=m.t.toLowerCase();
 $('#ff').innerHTML=m.f.filter(f=>'cD'.indexOf(f[2])<0).map(f=>{const y=f[2],v=r[f[0]]??(y=='d'?new Date().toISOString().slice(0,10):'');
  return`<label>${f[1]}</label>`+(y=='s'?`<select data-k="${f[0]}">${(v&&!f[3].includes(v)?[...f[3],v]:f[3]).map(o=>`<option ${o==v?'selected':''}>${esc(o)}</option>`).join('')}</select>`:y[0]=='r'?`<select data-k="${f[0]}">${D()[y.slice(2)].map(o=>`<option value="${o.id}" ${o.id==v?'selected':''}>${esc(o.name)}</option>`).join('')}</select>`:`<input data-k="${f[0]}" type="${y=='p'?'password':y=='d'?'date':y=='t'?'text':'number'}" ${y=='m'?'step="0.01"':y=='n'?'step="any"':''} ${y=='p'&&!n?'placeholder="Leave blank to keep current"':''} value="${esc(v)}">`)}).join('');
 const b=$('[data-a=sv]');b.dataset.k=k;b.dataset.i=r.id||''}
A.new=()=>form(view);A.ed=t=>form(view,D()[M[view].c].find(x=>x.id==t.dataset.i));A.x=()=>{$('#md').innerHTML=''};A.xo=(t,e)=>{if(e.target==t)A.x()};
async function empSave(t){const o={};document.querySelectorAll('#ff [data-k]').forEach(i=>o[i.dataset.k]=i.value.trim());const id=t.dataset.i,er=$('#er');
 const bad=!o.name?'Fill in the first field.':!/^\S+@\S+\.\S+$/.test(o.email)?'Enter a valid email address.':(!id||o.pass)&&o.pass.length<6?'Password needs at least 6 characters.':'';if(bad)return er.textContent=bad;
 t.disabled=true;const r=await api(id?'PUT':'POST','/api/users'+(id?'/'+id:''),o);t.disabled=false;if(!r.ok)return er.textContent=r.error||'Could not save.';
 D().users=r.users;log((id?'Updated':'Added')+' employees: '+o.name);save();A.x();shell()}
A.sv=t=>{if(t.dataset.k=='employees')return empSave(t);const k=t.dataset.k,m=M[k],id=t.dataset.i,d=D(),r=id?d[m.c].find(x=>x.id==id):{id:uid()},o={};let bad='';
 document.querySelectorAll('#ff [data-k]').forEach(i=>{const f=m.f.find(f=>f[0]==i.dataset.k);let v=i.value.trim();if(f[2]=='n'||f[2]=='m')v=+v||0;o[f[0]]=v;if(f[0]==m.f[0][0]&&!v)bad='Fill in the first field. Add the related items first if the list is empty.';if(f[0]=='qty'&&v<=0)bad='Quantity must be above zero.'});
 bad=bad||(m.chk?m.chk(r,o):'');if(bad)return $('#er').textContent=bad;
 Object.assign(r,o);if(!id){m.on&&m.on(r);d[m.c].push(r)}log((id?'Updated ':'Added ')+m.t.toLowerCase()+': '+(r.name||r.desc||''));save();A.x();shell()};
A.del=t=>{if(t.dataset.c!=1){t.dataset.c=1;t.textContent='Sure?';return}const m=M[view];if(m.c=='users'&&t.dataset.i==S.uid){t.textContent='That is you';return}if(m.c=='users')return api('DELETE','/api/users/'+t.dataset.i).then(r=>{if(!r.ok){t.textContent=r.error||'Could not delete';return}D().users=r.users;log('Deleted from employees');save();shell()});D()[m.c]=D()[m.c].filter(x=>x.id!=t.dataset.i);log('Deleted from '+m.t.toLowerCase());save();shell()};
A.act=t=>{const m=M[view],r=D()[m.c].find(x=>x.id==t.dataset.i);if(!m.act[t.dataset.j][1](r)){save();shell()}};

/* Point of sale: product grid, cart, checkout and receipt */
/* POS */
const qty=id=>(cart.find(l=>l.id==id)||{qty:0}).qty;
const calc=()=>{const sub=cart.reduce((a,l)=>a+P(l.id).price*l.qty,0),disc=sub*dpct/100,net=sub-disc,tax=net*BZ().tax/100;return{sub,disc,net,tax,total:net+tax}};
function pos(){mount('#v','t-pos');dpct=+BZ().disc||0;$('#dc').value=dpct;$('#cu').insertAdjacentHTML('beforeend',D().customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join(''));$('#cu').value=cu;paySel();grid();lines()}
const paySel=()=>{document.querySelectorAll('.seg button').forEach(b=>b.classList.toggle('on',b.dataset.i==pay));$('#cashbox').hidden=pay!='Cash'};
function grid(){const ps=D().products.filter(p=>p.price>0),cs=['All',...new Set(ps.map(p=>p.cat||'General'))];
 $('#cats').innerHTML=cs.map(c=>`<button class="chip ${c==cat?'on':''}" data-a="cat" data-i="${esc(c)}">${esc(c)}</button>`).join('');
 $('#grid').innerHTML=ps.filter(p=>(cat=='All'||(p.cat||'General')==cat)&&(p.name+p.barcode).toLowerCase().includes(qs)).map(p=>`<button class="pc" data-a="pa" data-i="${p.id}" ${av(p,1)?'':'disabled'}><b>${esc(p.name)}</b><span>${money(p.price)}</span><small>${hasR(p.id)?'Made to order':p.stock+' in stock'}</small></button>`).join('')||'<p class="mu">No products yet. Add some under Products.</p>'}
function lines(){$('#lines').innerHTML=cart.map(l=>{const p=P(l.id);return`<div class="ci"><div><b>${esc(p.name)}</b><br><span class="mu">${money(p.price)}</span></div><div class="q"><button data-a="dec" data-i="${p.id}">−</button>${l.qty}<button data-a="inc" data-i="${p.id}">+</button></div><b>${money(p.price*l.qty)}</b></div>`}).join('');$('[data-a=co]').disabled=!cart.length;tt()}
function tt(){const c=calc(),t=+$('#ct').value||0;fill({sub:money(c.sub),dp:dpct,disc:'−'+money(c.disc),tr:BZ().tax,tax:money(c.tax),total:money(c.total),chg:money(Math.max(0,t-c.total))},$('#v'));$('#chgrow').hidden=!(pay=='Cash'&&t)}
A.cat=t=>{cat=t.dataset.i;grid()};A.pm=t=>{pay=t.dataset.i;paySel();tt()};
A.pa=t=>{const p=P(t.dataset.i),l=cart.find(l=>l.id==p.id);if(!av(p,qty(p.id)+1))return;l?l.qty++:cart.push({id:p.id,qty:1});lines()};
A.inc=t=>{const p=P(t.dataset.i);if(av(p,qty(p.id)+1)){cart.find(l=>l.id==p.id).qty++;lines()}};
A.dec=t=>{const l=cart.find(l=>l.id==t.dataset.i);if(--l.qty<1)cart=cart.filter(x=>x!=l);lines()};
A.co=()=>{if(!cart.length)return;const d=D(),c=calc(),items=cart.map(l=>{const p=P(l.id);return{id:p.id,name:p.name,price:p.price,cost:p.cost,qty:l.qty}});
 cart.forEach(l=>{const p=P(l.id),rs=d.recipes.filter(r=>r.product==p.id);rs.length?rs.forEach(r=>{const i=P(r.ing);if(i)i.stock-=r.qty*l.qty}):p.stock-=l.qty});
 const s={id:uid(),no:'R-'+String(++d.n).padStart(5,'0'),t:Date.now(),uid:U().id,byName:U().name,items,...c,cogs:items.reduce((a,i)=>a+i.cost*i.qty,0),pay,cust:cu};
 d.sales.push(s);log(`Sale ${s.no}: ${money(s.total)} by ${pay}`);save();cart=[];cu='';shell();rcpt(s.id)};
function rcpt(id){const s=D().sales.find(x=>x.id==id);modal('t-rcpt');fill({biz:BZ().name,no:s.no,date:dt(s.t),by:s.byName,cust:s.cust?nm('customers',s.cust):'',sub:money(s.sub),disc:'−'+money(s.disc),tax:money(s.tax),total:money(s.total),pay:s.pay,foot:BZ().foot},$('#md'));$('#rcu').hidden=!s.cust;$('#ritems').innerHTML=s.items.map(i=>`<div class="ln"><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.price*i.qty)}</span></div>`).join('')}

/* Dashboard: sales, expenses, profit, low-stock alerts */
function dash(){mount('#v','t-dashboard');const d=D(),T=new Date().toDateString(),td=d.sales.filter(x=>new Date(x.t).toDateString()==T),net=sum(d.sales,'net'),ex=sum(d.expenses,'amount'),
 days=[...Array(7)].map((_,i)=>{const x=new Date();x.setDate(x.getDate()-6+i);return[x.toLocaleDateString('en-US',{weekday:'short'}),sum(d.sales.filter(s=>new Date(s.t).toDateString()==x.toDateString()),'total')]}),mx=Math.max(1,...days.map(x=>x[1]));
 fill({today:money(sum(td,'total')),net:money(net),ex:money(ex),profit:money(net-sum(d.sales,'cogs')-ex)},$('#v'));
 $('#bars').innerHTML=days.map(x=>`<div title="${money(x[1])}"><span style="height:${x[1]/mx*85}%"></span>${x[0]}</div>`).join('');
 $('#low').innerHTML=lowStock().map(p=>`<div class="ln"><span>${esc(p.name)}</span><span class="tag">${p.stock} left</span></div>`).join('');
 rws('recent',[...d.sales].reverse().slice(0,6).map(s=>[s.no,dt(s.t),esc(s.byName),s.pay,money(s.total)]))}

/* Expense monitoring: period totals, trend, category shares and monthly budgets with warnings */
let xp='month';
const ed=e=>{const t=new Date(e.date+'T00:00:00');return isNaN(t)?new Date(0):t},inP=(e,r)=>{const t=ed(e);return t>=r[0]&&t<r[1]};
function xr(p){const n=new Date(),Y=n.getFullYear(),M=n.getMonth(),T=n.getDate();
 if(p=='month')return[new Date(Y,M,1),new Date(Y,M+1,1),new Date(Y,M-1,1),new Date(Y,M,1)];
 if(p=='last')return[new Date(Y,M-1,1),new Date(Y,M,1),new Date(Y,M-2,1),new Date(Y,M-1,1)];
 if(p=='30')return[new Date(Y,M,T-29),new Date(Y,M,T+1),new Date(Y,M,T-59),new Date(Y,M,T-29)];
 if(p=='year')return[new Date(Y,0,1),new Date(Y+1,0,1),new Date(Y-1,0,1),new Date(Y,0,1)];
 return[new Date(0),new Date(8.64e15),null,null]}
function bstat(){const d=D(),r=xr('month'),sp=Object.fromEntries(grp(d.expenses.filter(e=>inP(e,r)),e=>e.cat||'Other',e=>+e.amount||0));
 return(d.budgets||[]).map(b=>{const spent=sp[b.cat]||0,pct=spent/b.limit*100;return{cat:b.cat,limit:b.limit,spent,pct,st:pct>=100?'over':pct>=80?'warn':'ok'}}).sort((a,b)=>b.pct-a.pct)}
function exmon(){mount('#pre','t-exmon');const d=D(),r=xr(xp),all=d.expenses,cur=all.filter(e=>inP(e,r)),tot=sum(cur,'amount'),n=new Date();$('#xp').value=xp;
 const st=xp=='all'&&all.length?new Date(Math.min(...all.map(e=>+ed(e)))):r[0],days=Math.max(1,Math.ceil((Math.min(+r[1],+new Date(n.getFullYear(),n.getMonth(),n.getDate()+1))-st)/864e5)),net=sum(d.sales.filter(s=>s.t>=r[0]&&s.t<r[1]),'net');
 let cmp='';if(r[2]){const pt=sum(all.filter(e=>{const t=ed(e);return t>=r[2]&&t<r[3]}),'amount');cmp=pt?`${tot>=pt?'▲':'▼'} ${Math.abs((tot-pt)/pt*100).toFixed(0)}% vs previous period`:'No spending in the previous period'}
 const cats=grp(cur,e=>e.cat||'Other',e=>+e.amount||0),top=cats[0];
 fill({x_total:money(tot),x_cmp:cmp,x_avg:money(tot/days),x_pct:net>0?(tot/net*100).toFixed(1)+'%':'—',x_top:top?top[0]:'—',x_topv:top?money(top[1]):''},$('#pre'));
 $('#xc').innerHTML=cats.map(([c,v])=>`<div class="pr"><div class="ln"><span>${esc(c)}</span><span>${money(v)} · ${(v/tot*100).toFixed(0)}%</span></div><div class="pb"><i style="width:${v/tot*100}%"></i></div></div>`).join('');
 const bs=bstat();$('#xb').innerHTML=bs.map(b=>`<div class="pr"><div class="ln"><span>${esc(b.cat)} ${b.st=='over'?'<span class="tag lo">Over budget</span>':b.st=='warn'?'<span class="tag wn">Near limit</span>':''}</span><span>${money(b.spent)} / ${money(b.limit)}</span></div><div class="pb ${b.st}"><i style="width:${Math.min(100,b.pct)}%"></i></div></div>`).join('');
 const ov=bs.filter(b=>b.st=='over'),wn=bs.filter(b=>b.st=='warn'),al=$('#xal');
 if(ov.length||wn.length){al.hidden=false;al.classList.toggle('wn',!ov.length);al.textContent=ov.length?`Over budget this month: ${ov.map(b=>b.cat).join(', ')}.`+(wn.length?` Near the limit: ${wn.map(b=>b.cat).join(', ')}.`:''):`Near the monthly limit: ${wn.map(b=>b.cat).join(', ')}.`}
 const ms=[...Array(6)].map((_,i)=>{const a=new Date(n.getFullYear(),n.getMonth()-5+i,1),z=new Date(a.getFullYear(),a.getMonth()+1,1);return[a.toLocaleDateString('en-US',{month:'short'}),sum(all.filter(e=>inP(e,[a,z])),'amount')]}),mx=Math.max(1,...ms.map(x=>x[1]));
 $('#xt').innerHTML=ms.map(x=>`<div title="${money(x[1])}"><span style="height:${x[1]/mx*85}%"></span>${x[0]}</div>`).join('')}
A.bd=()=>{modal('t-budget');const d=D(),bu=d.budgets||[],cats=[...new Set([...ECAT,...d.expenses.map(e=>e.cat||'Other'),...bu.map(b=>b.cat)])];
 $('#bf').innerHTML=cats.map(c=>`<label>${esc(c)}</label><input type="number" min="0" step="0.01" data-c="${esc(c)}" value="${(bu.find(b=>b.cat==c)||{}).limit||''}">`).join('')};
A.bs=()=>{const d=D(),old=d.budgets||[];d.budgets=[...document.querySelectorAll('#bf [data-c]')].filter(i=>+i.value>0).map(i=>({id:(old.find(b=>b.cat==i.dataset.c)||{}).id||uid(),cat:i.dataset.c,limit:+i.value}));log('Updated expense budgets');save();A.x();shell()};

/* Reports and daily cash reconciliation */
function rep(){mount('#v','t-reports');const d=D(),sl=d.sales,net=sum(sl,'net'),cg=sum(sl,'cogs'),ex=sum(d.expenses,'amount'),T=new Date().toDateString(),cash=sum(sl.filter(s=>s.pay=='Cash'&&new Date(s.t).toDateString()==T),'total'),G=(a,k,v)=>grp(a,k,v).slice(0,8).map(r=>[esc(r[0]),money(r[1])]);
 fill({net:money(net),cogs:money(cg),gross:money(net-cg),ex:money(ex),profit:money(net-cg-ex),invv:money(d.products.reduce((a,p)=>a+p.stock*p.cost,0)),cash:money(cash)},$('#v'));
 rws('top',G(sl.flatMap(s=>s.items),i=>i.name,i=>i.price*i.qty));rws('pay',G(sl,s=>s.pay,s=>s.total));rws('cat',G(d.expenses,e=>e.cat||'Other',e=>e.amount));$('[data-a=rc]').dataset.i=cash}
const diff=()=>{const e=+$('[data-a=rc]').dataset.i,x=(+$('#cc').value)-e;return $('#cc').value===''?'':Math.abs(x)<.005?'Balanced':x>0?'Over by '+money(x):'Short by '+money(-x)};
A.rc=t=>{const r=diff();if(!r)return;log(`Cash reconciliation: counted ${money($('#cc').value)}, expected ${money(t.dataset.i)} (${r})`);save();$('#rr').textContent=r+' · saved to the audit log'};

/* Business settings: tax, discount, currency, receipt footer */
function sets(){mount('#v','t-settings');const b=BZ(),o={sn:b.name,sr:b.cur,stx:b.tax,sd:b.disc,sf:b.foot};$('#sc').innerHTML=$('#rc').innerHTML;const custom=![...$('#rc').options].some(o=>o.value==b.type);$('#sc').value=custom?'Other':b.type;$('#sox').hidden=$('#sc').value!='Other';$('#sot').value=custom?b.type:'';for(const k in o)$('#'+k).value=o[k]}
A.ss=()=>{const b=BZ();Object.assign(b,{name:$('#sn').value.trim()||b.name,type:$('#sc').value=='Other'?($('#sot').value.trim()||'Other'):$('#sc').value,cur:$('#sr').value||'₱',tax:+$('#stx').value||0,disc:+$('#sd').value||0,foot:$('#sf').value});log('Updated business settings');save();shell();$('#okm').hidden=false};

/* App shell: sidebar, header, navigation, theme, sign out */
const V={dashboard:dash,pos,reports:rep,settings:sets};
const links=()=>[...document.querySelectorAll('.sb nav a')];
function shell(){$('#auth').hidden=true;$('#app').hidden=false;links().forEach(a=>a.hidden=!can(a.dataset.i));if(!can(view))view=links().find(a=>!a.hidden).dataset.i;
 $('#bn').textContent=BZ().name;$('#bav').textContent=BZ().name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'A';$('#bt').textContent=BZ().type;$('#who').textContent=U().name+' · '+U().role;const low=lowStock().length;$('#lowb').hidden=!low;$('#lowb').textContent=low;const ob=bstat().filter(b=>b.st=='over').length;$('#exb').hidden=!ob;$('#exb').textContent=ob;show()}
function show(){links().forEach(a=>a.classList.toggle('on',a.dataset.i==view));$('#ttl').textContent=$(`.sb nav a[data-i=${view}] span`).textContent;(V[view]||(()=>mod(view)))()}
const fx=()=>{const v=$('#v');v.classList.remove('fx');void v.offsetWidth;v.classList.add('fx')};
A.nav=t=>{if(t.dataset.i==view)return;view=t.dataset.i;show();fx()};
A.th=()=>{const r=document.documentElement,c=r.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');r.dataset.theme=c=='dark'?'light':'dark'};
const sbar=c=>{$('#app').classList.toggle('c',c);const b=$('.tg');b.setAttribute('aria-expanded',String(!c));b.setAttribute('aria-label',c?'Expand sidebar':'Collapse sidebar');try{localStorage.setItem('auditrack_sb',c?'1':'0')}catch(e){}};
A.tg=()=>sbar(!$('#app').classList.contains('c'));
A.so=()=>{modal('t-logout');fill({biz:BZ().name},$('#md'))};
let tmr;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;t.classList.remove('in');void t.offsetWidth;t.classList.add('in');clearTimeout(tmr);tmr=setTimeout(()=>{t.hidden=true},3200)};
A.so2=async t=>{t.disabled=true;log('Signed out');clearTimeout(tm);await push();while(busy)await new Promise(r=>setTimeout(r,50));if(dirty){t.disabled=false;return toast('Could not save your latest changes. Check your connection, then try again.')}
 await api('POST','/api/logout');setTok('');S=null;DB=null;cart=[];auth();toast('You have been signed out successfully.')};
function start(){view='dashboard';shell();fx()}

/* Sign in and business registration */
function auth(){$('#app').hidden=true;$('#auth').hidden=false;$('#md').innerHTML='';document.querySelectorAll('#auth input:not([type=checkbox])').forEach(i=>i.value='');document.querySelectorAll('#auth .err').forEach(e=>e.textContent='');A.tab($('.tabs button'))}
A.tab=t=>{const up=t.dataset.i=='up';$('#auth').classList.toggle('up',up);document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b==t));['fup','hup'].forEach(i=>$('#'+i).hidden=!up);['fin','hin'].forEach(i=>$('#'+i).hidden=up)};
A.li=async t=>{const er=$('#fin .err');t.disabled=true;const r=await api('POST','/api/login',{email:$('#le').value.trim(),password:$('#lp').value});t.disabled=false;
 if(!r.ok)return er.textContent=r.error||'Email or password is incorrect.';boot(r);log('Signed in');save();start()};
A.rg=async t=>{const v=id=>$('#'+id).value.trim(),e=v('re').toLowerCase(),er=$('#fup .err');if(!v('rk')||!v('rn')||!v('ro')||!e)return er.textContent='Fill in every field, including your license key.';
 if(v('rp').length<6)return er.textContent='Password needs at least 6 characters.';
 const typ=v('rc')=='Other'?v('rot'):v('rc');if(!typ)return er.textContent='Please specify your business type.';
 const d={products:[],recipes:[],suppliers:[],po:[],expenses:[],customers:[],sales:[],moves:[],logs:[],n:0};
 t.disabled=true;const r=await api('POST','/api/register',{key:v('rk'),name:v('rn'),type:typ,owner:v('ro'),email:e,password:v('rp'),biz:{cur:'₱',tax:12,disc:0,foot:'Thank you for your purchase!'},data:d});t.disabled=false;
 if(!r.ok)return er.textContent=r.error||'Could not create the account.';boot(r);log('Registered business');save();start()};

/* Event listeners and app start */
document.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(t&&A[t.dataset.a])A[t.dataset.a](t,e)});
document.addEventListener('input',e=>{const i=e.target,id=i.id;if(id=='q'){qs=i.value.toLowerCase();grid()}else if(id=='dc'){dpct=Math.min(100,Math.max(0,+i.value||0));tt()}else if(id=='ct')tt();else if(id=='cu')cu=i.value;else if(id=='rc')$('#rox').hidden=i.value!='Other';else if(id=='sc')$('#sox').hidden=i.value!='Other';else if(id=='xp'){xp=i.value;show()}else if(id=='cc')$('#rr').textContent=diff();
 else if(id=='sq'){const s=i.value.toLowerCase();document.querySelectorAll('#v tbody tr').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(s))}});
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&$('#md .ov'))return A.x();if(e.key!='Enter')return;if(e.target.id=='q'){const c=e.target.value.trim(),p=D().products.find(p=>p.barcode&&p.barcode==c);if(p&&av(p,qty(p.id)+1)){A.pa({dataset:{i:p.id}});e.target.value='';qs='';grid()}}else if(e.target.closest('.fm'))$('.fm section:not([hidden]) .p').click()});
try{if(localStorage.getItem('auditrack_sb')=='1')sbar(true)}catch(e){}
(async()=>{if(!tok())return auth();const r=await api('GET','/api/me');if(r.ok){boot(r);start()}else{if(r.s==401||r.s==403)setTok('');auth()}})();
