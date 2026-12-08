const a=require('assert'),L=require('./logic.js'),n='2026-12-08';
a.equal(L.expiryStatus('2026-12-07',n),'Expired');a.equal(L.expiryStatus(n,n),'Today');
a.equal(L.expiryStatus('2027-01-07',n),'Soon');a.equal(L.expiryStatus('2027-01-08',n),'OK');a.equal(L.expiryStatus(null,n),'OK');
a.equal(L.sellable(1,[{product_id:1,qty:5,expiry:'2026-12-01'},{product_id:1,qty:7,expiry:null}],n),7);
a.equal(L.stockStatus(10,10),'Low');a.equal(L.stockStatus(0,5),'Out');
a.equal(L.csvCell('=1+1'),'"\'=1+1"');a.equal(L.esc('<b>'),'&#60;b&#62;');
console.log('All logic tests passed');
