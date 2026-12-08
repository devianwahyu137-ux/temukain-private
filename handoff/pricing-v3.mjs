// Reference domain logic, NOT a replacement for the user's application.
export const prices = Object.freeze({BR:120000,BP:120000,BX:120000,LG:110000,H:80000,K:80000,BM:70000,BE:60000});
export const BUNDLE=Object.freeze({price:230000, maxLandedCost:80000, category:['BR','BP']});
const money=(n)=>Number.isSafeInteger(n)&&n>=0;
function requireThat(ok,msg){if(!ok)throw new Error(msg)}
export function candidate(item){return BUNDLE.category.includes(item.group)&&money(item.hpp)&&item.hpp>0&&item.hpp<=BUNDLE.maxLandedCost&&item.status==='Ready';}
export function quoteCart(items,{pairs=[],issueVoucher=false,manualDiscount=0,redeemVoucher=false}={}){
 requireThat(Array.isArray(items)&&items.length>0,'Cart kosong');
 requireThat(manualDiscount===0&&!redeemVoucher,'Diskon manual/redeem belum diotorisasi pada POS kain V3');
 const seen=new Set();const rows=items.map(x=>{requireThat(typeof x.sku==='string'&&x.sku.length&&!seen.has(x.sku),'SKU duplikat/tidak valid');seen.add(x.sku);requireThat(x.status==='Ready','SKU tidak Ready');requireThat(money(x.hpp)&&x.hpp>0&&money(x.price)&&x.price===prices[x.group]&&x.price>=x.hpp,'Harga/HPP/kategori perlu ditinjau');return {...x,discount:0,net:x.price};});
 requireThat(Array.isArray(pairs),'Pasangan promo invalid');requireThat(!(pairs.length&&issueVoucher),'Bundling tidak boleh dengan voucher');
 const map=new Map(rows.map(x=>[x.sku,x])),used=new Set();
 for(const pair of pairs){requireThat(Array.isArray(pair)&&pair.length===2,'Promo perlu dua kain');for(const sku of pair){const x=map.get(sku);requireThat(x&&!used.has(sku)&&x.bundleEligible===true&&candidate(x)&&x.price===120000,'SKU tidak memenuhi promo / dipakai ulang');used.add(sku);x.discount=5000;x.net=115000;}}
 const total=rows.reduce((s,r)=>s+r.net,0),hpp=rows.reduce((s,r)=>s+r.hpp,0);
 return {rows,total,hpp,gross:total-hpp,discount:rows.reduce((s,r)=>s+r.discount,0),voucherRequested:issueVoucher};
}
// Preview migration only; operator must approve and commit transactionally.
export function previewMigration(items){return items.filter(x=>['Ready','Reserved'].includes(x.status)).map(x=>({sku:x.sku,group:x.group,status:x.status,oldPrice:x.price,oldMinimum:x.minimum,newPrice:prices[x.group]??null,proposedMinimum:prices[x.group]??null,candidate:candidate(x),needsReview:!prices[x.group]||!money(x.hpp)||x.hpp<=0||prices[x.group]<x.hpp||x.status==='Reserved'}));}
