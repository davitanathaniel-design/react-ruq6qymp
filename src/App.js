import React from 'react';
import { useState, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, Cell, ReferenceLine
} from "recharts";

const T = {
  bg:"#F4F6F8", surface:"#FFFFFF", card:"#EEF1F5", border:"#D1D9E0", border2:"#B8C4CE",
  gold:"#1A3C6E", goldL:"#2A5298", goldDim:"#8FA8C8",
  green:"#1A7A4A", greenDim:"#C8EDD8", red:"#C0392B", redDim:"#F5C6C2",
  blue:"#2A5298", blueDim:"#D0DCF0", text:"#1A2332", textSub:"#4A5568", textDim:"#9AA5B1",
};
const euro = (n,d=0)=>new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR",maximumFractionDigits:d}).format(n||0);
const pct  = (n,d=1)=>`${((n||0)*100).toFixed(d)}%`;
const fmt  = (n)=>Math.abs(n)>=1e6?`€${(n/1e6).toFixed(2)}M`:Math.abs(n)>=1e3?`€${(n/1e3).toFixed(0)}K`:`€${(n||0).toFixed(0)}`;

const DEFAULT = {
  projectName:"Via Giustiniano", client:"", scenario:"BTS", date:"2026-03-04",
  slp:270, gla:270, nApartments:3, nBoxCoperti:37, nSlotScoperti:3, nCantine:30, nRetail:2,
  floors:[
    {label:"Piano T", sqm:0,   k:0.80, enabled:false},
    {label:"Piano 1", sqm:270, k:0.85, enabled:true},
    {label:"Piano 2", sqm:0,   k:0.90, enabled:false},
    {label:"Piano 3", sqm:0,   k:0.95, enabled:false},
    {label:"Attico",  sqm:0,   k:1.10, enabled:false},
  ],
  basePriceMq:10500,
  prezzoBoxCoperto:50000, prezzoSlotScoperto:20000, prezzoCantina:10000, prezzoRetail:40000,
  passingRentAnno:100000,
  costoCostrMq:800, bonifica:0, demolizione:0,
  oneriUrb1:54000, oneriUrb2:21600, oneriUrb3:81000,
  contingenzePct:0.07, designPct:0.05, pmPct:0.03,
  marketing:150000, agencyFeePct:0.02, ffe:200000,
  imuCorrente:51502, assicurazioneMq:6,
  ltv:0.55, tassoInt:0.065, upfrontFeePct:0.01, discountRate:0.12,
  tStartCostr:2, tEndCostr:9, tStartVendite:4, tEndVendite:9,
};

function calcola(d) {
  const revApt = d.floors.reduce((a,f)=>a+(f.enabled&&f.sqm>0?d.basePriceMq*f.k*f.sqm:0),0);
  const revBox     = d.prezzoBoxCoperto*d.nBoxCoperti + d.prezzoSlotScoperto*d.nSlotScoperti;
  const revCantine = d.prezzoCantina*d.nCantine;
  const revRetail  = d.prezzoRetail*d.nRetail;
  const totalRev   = revApt+revBox+revCantine+revRetail;
  const hardCost   = d.costoCostrMq*d.gla+d.bonifica+d.demolizione;
  const oneri      = d.oneriUrb1+d.oneriUrb2+d.oneriUrb3;
  const contingenze= hardCost*d.contingenzePct;
  const design     = hardCost*d.designPct;
  const pm         = hardCost*d.pmPct;
  const agencyFee  = totalRev*d.agencyFeePct;
  const softCosts  = oneri+contingenze+design+pm+d.marketing+agencyFee+d.ffe;
  const totalCapex = hardCost+softCosts;
  const devMargin  = totalRev>0?(totalRev-totalCapex)/totalCapex:0;
  const N=12;
  const LABELS=["Q1'26","Q2'26","Q3'26","Q4'26","Q1'27","Q2'27","Q3'27","Q4'27","Q1'28","Q2'28","Q3'28","Q4'28"];
  const cfR=new Array(N).fill(0), cfC=new Array(N).fill(0), cfNRC=new Array(N).fill(0);
  cfR[0]+=d.passingRentAnno*0.25; cfR[1]+=d.passingRentAnno*0.125; cfR[2]+=d.passingRentAnno*0.05;
  const salesPct=[0,0,0,0,0.02,0.04,0.03,0.04,0.04,0.83,0,0];
  salesPct.forEach((p,t)=>{ cfR[t]+=(revApt+revBox+revCantine)*p; });
  cfR[8]+=revRetail*0.5; cfR[9]+=revRetail*0.5;
  const costrQ=Math.max(1,d.tEndCostr-d.tStartCostr+1);
  for(let t=d.tStartCostr;t<=Math.min(d.tEndCostr,N-1);t++) cfC[t]-=(hardCost+contingenze+pm)/costrQ;
  [0,2,4,6].forEach(t=>{cfC[t]-=oneri/4;});
  cfC[0]-=design*0.30; cfC[2]-=design*0.40; cfC[4]-=design*0.30;
  cfC[1]-=d.marketing*0.50; cfC[2]-=d.marketing*0.25; cfC[3]-=d.marketing*0.25;
  cfC[8]-=(agencyFee+d.ffe)*0.50; cfC[9]-=(agencyFee+d.ffe)*0.50;
  cfNRC[0]-=d.imuCorrente*0.25; cfNRC[1]-=d.imuCorrente*0.25;
  for(let t=d.tStartCostr;t<=Math.min(d.tEndCostr,N-1);t++) cfNRC[t]-=(d.imuCorrente*0.5)/costrQ;
  const assicTot=d.assicurazioneMq*d.gla;
  for(let t=0;t<=9;t++) cfNRC[t]-=assicTot/4;
  const cfNet=cfR.map((r,t)=>r+cfC[t]+cfNRC[t]);
  let cum=0; const cfCum=cfNet.map(v=>{cum+=v;return cum;});
  const noi=cfNet.reduce((a,b)=>a+b,0);
  const loanAmt=totalCapex*d.ltv, equity=totalCapex*(1-d.ltv);
  const upfrontFeeAmt=loanAmt*d.upfrontFeePct, qRate=d.tassoInt/4;
  let saldo=loanAmt;
  const cfInt=new Array(N).fill(0), cfPrinc=new Array(N).fill(0);
  for(let t=0;t<N;t++){
    cfInt[t]=-(saldo*qRate);
    if(t>=7&&cfR[t]>0&&saldo>0){ const r=Math.min(saldo,cfR[t]*0.9); cfPrinc[t]=-r; saldo=Math.max(0,saldo-r); }
  }
  const totInt=cfInt.reduce((a,b)=>a+b,0);
  function irr(cfs,g=0.03){
    let r=g;
    for(let i=0;i<2000;i++){
      let npv=0,dd=0;
      cfs.forEach((cf,t)=>{const p=Math.pow(1+r,t);npv+=cf/p;dd-=t*cf/(p*(1+r));});
      if(Math.abs(npv)<0.1||Math.abs(dd)<1e-12)break;
      r-=npv/dd; if(r<-0.99)r=-0.5; if(r>10)r=5;
    }
    return r;
  }
  const irrCFsU=[-totalCapex,...cfNet.slice(0,10)];
  const irrUnlev=Math.pow(1+irr(irrCFsU),4)-1;
  const cfLev=cfNet.map((v,t)=>v+cfInt[t]+cfPrinc[t]);
  cfLev[0]+=loanAmt-upfrontFeeAmt;
  const irrLev=Math.pow(1+irr([-equity-upfrontFeeAmt,...cfLev.slice(1,10)],0.04),4)-1;
  const dq=d.discountRate/4;
  const npv=irrCFsU.reduce((acc,cf,t)=>acc+cf/Math.pow(1+dq,t),0);
  const opinionOfValue=Math.max(0,(npv+totalCapex)*1.025/d.gla);
  const emUnlev=(totalCapex+noi)/totalCapex;
  const emLev=(equity+upfrontFeeAmt+noi+totInt)/(equity+upfrontFeeAmt);
  const paybackIdx=cfCum.findIndex(v=>v>0);
  const payback=paybackIdx>=0?LABELS[paybackIdx]:"N/A";
  const prezziG=[8000,9000,10000,10500,11000,12000,13000];
  const costiG=[600,700,800,900,1000,1100];
  const sensitIRR=costiG.map(costo=>prezziG.map(prezzo=>{
    const rA=prezzo*(d.floors.find(f=>f.enabled)?.k||0.85)*d.gla;
    const tR=rA+revBox+revCantine+revRetail;
    const hC=costo*d.gla;
    const sC=oneri+hC*d.contingenzePct+hC*d.designPct+hC*d.pmPct+d.marketing+tR*d.agencyFeePct+d.ffe;
    const tC=hC+sC;
    const scale=totalRev>0?tR/totalRev:1;
    return Math.pow(1+irr([-tC,...cfNet.slice(0,10).map(v=>v*scale)]),4)-1;
  }));
  const tornadoVars=[
    {label:"Prezzo €/m²",      key:"basePriceMq",   delta:0.10},
    {label:"Costo costr. €/m²",key:"costoCostrMq",  delta:0.10},
    {label:"LTV",              key:"ltv",            delta:0.15},
    {label:"Tasso interesse",  key:"tassoInt",       delta:0.20},
    {label:"Contingenze %",    key:"contingenzePct", delta:0.30},
    {label:"Agency Fee %",     key:"agencyFeePct",   delta:0.50},
    {label:"Marketing €",      key:"marketing",      delta:0.20},
    {label:"FF&E €",           key:"ffe",            delta:0.20},
  ];
  const tornadoData=tornadoVars.map(({label,key,delta})=>{
    const up={...d,[key]:d[key]*(1+delta)};
    const dn={...d,[key]:d[key]*(1-delta)};
    const irrUp=Math.pow(1+irr([-calcola_totalCapex(up),...cfNet.slice(0,10).map(v=>v*(calcola_totalRev(up)/Math.max(totalRev,1)))]),4)-1;
    const irrDn=Math.pow(1+irr([-calcola_totalCapex(dn),...cfNet.slice(0,10).map(v=>v*(calcola_totalRev(dn)/Math.max(totalRev,1)))]),4)-1;
    const base=irrUnlev;
    return { label, upside:Math.max(irrUp,irrDn)-base, downside:Math.min(irrUp,irrDn)-base, base };
  }).sort((a,b)=>(b.upside-b.downside)-(a.upside-a.downside));
  return {
    revApt,revBox,revCantine,revRetail,totalRev,
    hardCost,oneri,contingenze,design,pm,agencyFee,softCosts,totalCapex,devMargin,
    cfR,cfC,cfNRC,cfNet,cfCum,LABELS,noi,
    loanAmt,equity,upfrontFeeAmt,totInt,
    irrUnlev,irrLev,npv,emUnlev,emLev,opinionOfValue,payback,
    sensitIRR,prezziG,costiG,tornadoData,
  };
}

function calcola_totalRev(d){
  const revApt=d.floors.reduce((a,f)=>a+(f.enabled&&f.sqm>0?d.basePriceMq*f.k*f.sqm:0),0);
  return revApt+d.prezzoBoxCoperto*d.nBoxCoperti+d.prezzoSlotScoperto*d.nSlotScoperti+d.prezzoCantina*d.nCantine+d.prezzoRetail*d.nRetail;
}
function calcola_totalCapex(d){
  const tR=calcola_totalRev(d);
  const hC=d.costoCostrMq*d.gla+d.bonifica+d.demolizione;
  const oneri=d.oneriUrb1+d.oneriUrb2+d.oneriUrb3;
  return hC+oneri+hC*(d.contingenzePct+d.designPct+d.pmPct)+d.marketing+tR*d.agencyFeePct+d.ffe;
}

const SCENARIO_DELTAS={
  upside:  {basePriceMq:+0.10, costoCostrMq:-0.05, contingenzePct:-0.20, marketing:-0.10},
  base:    {},
  downside:{basePriceMq:-0.10, costoCostrMq:+0.10, contingenzePct:+0.30, marketing:+0.10},
};
function applyScenario(base,deltas){
  const d={...base};
  Object.entries(deltas).forEach(([k,delta])=>{ d[k]=base[k]*(1+delta); });
  return d;
}

const Label=({children})=>(<div style={{fontSize:10,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.06em",marginBottom:4}}>{children}</div>);

function FInput({value,onChange,type="text",prefix,suffix,step}){
  return(
    <div style={{display:"flex",alignItems:"center",border:`1px solid ${T.border2}`,borderRadius:6,overflow:"hidden",background:"#FFFFFF"}}>
      {prefix&&<span style={{padding:"0 7px",fontSize:11,color:T.textDim,fontFamily:"monospace",background:T.card,borderRight:`1px solid ${T.border}`,minHeight:28,display:"flex",alignItems:"center"}}>{prefix}</span>}
      <input type={type} value={value} step={step} onChange={e=>onChange(type==="number"?Number(e.target.value):e.target.value)} style={{flex:1,background:"transparent",border:"none",outline:"none",padding:"5px 8px",color:T.text,fontFamily:"monospace",fontSize:11,minWidth:0}}/>
      {suffix&&<span style={{padding:"0 7px",fontSize:11,color:T.textDim,fontFamily:"monospace",borderLeft:`1px solid ${T.border}`,minHeight:28,display:"flex",alignItems:"center"}}>{suffix}</span>}
    </div>
  );
}

function Slider({label,value,min,max,step,fmt:f,onChange,color=T.gold}){
  return(
    <div style={{marginBottom:11}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
        <span style={{fontSize:10,color:T.textSub,fontFamily:"monospace"}}>{label}</span>
        <span style={{fontSize:11,color,fontFamily:"monospace",fontWeight:600}}>{f(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} style={{width:"100%",accentColor:color,cursor:"pointer",height:3}}/>
    </div>
  );
}

const KpiBox=({label,value,sub,color=T.gold,size="md"})=>(
  <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:size==="sm"?"10px 12px":"14px 16px",borderLeft:`3px solid ${color}`,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
    <div style={{fontSize:9,color:T.textDim,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:5}}>{label}</div>
    <div style={{fontSize:size==="sm"?16:20,fontWeight:700,color,lineHeight:1}}>{value}</div>
    {sub&&<div style={{fontSize:10,color:T.textDim,marginTop:4,fontFamily:"monospace"}}>{sub}</div>}
  </div>
);

const SLabel=({children,color=T.gold})=>(
  <div style={{fontSize:9,color,fontFamily:"monospace",letterSpacing:"0.15em",textTransform:"uppercase",margin:"14px 0 8px",borderBottom:`1px solid ${T.border}`,paddingBottom:4}}>{children}</div>
);

const Row=({l,v,c=T.text,bold})=>(
  <div style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:`1px solid ${T.border}`}}>
    <span style={{fontSize:10,color:T.textDim,fontFamily:"monospace"}}>{l}</span>
    <span style={{fontSize:11,color:c,fontFamily:"monospace",fontWeight:bold?700:400}}>{v}</span>
  </div>
);

const TT=({active,payload,label})=>{
  if(!active||!payload?.length)return null;
  return(
    <div style={{background:"#FFFFFF",border:`1px solid ${T.border2}`,borderRadius:7,padding:"8px 12px",fontFamily:"monospace",fontSize:11,boxShadow:"0 2px 8px rgba(0,0,0,0.1)"}}>
      <div style={{color:T.textSub,marginBottom:5}}>{label}</div>
      {payload.map(p=>(<div key={p.name} style={{color:Number(p.value)>=0?T.green:T.red,marginBottom:2}}>{p.name}: {euro(p.value)}</div>))}
    </div>
  );
};

export default function App(){
  const [d,setD]=useState(DEFAULT);
  const [inputTab,setInputTab]=useState("property");
  const [returnTab,setReturnTab]=useState("summary");
  const set=k=>v=>setD(p=>({...p,[k]:v}));
  const setFloor=(idx,k,v)=>setD(p=>{const f=[...p.floors];f[idx]={...f[idx],[k]:v};return{...p,floors:f};});
  const R=useMemo(()=>calcola(d),[d]);
  const scenarios=useMemo(()=>{
    return ["upside","base","downside"].map(s=>{
      const sd=applyScenario(d,SCENARIO_DELTAS[s]);
      const sr=calcola(sd);
      return { id:s, label:s==="upside"?"📈 Upside":s==="base"?"📊 Base Case":"📉 Downside", color:s==="upside"?T.green:s==="base"?T.gold:T.red, irrUnlev:sr.irrUnlev, irrLev:sr.irrLev, npv:sr.npv, emUnlev:sr.emUnlev, devMargin:sr.devMargin, noi:sr.noi, totalRev:sr.totalRev, totalCapex:sr.totalCapex, devProfit:sr.totalRev-sr.totalCapex };
    });
  },[d]);
  const cfChart=R.LABELS.map((l,t)=>({ l, Rev:Math.round(R.cfR[t]), Costi:Math.round(R.cfC[t]+R.cfNRC[t]), Net:Math.round(R.cfNet[t]), Cum:Math.round(R.cfCum[t]) }));
  const INPUT_TABS=[{id:"property",icon:"📐",l:"Superfici"},{id:"pricing",icon:"💰",l:"Prezzi"},{id:"capex",icon:"🔨",l:"CAPEX"},{id:"finance",icon:"🏦",l:"Finanza"},{id:"timeline",icon:"📅",l:"Timeline"}];
  const RETURN_TABS=[{id:"summary",icon:"🎯",l:"KPI"},{id:"cashflow",icon:"📊",l:"Cash Flow"},{id:"waterfall",icon:"🌊",l:"Waterfall"},{id:"tornado",icon:"🌀",l:"Tornado"},{id:"scenarios",icon:"🔀",l:"Scenari"},{id:"sensitiv",icon:"🔄",l:"Sensitivity"}];

  return(
    <div style={{background:T.bg,minHeight:"100vh",color:T.text,fontFamily:"system-ui,-apple-system,sans-serif",fontSize:13,display:"flex",flexDirection:"column"}}>

      <div style={{background:"#FFFFFF",borderBottom:`1px solid ${T.border}`,padding:"0 20px",height:50,display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,boxShadow:"0 1px 4px rgba(0,0,0,0.08)"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <span style={{fontSize:14,fontWeight:700,color:T.gold,fontFamily:"monospace",letterSpacing:"0.05em"}}>BTS ANALYZER PRO</span>
          <span style={{fontSize:10,color:T.textDim,fontFamily:"monospace",background:T.card,border:`1px solid ${T.border}`,padding:"2px 8px",borderRadius:20}}>{d.projectName||"—"} · {d.scenario}</span>
        </div>
        <div style={{display:"flex",gap:5}}>
          {[{l:`REV ${fmt(R.totalRev)}`,c:T.green},{l:`CAPEX ${fmt(R.totalCapex)}`,c:T.red},{l:`MARGIN ${pct(R.devMargin)}`,c:R.devMargin>0.15?T.green:T.gold},{l:`IRR ${pct(R.irrUnlev)}`,c:R.irrUnlev>0.10?T.gold:T.red},{l:`NPV ${fmt(R.npv)}`,c:R.npv>0?T.blue:T.red}].map(({l,c})=>(<span key={l} style={{fontSize:10,color:c,fontFamily:"monospace",background:T.card,border:`1px solid ${T.border}`,padding:"2px 8px",borderRadius:20}}>{l}</span>))}
        </div>
      </div>

      <div style={{display:"flex",flex:1,overflow:"hidden"}}>
        <div style={{width:290,background:"#FFFFFF",borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",flexShrink:0}}>
          <div style={{display:"flex",borderBottom:`1px solid ${T.border}`,background:T.card,flexShrink:0}}>
            {INPUT_TABS.map(t=>(<button key={t.id} onClick={()=>setInputTab(t.id)} style={{flex:1,background:"none",border:"none",cursor:"pointer",padding:"7px 0",fontSize:8,fontFamily:"monospace",color:inputTab===t.id?T.goldL:T.textDim,borderBottom:inputTab===t.id?`2px solid ${T.gold}`:"2px solid transparent",display:"flex",flexDirection:"column",alignItems:"center",gap:2,transition:"all 0.15s"}}><span style={{fontSize:12}}>{t.icon}</span><span>{t.l}</span></button>))}
          </div>

          <div style={{flex:1,overflowY:"auto",padding:"12px 12px"}}>
            {inputTab==="property"&&(<>
              <SLabel>Progetto</SLabel>
              <div style={{marginBottom:7}}><Label>Nome Progetto</Label><FInput value={d.projectName} onChange={set("projectName")}/></div>
              <div style={{marginBottom:7}}><Label>Scenario</Label>
                <select value={d.scenario} onChange={e=>set("scenario")(e.target.value)} style={{width:"100%",background:"#FFFFFF",border:`1px solid ${T.border2}`,borderRadius:6,padding:"5px 8px",color:T.text,fontFamily:"monospace",fontSize:11,outline:"none"}}>
                  {["BTS","BTR","REFURB","LAND"].map(s=><option key={s}>{s}</option>)}
                </select>
              </div>
              <SLabel>Superfici & Unità</SLabel>
              {[{l:"GLA (m²)",k:"gla",step:10,sfx:"m²"},{l:"SLP (m²)",k:"slp",step:10,sfx:"m²"},{l:"N° Appartamenti",k:"nApartments",step:1,pfx:"#"},{l:"N° Box Coperti",k:"nBoxCoperti",step:1,pfx:"#"},{l:"N° Posti Scoperti",k:"nSlotScoperti",step:1,pfx:"#"},{l:"N° Cantine",k:"nCantine",step:1,pfx:"#"},{l:"N° Retail",k:"nRetail",step:1,pfx:"#"}].map(({l,k,step,sfx,pfx})=>(<div key={k} style={{marginBottom:6}}><Label>{l}</Label><FInput type="number" value={d[k]} step={step} suffix={sfx} prefix={pfx} onChange={set(k)}/></div>))}
              <SLabel color={T.textDim}>Calcolati</SLabel>
              <Row l="m²/apt" v={`${(d.gla/Math.max(1,d.nApartments)).toFixed(1)} m²`}/>
              <Row l="Box/apt" v={(d.nBoxCoperti/Math.max(1,d.nApartments)).toFixed(1)}/>
            </>)}

            {inputTab==="pricing"&&(<>
              <SLabel>Prezzo Base Appartamenti</SLabel>
              <Slider label="Prezzo €/m² base" value={d.basePriceMq} min={6000} max={16000} step={100} fmt={v=>`€${v.toLocaleString("it-IT")}/m²`} onChange={set("basePriceMq")}/>
              <SLabel>Coefficienti Piano</SLabel>
              {d.floors.map((f,idx)=>(<div key={idx} style={{display:"flex",alignItems:"center",gap:5,marginBottom:5,opacity:f.enabled?1:0.4}}>
                <input type="checkbox" checked={f.enabled} onChange={e=>setFloor(idx,"enabled",e.target.checked)} style={{accentColor:T.gold,cursor:"pointer",flexShrink:0}}/>
                <span style={{fontSize:10,color:T.textSub,fontFamily:"monospace",width:48,flexShrink:0}}>{f.label}</span>
                <input type="number" value={f.sqm} step={10} disabled={!f.enabled} onChange={e=>setFloor(idx,"sqm",Number(e.target.value))} style={{width:46,background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:4,padding:"3px 5px",color:T.text,fontFamily:"monospace",fontSize:10,outline:"none"}}/>
                <span style={{fontSize:9,color:T.textDim,fontFamily:"monospace"}}>m²</span>
                <input type="number" value={f.k} step={0.05} disabled={!f.enabled} onChange={e=>setFloor(idx,"k",Number(e.target.value))} style={{width:38,background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:4,padding:"3px 5px",color:T.goldL,fontFamily:"monospace",fontSize:10,outline:"none"}}/>
                <span style={{fontSize:10,color:T.blue,fontFamily:"monospace",width:44,textAlign:"right",flexShrink:0}}>{f.enabled?`€${Math.round(d.basePriceMq*f.k/1000)}K`:"—"}</span>
              </div>))}
              <SLabel>Parcheggi & Altro</SLabel>
              {[{l:"Box Coperto",k:"prezzoBoxCoperto",step:1000},{l:"Posto Scoperto",k:"prezzoSlotScoperto",step:1000},{l:"Cantina",k:"prezzoCantina",step:1000},{l:"Retail",k:"prezzoRetail",step:5000},{l:"Passing Rent/anno",k:"passingRentAnno",step:5000}].map(({l,k,step})=>(<div key={k} style={{marginBottom:6}}><Label>{l} (€/unit)</Label><FInput type="number" value={d[k]} step={step} prefix="€" onChange={set(k)}/></div>))}
            </>)}

            {inputTab==="capex"&&(<>
              <SLabel>Hard Costs</SLabel>
              <Slider label="Costo Costruzione €/m²" value={d.costoCostrMq} min={400} max={1600} step={50} fmt={v=>`€${v}/m²`} color={T.blue} onChange={set("costoCostrMq")}/>
              <Row l="Hard costs tot." v={euro(R.hardCost)} c={T.blue}/>
              <SLabel>Oneri Urbanizzazione</SLabel>
              {[{l:"1ª & 2ª cat.",k:"oneriUrb1"},{l:"CCC",k:"oneriUrb2"},{l:"Monetizzazione",k:"oneriUrb3"}].map(({l,k})=>(<div key={k} style={{marginBottom:6}}><Label>{l}</Label><FInput type="number" value={d[k]} step={5000} prefix="€" onChange={set(k)}/></div>))}
              <Row l="Oneri tot." v={euro(R.oneri)} c={T.blue}/>
              <SLabel>Soft Costs (%)</SLabel>
              <Slider label="Contingenze" value={d.contingenzePct} min={0} max={0.20} step={0.005} fmt={pct} color={T.red} onChange={set("contingenzePct")}/>
              <Slider label="Design" value={d.designPct} min={0} max={0.15} step={0.005} fmt={pct} color={T.textSub} onChange={set("designPct")}/>
              <Slider label="Project Mgmt" value={d.pmPct} min={0} max={0.10} step={0.005} fmt={pct} color={T.textSub} onChange={set("pmPct")}/>
              <Slider label="Agency Fee" value={d.agencyFeePct} min={0} max={0.05} step={0.005} fmt={pct} color={T.textSub} onChange={set("agencyFeePct")}/>
              <SLabel>Soft Costs (€)</SLabel>
              {[{l:"Marketing",k:"marketing",step:10000},{l:"FF&E",k:"ffe",step:10000},{l:"IMU Corrente/anno",k:"imuCorrente",step:1000}].map(({l,k,step})=>(<div key={k} style={{marginBottom:6}}><Label>{l}</Label><FInput type="number" value={d[k]} step={step} prefix="€" onChange={set(k)}/></div>))}
              <SLabel color={T.gold}>Totali</SLabel>
              <Row l="Soft Costs" v={euro(R.softCosts)} c={T.gold}/>
              <Row l="TOTALE CAPEX" v={euro(R.totalCapex)} c={T.red} bold/>
              <Row l="€/m² GLA" v={`${euro(R.totalCapex/Math.max(1,d.gla))}/m²`}/>
            </>)}

            {inputTab==="finance"&&(<>
              <SLabel>Struttura Debito</SLabel>
              <Slider label="LTV (% del CAPEX)" value={d.ltv} min={0} max={0.80} step={0.05} fmt={pct} color={T.blue} onChange={set("ltv")}/>
              <Slider label="Tasso Interesse" value={d.tassoInt} min={0.02} max={0.15} step={0.005} fmt={pct} color={T.red} onChange={set("tassoInt")}/>
              <Slider label="Upfront Fee" value={d.upfrontFeePct} min={0} max={0.03} step={0.005} fmt={pct} color={T.gold} onChange={set("upfrontFeePct")}/>
              <SLabel>Calcolo NPV</SLabel>
              <Slider label="Discount Rate" value={d.discountRate} min={0.05} max={0.25} step={0.005} fmt={pct} color={T.goldL} onChange={set("discountRate")}/>
              <SLabel color={T.textDim}>Calcolati</SLabel>
              <Row l="Loan Amount" v={euro(R.loanAmt)} c={T.blue}/>
              <Row l="Equity" v={euro(R.equity)} c={T.blue}/>
              <Row l="Upfront Fee €" v={euro(R.upfrontFeeAmt)}/>
              <Row l="Oneri fin. tot." v={euro(Math.abs(R.totInt))} c={T.red}/>
            </>)}

            {inputTab==="timeline"&&(<>
              <SLabel>Distribuzione Temporale</SLabel>
              <div style={{fontSize:10,color:T.textDim,fontFamily:"monospace",marginBottom:10,lineHeight:1.5}}>T0 = Q1 2026. Ogni unità = 1 trimestre.</div>
              {[{l:"Inizio Costruzione",k:"tStartCostr"},{l:"Fine Costruzione",k:"tEndCostr"},{l:"Inizio Vendite",k:"tStartVendite"},{l:"Fine Vendite",k:"tEndVendite"}].map(({l,k})=>(<div key={k} style={{marginBottom:7}}><Label>{l}</Label><FInput type="number" value={d[k]} step={1} prefix="T" onChange={set(k)}/></div>))}
              <SLabel>Gantt</SLabel>
              {[{l:"Costruzione",s:d.tStartCostr,e:d.tEndCostr,c:T.blue},{l:"Vendite",s:d.tStartVendite,e:d.tEndVendite,c:T.green}].map(({l,s,e,c})=>(<div key={l} style={{marginBottom:10}}>
                <div style={{fontSize:10,color:T.textSub,fontFamily:"monospace",marginBottom:3}}>{l}</div>
                <div style={{display:"flex",gap:2}}>{Array.from({length:12},(_,t)=>{const on=t>=s&&t<=e;return(<div key={t} style={{flex:1,height:16,borderRadius:3,background:on?c:T.card,border:`1px solid ${on?c+"88":T.border}`,display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:7,color:on?"#fff":T.textDim,fontFamily:"monospace"}}>{t}</span></div>);})}</div>
              </div>))}
              <div style={{display:"flex",gap:2}}>{R.LABELS.map(q=>(<div key={q} style={{flex:1,textAlign:"center"}}><span style={{fontSize:7,color:T.textDim,fontFamily:"monospace"}}>{q.replace("'","")}</span></div>))}</div>
            </>)}
          </div>

          <div style={{padding:"8px 12px",borderTop:`1px solid ${T.border}`,background:T.card,flexShrink:0}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:3}}>
              {[{l:"REV",v:fmt(R.totalRev),c:T.green},{l:"CAPEX",v:fmt(R.totalCapex),c:T.red},{l:"MARGIN",v:pct(R.devMargin),c:R.devMargin>0.15?T.green:T.gold},{l:"IRR",v:pct(R.irrUnlev),c:R.irrUnlev>0.10?T.gold:T.red}].map(({l,v,c})=>(<React.Fragment key={l}><span style={{fontSize:9,color:T.textDim,fontFamily:"monospace"}}>{l}</span><span style={{fontSize:10,color:c,fontFamily:"monospace",fontWeight:700,textAlign:"right"}}>{v}</span></React.Fragment>))}
            </div>
          </div>
        </div>

        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <div style={{display:"flex",borderBottom:`1px solid ${T.border}`,background:T.card,padding:"0 16px",flexShrink:0}}>
            {RETURN_TABS.map(t=>(<button key={t.id} onClick={()=>setReturnTab(t.id)} style={{background:"none",border:"none",cursor:"pointer",padding:"10px 12px",fontSize:11,fontFamily:"monospace",color:returnTab===t.id?T.goldL:T.textDim,borderBottom:returnTab===t.id?`2px solid ${T.gold}`:"2px solid transparent",transition:"all 0.15s",display:"flex",alignItems:"center",gap:5}}><span>{t.icon}</span>{t.l}</button>))}
          </div>

          <div style={{flex:1,overflowY:"auto",padding:18}}>

            {returnTab==="summary"&&(
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div><div style={{fontSize:9,color:T.gold,fontFamily:"monospace",letterSpacing:"0.15em",marginBottom:10}}>DEVELOPMENT RETURNS</div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
                    <KpiBox label="Total Revenue" value={fmt(R.totalRev)} sub={`Apt ${pct(R.revApt/R.totalRev,0)}`} color={T.green}/>
                    <KpiBox label="Total Capex" value={fmt(R.totalCapex)} sub={`€${Math.round(R.totalCapex/d.gla).toLocaleString("it-IT")}/m²`} color={T.red}/>
                    <KpiBox label="Dev. Profit" value={fmt(R.totalRev-R.totalCapex)} sub="Revenue − CAPEX" color={R.totalRev>R.totalCapex?T.green:T.red}/>
                    <KpiBox label="Profit on Cost" value={pct(R.devMargin)} sub={R.devMargin>0.15?"✅ Target 15%":"⚠️ Sotto target"} color={R.devMargin>0.15?T.green:T.gold}/>
                  </div>
                </div>
                <div><div style={{fontSize:9,color:T.gold,fontFamily:"monospace",letterSpacing:"0.15em",marginBottom:10}}>INVESTMENT RETURNS</div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
                    <KpiBox label="IRR Unlevered" value={pct(R.irrUnlev)} sub={`Trim.: ${pct(Math.pow(1+R.irrUnlev,0.25)-1,2)}`} color={R.irrUnlev>0.10?T.gold:T.red}/>
                    <KpiBox label="IRR Levered" value={pct(R.irrLev)} sub={`LTV ${pct(d.ltv)} · ${pct(d.tassoInt)}`} color={R.irrLev>0.15?T.green:T.gold}/>
                    <KpiBox label="NPV" value={fmt(R.npv)} sub={`Disc. rate: ${pct(d.discountRate)}`} color={R.npv>0?T.green:T.red}/>
                    <KpiBox label="EM Unlevered" value={`${R.emUnlev.toFixed(3)}x`} sub="Cash Multiple" color={T.goldL}/>
                    <KpiBox label="EM Levered" value={`${R.emLev.toFixed(3)}x`} sub="Dopo debt service" color={T.gold}/>
                    <KpiBox label="Opinion of Value" value={`€${Math.round(R.opinionOfValue).toLocaleString("it-IT")}/m²`} sub="NPV-based" color={T.blue}/>
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12}}>
                  {[{title:"RICAVI",rows:[["Appartamenti",euro(R.revApt),T.green],["Parcheggi",euro(R.revBox),T.green],["Cantine",euro(R.revCantine),T.green],["Retail",euro(R.revRetail),T.green],["TOTALE",euro(R.totalRev),T.gold,true]]},{title:"CAPEX",rows:[["Hard Costs",euro(R.hardCost),T.red],["Oneri Urb.",euro(R.oneri),T.blue],["Contingenze",euro(R.contingenze),T.red],["Design",euro(R.design),T.textSub],["PM",euro(R.pm),T.textSub],["Marketing",euro(d.marketing),T.textSub],["Agency Fee",euro(R.agencyFee),T.textSub],["FF&E",euro(d.ffe),T.textSub],["TOTALE",euro(R.totalCapex),T.gold,true]]},{title:"FINANZIAMENTO",rows:[["Loan",euro(R.loanAmt),T.blue],["Equity",euro(R.equity),T.blue],["Upfront Fee",euro(R.upfrontFeeAmt),T.textSub],["Oneri fin.",euro(Math.abs(R.totInt)),T.red],["NOI",euro(R.noi),T.gold,true],["NOI post-fin.",euro(R.noi+R.totInt),R.noi+R.totInt>0?T.green:T.red,true],["Payback",R.payback,T.blue]]}].map(({title,rows})=>(<div key={title} style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:"12px 14px",boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}><div style={{fontSize:9,color:T.gold,fontFamily:"monospace",letterSpacing:"0.12em",marginBottom:10}}>{title}</div>{rows.map(([l,v,c,b])=>(<div key={l} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:`1px solid ${T.border}`}}><span style={{fontSize:10,color:T.textDim,fontFamily:"monospace"}}>{l}</span><span style={{fontSize:11,color:c,fontFamily:"monospace",fontWeight:b?700:400}}>{v}</span></div>))}</div>))}
                </div>
              </div>
            )}

            {returnTab==="cashflow"&&(
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
                  <KpiBox size="sm" label="Ricavi Tot." value={fmt(R.totalRev)} color={T.green}/>
                  <KpiBox size="sm" label="CAPEX Tot." value={fmt(R.totalCapex)} color={T.red}/>
                  <KpiBox size="sm" label="NOI" value={fmt(R.noi)} color={T.gold}/>
                  <KpiBox size="sm" label="Payback" value={R.payback} color={T.blue}/>
                </div>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>RICAVI & COSTI TRIMESTRALI</div>
                  <ResponsiveContainer width="100%" height={210}><BarChart data={cfChart} margin={{left:0,right:8,top:4,bottom:0}}><CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false}/><XAxis dataKey="l" tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><YAxis tickFormatter={v=>`${(v/1000).toFixed(0)}K`} tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><Tooltip content={<TT/>}/><Bar dataKey="Rev" name="Ricavi" fill={T.green} opacity={0.8} radius={[3,3,0,0]}/><Bar dataKey="Costi" name="Costi" fill={T.red} opacity={0.7} radius={[3,3,0,0]}/></BarChart></ResponsiveContainer>
                </div>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>NET CASH FLOW CUMULATIVO</div>
                  <ResponsiveContainer width="100%" height={170}><AreaChart data={cfChart} margin={{left:0,right:8,top:4,bottom:0}}><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={T.blue} stopOpacity={0.2}/><stop offset="95%" stopColor={T.blue} stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false}/><XAxis dataKey="l" tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><YAxis tickFormatter={v=>`${(v/1000).toFixed(0)}K`} tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><ReferenceLine y={0} stroke={T.border2} strokeDasharray="4 2"/><Tooltip content={<TT/>}/><Area dataKey="Cum" name="Cumulativo" stroke={T.blue} fill="url(#g1)" strokeWidth={2} dot={{fill:T.blue,r:3}}/></AreaChart></ResponsiveContainer>
                </div>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>DETTAGLIO TRIMESTRALE</div>
                  <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontFamily:"monospace",fontSize:11}}><thead><tr>{["Trim.","Ricavi","Hard+Soft","NRC","Net CF","Cum."].map(h=>(<th key={h} style={{padding:"5px 8px",color:T.textDim,textAlign:"right",fontWeight:500,borderBottom:`1px solid ${T.border}`}}>{h}</th>))}</tr></thead><tbody>{R.LABELS.map((l,t)=>{if(R.cfNet[t]===0&&t>=10)return null;return(<tr key={l} style={{borderBottom:`1px solid ${T.border}`}}><td style={{padding:"4px 8px",color:T.goldL,fontWeight:600}}>{l}</td><td style={{padding:"4px 8px",color:T.green,textAlign:"right"}}>{R.cfR[t]?euro(R.cfR[t]):"—"}</td><td style={{padding:"4px 8px",color:T.red,textAlign:"right"}}>{R.cfC[t]?euro(R.cfC[t]):"—"}</td><td style={{padding:"4px 8px",color:T.textDim,textAlign:"right"}}>{R.cfNRC[t]?euro(R.cfNRC[t]):"—"}</td><td style={{padding:"4px 8px",textAlign:"right",fontWeight:600,color:R.cfNet[t]>=0?T.green:T.red}}>{euro(R.cfNet[t])}</td><td style={{padding:"4px 8px",textAlign:"right",color:R.cfCum[t]>=0?T.blue:T.red}}>{euro(R.cfCum[t])}</td></tr>);})}</tbody></table></div>
                </div>
              </div>
            )}

            {returnTab==="waterfall"&&(
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>CAPEX WATERFALL → DEV. PROFIT</div>
                  <ResponsiveContainer width="100%" height={260}><BarChart data={[{n:"Hard Costs",v:Math.round(R.hardCost)},{n:"Oneri Urb.",v:Math.round(R.oneri)},{n:"Soft Costs",v:Math.round(R.softCosts-R.oneri)},{n:"CAPEX Tot.",v:Math.round(R.totalCapex)},{n:"Ricavi",v:Math.round(R.totalRev)},{n:"Dev.Profit",v:Math.round(R.totalRev-R.totalCapex)}]} margin={{left:0,right:8,top:4,bottom:0}}><CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false}/><XAxis dataKey="n" tick={{fontSize:10,fill:T.textDim,fontFamily:"monospace"}}/><YAxis tickFormatter={v=>`${(v/1000).toFixed(0)}K`} tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><Tooltip content={<TT/>}/><Bar dataKey="v" name="Importo" radius={[4,4,0,0]}>{[T.blue,T.blue,T.gold,T.red,T.green,R.totalRev>R.totalCapex?T.green:T.red].map((c,i)=><Cell key={i} fill={c}/>)}</Bar></BarChart></ResponsiveContainer>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                  {[{title:"REVENUE MIX",data:[{n:"Appartamenti",v:R.revApt,c:T.gold},{n:"Parcheggi",v:R.revBox,c:T.blue},{n:"Cantine",v:R.revCantine,c:T.green},{n:"Retail",v:R.revRetail,c:"#A87D3C"}]},{title:"CAPEX MIX",data:[{n:"Costruzione",v:R.hardCost,c:T.blue},{n:"Oneri Urb.",v:R.oneri,c:T.goldL},{n:"FF&E",v:d.ffe,c:T.gold},{n:"Marketing",v:d.marketing,c:"#E0A052"},{n:"Agency Fee",v:R.agencyFee,c:T.green},{n:"Contingenze",v:R.contingenze,c:T.red}]}].map(({title,data})=>(<div key={title} style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}><div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>{title}</div>{data.map(({n,v,c})=>{const tot=data.reduce((a,b)=>a+b.v,0);const w=tot>0?v/tot:0;return(<div key={n} style={{marginBottom:8}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}><span style={{fontSize:10,color:T.textSub,fontFamily:"monospace"}}>{n}</span><span style={{fontSize:11,color:c,fontFamily:"monospace",fontWeight:600}}>{euro(v)} <span style={{color:T.textDim,fontWeight:400,fontSize:9}}>({pct(w,0)})</span></span></div><div style={{height:4,background:T.border,borderRadius:2}}><div style={{height:"100%",width:`${w*100}%`,background:c,borderRadius:2,transition:"width 0.3s"}}/></div></div>);})}</div>))}
                </div>
              </div>
            )}

            {returnTab==="tornado"&&(
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:16,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:4}}>TORNADO CHART — Impatto sull'IRR Unlevered per variabile (±10-50%)</div>
                  <div style={{fontSize:10,color:T.textDim,fontFamily:"monospace",marginBottom:14}}>IRR Base: <span style={{color:T.gold,fontWeight:700}}>{pct(R.irrUnlev)}</span> · Verde = impatto positivo · Rosso = impatto negativo</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {R.tornadoData.map((row,i)=>{
                      const maxRange=Math.max(...R.tornadoData.map(r=>Math.abs(r.upside)+Math.abs(r.downside)));
                      const scale=(v)=>maxRange>0?Math.abs(v)/maxRange*100:0;
                      return(<div key={i} style={{display:"flex",alignItems:"center",gap:8}}>
                        <span style={{fontSize:10,color:T.textSub,fontFamily:"monospace",width:130,flexShrink:0,textAlign:"right"}}>{row.label}</span>
                        <div style={{flex:1,display:"flex",alignItems:"center",height:24,position:"relative"}}>
                          <div style={{position:"absolute",left:"50%",top:0,bottom:0,width:1,background:T.border2,zIndex:1}}/>
                          <div style={{position:"absolute",right:"50%",top:"15%",height:"70%",width:`${scale(row.downside)/2}%`,background:T.red,borderRadius:"3px 0 0 3px",opacity:0.8,transition:"width 0.3s"}}/>
                          <div style={{position:"absolute",left:"50%",top:"15%",height:"70%",width:`${scale(row.upside)/2}%`,background:T.green,borderRadius:"0 3px 3px 0",opacity:0.8,transition:"width 0.3s"}}/>
                        </div>
                        <div style={{display:"flex",gap:4,flexShrink:0}}>
                          <span style={{fontSize:10,color:T.red,fontFamily:"monospace",width:48,textAlign:"right"}}>{row.downside>-0.5?pct(row.downside,1):"—"}</span>
                          <span style={{fontSize:9,color:T.textDim,fontFamily:"monospace"}}>|</span>
                          <span style={{fontSize:10,color:T.green,fontFamily:"monospace",width:44}}>+{row.upside>-0.5?pct(row.upside,1):"—"}</span>
                        </div>
                      </div>);
                    })}
                  </div>
                </div>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>TABELLA IMPATTO — IRR Base {pct(R.irrUnlev)}</div>
                  <table style={{width:"100%",borderCollapse:"collapse",fontFamily:"monospace",fontSize:11}}>
                    <thead><tr>{["Variabile","∆ Negativo","IRR Dn","IRR Base","IRR Up","∆ Positivo","Range tot."].map(h=>(<th key={h} style={{padding:"5px 8px",color:T.textDim,textAlign:"right",fontWeight:500,borderBottom:`1px solid ${T.border}`,fontSize:9}}>{h}</th>))}</tr></thead>
                    <tbody>{R.tornadoData.map((row,i)=>(<tr key={i} style={{borderBottom:`1px solid ${T.border}`}}><td style={{padding:"5px 8px",color:T.textSub,fontWeight:600}}>{row.label}</td><td style={{padding:"5px 8px",color:T.red,textAlign:"right"}}>{pct(row.downside,1)}</td><td style={{padding:"5px 8px",color:T.red,textAlign:"right"}}>{pct(row.base+row.downside,1)}</td><td style={{padding:"5px 8px",color:T.gold,textAlign:"right",fontWeight:700}}>{pct(row.base,1)}</td><td style={{padding:"5px 8px",color:T.green,textAlign:"right"}}>{pct(row.base+row.upside,1)}</td><td style={{padding:"5px 8px",color:T.green,textAlign:"right"}}>+{pct(row.upside,1)}</td><td style={{padding:"5px 8px",color:T.textSub,textAlign:"right"}}>{pct(row.upside-row.downside,1)}</td></tr>))}</tbody>
                  </table>
                </div>
              </div>
            )}

            {returnTab==="scenarios"&&(
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:10}}>ASSUNZIONI PER SCENARIO</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:0}}>
                    {["upside","base","downside"].map(s=>{
                      const deltas=SCENARIO_DELTAS[s];
                      const color=s==="upside"?T.green:s==="base"?T.gold:T.red;
                      const label=s==="upside"?"📈 UPSIDE":s==="base"?"📊 BASE CASE":"📉 DOWNSIDE";
                      return(<div key={s} style={{padding:"12px 14px",borderRight:s!=="downside"?`1px solid ${T.border}`:"none",background:s==="base"?T.card:"transparent"}}>
                        <div style={{fontSize:11,color,fontFamily:"monospace",fontWeight:700,marginBottom:10}}>{label}</div>
                        {[{l:"Prezzo €/m²",k:"basePriceMq",base:d.basePriceMq},{l:"Costo costruz.",k:"costoCostrMq",base:d.costoCostrMq},{l:"Contingenze",k:"contingenzePct",base:d.contingenzePct,isPct:true},{l:"Marketing",k:"marketing",base:d.marketing}].map(({l,k,base,isPct})=>{
                          const delta=deltas[k]||0; const val=base*(1+delta);
                          return(<div key={k} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:`1px solid ${T.border}`}}><span style={{fontSize:10,color:T.textDim,fontFamily:"monospace"}}>{l}</span><span style={{fontSize:10,fontFamily:"monospace",color:delta>0?T.red:delta<0?T.green:T.textSub}}>{isPct?pct(val):euro(val)}{delta!==0&&<span style={{fontSize:9,marginLeft:4}}>({delta>0?"+":""}{(delta*100).toFixed(0)}%)</span>}</span></div>);
                        })}
                      </div>);
                    })}
                  </div>
                </div>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:14}}>CONFRONTO KPI — Upside | Base Case | Downside</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:14}}>
                    {scenarios.map(s=>(<div key={s.id} style={{background:T.card,border:`1px solid ${s.color}44`,borderRadius:8,padding:"12px 14px",borderTop:`3px solid ${s.color}`}}>
                      <div style={{fontSize:11,color:s.color,fontFamily:"monospace",fontWeight:700,marginBottom:10}}>{s.label}</div>
                      {[{l:"IRR Unlev.",v:pct(s.irrUnlev),c:s.irrUnlev>0.10?T.green:T.red,bold:true},{l:"IRR Lev.",v:pct(s.irrLev),c:s.irrLev>0.15?T.green:T.gold,bold:true},{l:"NPV",v:fmt(s.npv),c:s.npv>0?T.green:T.red,bold:true},{l:"EM",v:`${s.emUnlev.toFixed(2)}x`,c:T.goldL},{l:"Dev. Margin",v:pct(s.devMargin),c:s.devMargin>0.15?T.green:T.gold},{l:"Total Rev.",v:fmt(s.totalRev),c:T.green},{l:"CAPEX",v:fmt(s.totalCapex),c:T.red},{l:"Dev. Profit",v:fmt(s.devProfit),c:s.devProfit>0?T.green:T.red}].map(({l,v,c,bold})=>(<div key={l} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:`1px solid ${T.border}`}}><span style={{fontSize:10,color:T.textDim,fontFamily:"monospace"}}>{l}</span><span style={{fontSize:11,color:c,fontFamily:"monospace",fontWeight:bold?700:400}}>{v}</span></div>))}
                    </div>))}
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    {[{title:"IRR Unlevered per Scenario",data:scenarios.map(s=>({l:s.label.split(" ")[1]||s.id,v:s.irrUnlev*100,c:s.color}))},{title:"Dev. Profit per Scenario",data:scenarios.map(s=>({l:s.label.split(" ")[1]||s.id,v:s.devProfit,c:s.color}))}].map(({title,data})=>(<div key={title}><div style={{fontSize:9,color:T.textDim,fontFamily:"monospace",letterSpacing:"0.08em",marginBottom:8}}>{title}</div><ResponsiveContainer width="100%" height={130}><BarChart data={data} margin={{left:0,right:8,top:4,bottom:0}}><CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false}/><XAxis dataKey="l" tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><YAxis tickFormatter={v=>title.includes("IRR")?`${v.toFixed(0)}%`:`${(v/1000).toFixed(0)}K`} tick={{fontSize:9,fill:T.textDim,fontFamily:"monospace"}}/><Tooltip formatter={(v)=>title.includes("IRR")?`${v.toFixed(1)}%`:euro(v)} labelFormatter={()=>""}/><Bar dataKey="v" name={title} radius={[3,3,0,0]}>{data.map((e,i)=><Cell key={i} fill={e.c}/>)}</Bar></BarChart></ResponsiveContainer></div>))}
                  </div>
                </div>
              </div>
            )}

            {returnTab==="sensitiv"&&(
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:4}}>MATRICE SENSITIVITY — IRR Unlevered (Prezzo €/m² vs Costo Costruzione €/m²)</div>
                  <div style={{fontSize:10,color:T.textDim,fontFamily:"monospace",marginBottom:12}}>Verde &gt;12% · Giallo 8-12% · Rosso &lt;8% · Cella attiva evidenziata</div>
                  <div style={{overflowX:"auto"}}><table style={{borderCollapse:"collapse",fontFamily:"monospace",fontSize:11}}><thead><tr><th style={{padding:"5px 10px",color:T.textDim,textAlign:"center",borderBottom:`1px solid ${T.border}`,fontWeight:400,minWidth:80}}>↓ Costo / Prezzo →</th>{R.prezziG.map(p=>(<th key={p} style={{padding:"5px 8px",textAlign:"center",fontWeight:400,color:p===d.basePriceMq?T.gold:T.textDim,borderBottom:`1px solid ${T.border}`,minWidth:64}}>€{p.toLocaleString("it-IT")}</th>))}</tr></thead><tbody>{R.costiG.map((costo,ci)=>(<tr key={costo}><td style={{padding:"5px 10px",textAlign:"center",color:costo===d.costoCostrMq?T.gold:T.textDim,borderRight:`1px solid ${T.border}`}}>€{costo}/m²</td>{R.sensitIRR[ci].map((v,pi)=>{const isActive=R.prezziG[pi]===d.basePriceMq&&R.costiG[ci]===d.costoCostrMq;const col=v>0.12?T.green:v>0.08?T.gold:T.red;return(<td key={pi} style={{padding:"5px 8px",textAlign:"center",color:col,fontWeight:isActive?700:400,background:isActive?T.blue+"18":"transparent",outline:isActive?`1px solid ${T.blue}66`:"none",borderRadius:4}}>{v>-0.5?pct(v):"—"}</td>);})}</tr>))}</tbody></table></div>
                </div>
                <div style={{background:"#FFFFFF",border:`1px solid ${T.border}`,borderRadius:8,padding:14,boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
                  <div style={{fontSize:9,color:T.textSub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:12}}>WHAT-IF LIVE — muovi gli slider</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20}}>
                    <div>
                      <Slider label="Prezzo Apt (€/m²)" value={d.basePriceMq} min={6000} max={16000} step={100} fmt={v=>`€${v.toLocaleString("it-IT")}/m²`} onChange={set("basePriceMq")}/>
                      <Slider label="Costo costruzione (€/m²)" value={d.costoCostrMq} min={400} max={1600} step={50} fmt={v=>`€${v}/m²`} color={T.red} onChange={set("costoCostrMq")}/>
                      <Slider label="LTV" value={d.ltv} min={0} max={0.80} step={0.05} fmt={pct} color={T.blue} onChange={set("ltv")}/>
                      <Slider label="Tasso Interesse" value={d.tassoInt} min={0.02} max={0.15} step={0.005} fmt={pct} color={T.red} onChange={set("tassoInt")}/>
                      <Slider label="Contingenze" value={d.contingenzePct} min={0} max={0.20} step={0.005} fmt={pct} color={T.textSub} onChange={set("contingenzePct")}/>
                      <Slider label="Discount Rate" value={d.discountRate} min={0.05} max={0.25} step={0.005} fmt={pct} color={T.goldL} onChange={set("discountRate")}/>
                    </div>
                    <div style={{display:"flex",flexDirection:"column",gap:7}}>
                      {[["Ricavi Totali",fmt(R.totalRev),T.green],["CAPEX Totale",fmt(R.totalCapex),T.red],["Dev. Profit",fmt(R.totalRev-R.totalCapex),R.totalRev>R.totalCapex?T.green:T.red],["Profit on Cost",pct(R.devMargin),R.devMargin>0.15?T.green:T.gold],["NOI",fmt(R.noi),T.gold],["NPV",fmt(R.npv),R.npv>0?T.green:T.red],["IRR Unlevered",pct(R.irrUnlev),R.irrUnlev>0.10?T.gold:T.red],["IRR Levered",pct(R.irrLev),R.irrLev>0.15?T.green:T.gold],["EM Unlevered",`${R.emUnlev.toFixed(3)}x`,T.goldL],["Loan Amount",fmt(R.loanAmt),T.blue]].map(([l,v,c])=>(<div key={l} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"6px 10px",background:T.card,borderRadius:6,border:`1px solid ${T.border}`}}><span style={{fontSize:10,color:T.textDim,fontFamily:"monospace"}}>{l}</span><span style={{fontSize:12,color:c,fontFamily:"monospace",fontWeight:700}}>{v}</span></div>))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}