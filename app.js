const $=s=>document.querySelector(s);
const db=supabase.createClient(CONFIG.url,CONFIG.key);
const PAGES=['Dashboard','Products','Purchase','Sale','Stock','Suppliers','Reports','Logout'];
let D={},page='Dashboard',rep='Current stock';
const say=t=>$('#msg').textContent=t||'';
const must=r=>{if(r.error)throw r.error;return r.data};
async function all(t){let out=[];for(let i=0;;i+=1000){const d=must(await db.from(t).select('*').order('id').range(i,i+999));out.push(...d);if(d.length<1000)return out}}
async function load(){const [p,s,b,m]=await Promise.all(['products','suppliers','batches','movements'].map(all));D={p,s,b,m};render()}
const field=(n,label,type='text',extra='required')=>`<label>${label}<input name="${n}" type="${type}" ${extra}></label>`;
const select=(n,label,rows,req='required')=>`<label>${label}<select name="${n}" ${req}><option value="">Choose</option>${rows.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label>`;
const form=(id,body,btn)=>`<form id="${id}">${body}<button>${btn}</button></form>`;
const table=(head,rows)=>rows.length?`<div class="wrap"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>c&&c.html?`<td>${c.html}</td>`:`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`:'<p>Nothing to show yet.</p>';
const badge=s=>({html:`<span class="${s}">${s}</span>`});
const pname=id=>D.p.find(p=>p.id===id)?.name||'';
const sname=id=>D.s.find(s=>s.id===id)?.name||'';
const active=()=>D.p.filter(p=>p.active);
const low=()=>active().map(p=>[p,sellable(p.id,D.b)]).filter(([p,q])=>q<=p.min_stock);
const expiring=()=>D.b.filter(b=>b.qty&&expiryStatus(b.expiry)!=='OK').sort((a,b)=>a.expiry.localeCompare(b.expiry));
const lowTable=()=>table(['Product','Sellable','Minimum','Status'],low().map(([p,q])=>[p.name,q,p.min_stock,badge(stockStatus(q,p.min_stock))]));
const expTable=()=>table(['Product','Batch','Qty','Expiry','Status','Action'],expiring().map(b=>[pname(b.product_id),b.batch_no,b.qty,b.expiry,badge(expiryStatus(b.expiry)),expiryStatus(b.expiry)==='Expired'?'Remove from shelf':'Sell this first']));
const day=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
function report(from,to,cat){
 const inCat=id=>!cat||D.p.find(p=>p.id===id)?.category===cat, inDate=d=>(!from||d>=from)&&(!to||d<=to);
 const batch=id=>D.b.find(b=>b.id===id);
 if(rep==='Current stock')return [['Product','Category','Sellable'],active().filter(p=>inCat(p.id)).map(p=>[p.name,p.category,sellable(p.id,D.b)])];
 if(rep==='Expiry (30 days and expired)')return [['Product','Batch','Qty','Expiry'],expiring().filter(b=>inCat(b.product_id)&&inDate(b.expiry)).map(b=>[pname(b.product_id),b.batch_no,b.qty,b.expiry])];
 if(rep==='Purchases')return [['Date','Product','Supplier','Batch','Qty','Cost each'],D.b.filter(b=>inCat(b.product_id)&&inDate(b.bought_on)).map(b=>[b.bought_on,pname(b.product_id),sname(b.supplier_id),b.batch_no,b.bought,b.cost])];
 return [['Date','Type','Product','Batch','Qty','Amount'],D.m.filter(m=>(rep!=='Sales'||m.kind==='sale')&&inCat(batch(m.batch_id)?.product_id)&&inDate(day(m.at))).map(m=>[day(m.at),m.kind,pname(batch(m.batch_id)?.product_id),batch(m.batch_id)?.batch_no,m.qty,m.amount])];
}
const views={
 Dashboard:()=>`<div class="tags">${[['Products',active().length],['Low or out',low().length],['Expiring in 30 days',expiring().filter(b=>expiryStatus(b.expiry)!=='Expired').length],['Expired batches',expiring().filter(b=>expiryStatus(b.expiry)==='Expired').length],["Today's sales ₹",D.m.filter(m=>m.kind==='sale'&&day(m.at)===today()).reduce((s,m)=>s+Number(m.amount),0).toFixed(2)]].map(([l,n])=>`<div class="tag">${l}<strong>${n}</strong></div>`).join('')}</div><h2>Needs reorder</h2>${lowTable()}<h2>Expiry attention</h2>${expTable()}`,
 Products:()=>form('product',field('name','Name')+field('category','Category')+field('brand','Brand','text','')+field('unit','Unit')+field('price','Selling price','number','required min="0" step="0.01"')+field('min_stock','Minimum stock','number','required min="0"')+'<input name="id" type="hidden">','Save product')+field('q','Search products','search','')+table(['Name','Category','Price','Minimum',''],active().map(p=>[p.name,p.category,p.price,p.min_stock,{html:`<button data-edit="${p.id}">Edit</button> <button data-off="${p.id}">Deactivate</button>`}])),
 Purchase:()=>form('purchase',select('p_product','Product',active())+select('p_supplier','Supplier',D.s,'')+field('p_batch','Batch number')+field('p_expiry','Expiry (blank if none)','date','')+field('p_qty','Quantity','number','required min="1"')+field('p_cost','Cost each','number','required min="0" step="0.01"'),'Save purchase'),
 Sale:()=>form('sale',select('p_product','Product',active())+field('p_qty','Quantity','number','required min="1"'),'Save sale')+'<p>The earliest-expiring batch is sold first. Expired stock is blocked.</p>',
 Stock:()=>form('remove',select('p_batch','Batch',D.b.filter(b=>b.qty).map(b=>({id:b.id,name:`${pname(b.product_id)} / ${b.batch_no} (${b.qty})`})))+field('p_qty','Quantity','number','required min="1"')+`<label>Reason<select name="p_reason"><option>expired</option><option>damaged</option><option>returned to supplier</option><option>count correction</option></select></label>`,'Remove stock')+table(['Product','Batch','Qty','Expiry','Status'],D.b.filter(b=>b.qty).map(b=>[pname(b.product_id),b.batch_no,b.qty,b.expiry||'None',badge(expiryStatus(b.expiry))])),
 Suppliers:()=>form('supplier',field('name','Supplier name')+field('phone','Phone','tel',''),'Save supplier')+table(['Name','Phone'],D.s.map(s=>[s.name,s.phone])),
 Reports:()=>form('report',`<label>Report<select name="rep">${['Current stock','Expiry (30 days and expired)','Purchases','Sales','Stock movement'].map(r=>`<option ${r===rep?'selected':''}>${r}</option>`).join('')}</select></label>`+field('from','From','date','')+field('to','To','date','')+select('cat','Category',[...new Set(D.p.map(p=>p.category))].map(c=>({id:esc(c),name:c})),''),'Show report')+'<button id="csv">Download CSV</button> <button id="print">Print or save PDF</button><div id="out"></div>'
};
let last=[[],[]];
function showReport(f={}){last=report(f.from,f.to,f.cat);$('#out').innerHTML=`<h2>${esc(rep)}</h2>`+table(...last)}
function render(){$('#nav').hidden=false;$('#nav').innerHTML=PAGES.map(n=>`<button class="${n===page?'on':''}" data-page="${n}">${n}</button>`).join('');$('#app').innerHTML=views[page]();if(page==='Reports')showReport()}
function login(){$('#nav').hidden=true;$('#app').innerHTML=form('auth',field('email','Email','email')+field('password','Password','password','required minlength="8"'),'Log in')+'<button data-auth="signup">Create account</button> <button data-auth="reset">Forgot password</button>'}
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,fid=f.getAttribute('id'),v=Object.fromEntries(new FormData(f)),btn=f.querySelector('button');
 for(const k in v)if(typeof v[k]==='string'&&k!=='password')v[k]=v[k].trim()||null;
 if(fid==='report'){rep=v.rep;return showReport(v)}
 btn.disabled=true;say('');
 try{
  if(fid==='auth'){must(await db.auth.signInWithPassword(v));await load()}
  else{
   if(fid==='product'){const {id,...row}=v;row.brand=row.brand||'';must(id?await db.from('products').update(row).eq('id',id):await db.from('products').insert(row))}
   else if(fid==='supplier')must(await db.from('suppliers').insert(v));
   else must(await db.rpc({purchase:'add_purchase',sale:'sell',remove:'remove_stock'}[fid],v));
   await load();say('Saved')
  }
 }catch(err){say(err.message)}finally{btn.disabled=false}});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
 try{
  if(d.page==='Logout'){await db.auth.signOut();D={};say('');login()}
  else if(d.page){page=d.page;say('');render()}
  else if(d.edit){const p=D.p.find(x=>x.id==d.edit),f=$('#product');for(const k of ['id','name','category','brand','unit','price','min_stock'])f.elements[k].value=p[k];f.scrollIntoView()}
  else if(d.off&&confirm('Deactivate this product?')){must(await db.from('products').update({active:false}).eq('id',d.off));await load()}
  else if(d.auth){const f=$('#auth'),email=f.email.value;
   if(d.auth==='signup'){if(!f.reportValidity())return;must(await db.auth.signUp({email,password:f.password.value}));say('Check your email to confirm, then log in.')}
   else{if(!email)return say('Enter your email first.');must(await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin}));say('Reset link sent.')}}
  else if(t.id==='print')print();
  else if(t.id==='csv'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+[last[0],...last[1]].map(r=>r.map(csvCell).join(',')).join('\n')],{type:'text/csv'}));a.download='report.csv';a.click()}
 }catch(err){say(err.message)}});
document.addEventListener('input',e=>{if(e.target.name==='q')document.querySelectorAll('table tr').forEach((r,i)=>r.hidden=i>0&&!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
db.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY')setTimeout(async()=>{const password=prompt('New password (8+ characters)');if(password){const {error}=await db.auth.updateUser({password});say(error?error.message:'Password changed')}})});
db.auth.getSession().then(({data})=>data.session?load():login()).catch(e=>say(e.message));
