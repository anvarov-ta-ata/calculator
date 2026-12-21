// ATA engineering core. SI except where the unit is explicit.
globalThis.ATAUnits=(()=>{
  const g=9.80665,ATM=101325,BBL=0.158987294928,R=8.314462618;
  function number(x){
    if(typeof x==='number')return Number.isFinite(x)?x:NaN;
    if(typeof x!=='string')return NaN;
    const t=x.trim().replace(',','.');
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t)&&Number.isFinite(+t)?+t:NaN;
  }
  const factor={Pa:1,MPa:1e6,atm:ATM,bar:1e5,kgf:98066.5};
  function pressure(x,from,to,mode,target,ambient){
    if(![mode,target].every(m=>['abs','gauge'].includes(m)))return NaN;
    const pa=number(x)*factor[from],ref=number(ambient);
    if(!Number.isFinite(pa)||!Number.isFinite(factor[to])||!(ref>0))return NaN;
    const abs=mode==='abs'?pa:pa+ref;
    return abs<0?NaN:(target==='abs'?abs:abs-ref)/factor[to];
  }
  function tap(list,required){
    const values=list.split(/[;\s]+/).filter(Boolean).map(number);
    if(!values.length||!values.every(x=>x>0)||!(required>0))return NaN;
    return values.sort((a,b)=>a-b).find(x=>x>=required)??null;
  }
  function key(x){return JSON.stringify([x.field||x.mest,x.kp,x.skv].map(v=>String(v??'').trim()))}
  function stamp(x){
    const parts=String(x.date||'').split('.');
    const date=parts.length===3?parts.reverse().join('-'):x.date;
    const ms=Date.parse(date+'T'+(x.time||'00:00'));
    return Number.isFinite(ms)?ms:Number(x.id)||0;
  }
  function journal(entries,well){
    if(!String(well.skv||'').trim()&&!(well.field||well.kp))return [];
    const candidates=entries.filter(x=>['field','kp','skv'].every(k=>!well[k]||String(well[k]).trim()===String(x[k]??(k==='field'?x.mest:'')).trim()));
    if(!candidates.length||new Set(candidates.map(key)).size!==1)return [];
    return candidates.sort((a,b)=>stamp(b)-stamp(a)||Number(b.id)-Number(a.id));
  }
  return Object.freeze({g,ATM,BBL,R,number,pressure,tap,key,journal});
})();
