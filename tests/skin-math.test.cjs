const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/skin-math.js');
const p = M.base;
test('unrestricted one, any, all and intermediate k match coupon collector', () => {
  for(let n=1;n<=9;n++) {
    const ps=Array(n).fill(p);
    for(let k=1;k<=n;k++) {
      const m=M.model(ps,mask=>M.count(mask)>=k);
      const expected=Array.from({length:k},(_,i)=>1/((n-i)*p)).reduce((a,b)=>a+b,0);
      assert(Math.abs(m.mean-expected)<1e-7);
      for(const q of [.5,.75,.9]) {
        const t=m.quantile(q);assert(m.cdf(t)>=q && m.cdf(t-1)<q);
      }
    }
  }
});
test('stat thresholds follow bot rounding model and OR semantics',()=>{
  assert.equal(M.probability(null,null),p);
  assert.equal(M.probability(1,null),p/2);
  assert.equal(M.probability(1,1),p);
  assert(Math.abs(M.probability(12,null)-p*.05/22)<1e-16);
  assert(M.probability(8,9)>M.probability(8,null));
});
test('mixed probabilities: independent direct mask DP agrees with analytic CDF',()=>{
 const ps=[p,p/2,p/11,p/4], goals=[m=>M.count(m)>=2,m=>(m&3)===3||(m&12)===12,m=>m===15];
 for(const goal of goals){
   const model=M.model(ps,goal);let dist=Array(16).fill(0);dist[0]=1;
   for(let t=1;t<=1500;t++){
     const next=Array(16).fill(0);
     for(let m=0;m<16;m++){
       let leave=0;ps.forEach((v,i)=>{if(!(m&(1<<i))){leave+=v;next[m|(1<<i)]+=dist[m]*v;}});
       next[m]+=dist[m]*(1-leave);
     }
     dist=next;
     if(t%100===0){const exact=dist.reduce((s,v,m)=>s+(goal(m)?v:0),0);assert(Math.abs(exact-model.cdf(t))<1e-10);}
   }
 }
});
test('owned targets reduce collection cost, completed goals cost zero',()=>{
 const m=M.model([0,0,p],m=>m===7,3);assert(Math.abs(m.mean-2304)<1e-8);
 const done=M.model([0,0,0],m=>m===7,7);assert.equal(done.mean,0);assert.equal(done.quantile(.9),0);assert.equal(done.cdf(0),1);
});
