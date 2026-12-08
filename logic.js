const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const daysLeft=(exp,now=today())=>exp?Math.round((Date.parse(exp)-Date.parse(now))/864e5):null;
function expiryStatus(exp,now){const d=daysLeft(exp,now);return d===null?'OK':d<0?'Expired':d===0?'Today':d<=30?'Soon':'OK'}
const sellable=(pid,batches,now)=>batches.filter(b=>b.product_id===pid&&expiryStatus(b.expiry,now)!=='Expired').reduce((s,b)=>s+b.qty,0);
const stockStatus=(q,min)=>q===0?'Out':q<=min?'Low':'OK';
const csvCell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
if(typeof module!=='undefined')module.exports={daysLeft,expiryStatus,sellable,stockStatus,csvCell,esc};
