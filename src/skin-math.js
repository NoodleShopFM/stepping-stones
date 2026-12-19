/* Exact discrete-token collection model. Stat model from the Discord bot:
 * 1/256 win, 1/9 skin, equal HP/damage, uniform raw [1,12], 3 significant digits.
 * No independence approximation between skin types within a token. */
(function (root) {
  'use strict';
  const base = 1 / 2304;
  const values = [...Array.from({length:900}, (_,i)=>(100+i)/100),
    ...Array.from({length:21}, (_,i)=>(100+i)/10)];
  function tail(x) {
    if (!Number.isFinite(x) || x < 1 || x > 12) throw new RangeError('Thresholds must be between 1 and 12%.');
    const j = values.findIndex(v => v >= x - 1e-12);
    return j === 0 ? 1 : (12 - (values[j-1]+values[j])/2)/11;
  }
  function probability(damage, hp) {
    if (damage == null && hp == null) return base;
    return base * ((damage == null ? 0 : tail(damage)/2) + (hp == null ? 0 : tail(hp)/2));
  }
  const count = m => {let n=0; while(m){m &= m-1;n++;}return n;};
  function model(probabilities, goal, owned=0) {
    if (probabilities.length > 9 || probabilities.some(p => !Number.isFinite(p)||p<0||p>base)) throw new RangeError('Invalid probabilities.');
    const bits=[], ps=[];
    probabilities.forEach((p,i)=>{if(p>0 && !(owned & (1<<i))){bits.push(1<<i);ps.push(p);}});
    const n=ps.length, size=1<<n, full=size-1, original=new Int32Array(size), sums=new Float64Array(size);
    for(let m=1;m<size;m++){
      const b=m&-m, i=31-Math.clz32(b);
      original[m]=original[m^b]|bits[i];sums[m]=sums[m^b]+ps[i];
    }
    const done=m=>goal(original[m]|owned);
    if(!done(full)) throw new Error('The selected goal cannot be reached.');
    // Positive backward expectation recurrence, avoiding alternating sums.
    const means=new Float64Array(size);
    for(let m=full;m>=0;m--){
      if(done(m))continue;
      const missing=full^m;let v=1;
      for(let b=missing;b;b&=b-1){const bit=b&-b;v+=ps[31-Math.clz32(bit)]*means[m|bit];}
      means[m]=v/sums[missing];
    }
    // Möbius transform of goal indicator on the missing-skin mask.
    // P(all skins in subset S still missing at t) = (1-sum(p_S))^t.
    const c=Array.from({length:size},(_,m)=>Number(done(full^m)));
    for(let b=1;b<size;b*=2)for(let m=0;m<size;m++)if(m&b)c[m]-=c[m^b];
    const terms=c.map((v,m)=>({v,log:Math.log1p(-sums[m])})).filter(x=>x.v!==0);
    const min=Array.from({length:size},(_,m)=>done(m)?count(m):Infinity).reduce((a,b)=>Math.min(a,b),Infinity);
    function cdf(t){
      if(!Number.isSafeInteger(t)||t<0)throw new RangeError('Token budget must be a nonnegative integer.');
      if(done(0))return 1;
      if(t<min)return 0;
      // Compensated summation; expm1 avoids loss when t*p is tiny.
      let sum=0, correction=0;
      for(const {v,log} of terms){
        const y=v*(Math.abs(t*log)<0.5?Math.expm1(t*log)+1:Math.exp(t*log))-correction;
        const next=sum+y;correction=(next-sum)-y;sum=next;
      }
      return Math.max(0,Math.min(1,sum));
    }
    function quantile(q){
      if(!(q>0&&q<1))throw new RangeError('Invalid quantile.');
      if(done(0))return 0;
      let lo=0,hi=1;
      while(cdf(hi)<q){lo=hi;hi*=2;if(!Number.isSafeInteger(hi))throw new RangeError('Budget exceeds safe range.');}
      while(hi-lo>1){const mid=lo+Math.floor((hi-lo)/2);if(cdf(mid)>=q)hi=mid;else lo=mid;}
      return hi;
    }
    return {mean:means[0],cdf,quantile};
  }
  const api={base,tail,probability,model,count};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SkinMath=api;
})(typeof window!=='undefined'?window:globalThis);
