import React, { useEffect, useMemo, useRef, useState } from "react";
import { ShieldCheck, ShieldAlert, Link2, Users, ScanSearch, Bell, Phone, ExternalLink, Menu, X, UploadCloud, FileAudio, Image as ImageIcon, CheckCircle2, AlertTriangle, LockKeyhole, Trash2, Plus, Home, BookOpen, Globe2, ChevronRight, Activity, Siren } from "lucide-react";
import { analyzeText, analyzeUrl, analyzeEvidenceText } from "./scanner";
import { translations } from "./i18n";

const samples = {
  scam:"Congratulations! You are selected for a guaranteed work from home job. Pay a refundable registration fee of ₹999 immediately to secure your position. Limited time offer. Contact our Telegram HR now.",
  otp:"Your bank account will be blocked. Share OTP 482193 with our verification officer immediately to receive your job refund. Do not delay.",
  safe:"Thank you for applying. Your application for the Software Intern role has been received. Please visit the official careers page you used to apply to review the next steps. We will never ask for payment or OTPs."
};

function cx(...v){ return v.filter(Boolean).join(" "); }
function Card({children,className=""}){return <section className={cx("bg-white border border-slate-200/80 rounded-2xl shadow-soft",className)}>{children}</section>}
function SectionTitle({icon:Icon,title,sub}){return <div className="flex items-start gap-3 mb-5"><div className="p-2.5 rounded-xl bg-blue-50 text-blue-700"><Icon size={20}/></div><div><h2 className="font-bold text-slate-900 text-lg">{title}</h2>{sub&&<p className="text-sm text-slate-500 mt-1">{sub}</p>}</div></div>}
function RiskResult({result,t}) {
  if(!result) return null;
  const color=result.status==="high"?"red":result.status==="suspicious"?"amber":"emerald";
  const scoreColor={red:"#dc2626",amber:"#d97706",emerald:"#059669"}[color];
  const label=result.status==="high"?t.high:result.status==="suspicious"?t.suspicious:t.safe;
  const tips=result.status==="high"?t.highSteps:result.status==="suspicious"?t.suspiciousSteps:t.safeSteps;
  return <Card className="p-5 sm:p-6 mt-5">
    <div className="flex flex-col sm:flex-row sm:items-center gap-5">
      <div className="relative w-32 h-32 shrink-0 mx-auto sm:mx-0" style={{background:`conic-gradient(${scoreColor} ${result.score*3.6}deg,#e8edf3 0deg)`,borderRadius:"50%"}}>
        <div className="absolute inset-[9px] rounded-full bg-white flex flex-col items-center justify-center"><strong className="text-3xl text-slate-900 tabular-nums">{result.score}</strong><span className="text-[10px] uppercase tracking-wider text-slate-400">/ 100</span></div>
      </div>
      <div className="flex-1 text-center sm:text-left">
        <p className="text-xs uppercase tracking-widest font-bold text-slate-400">{t.risk}</p>
        <div className="mt-2"><span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold",color==="red"?"bg-red-50 text-red-700":color==="amber"?"bg-amber-50 text-amber-700":"bg-emerald-50 text-emerald-700")}>{result.status==="high"?<ShieldAlert size={16}/>:result.status==="suspicious"?<AlertTriangle size={16}/>:<ShieldCheck size={16}/>} {label}</span></div>
        <p className="text-sm text-slate-600 mt-3 leading-relaxed">{tips}</p>
      </div>
    </div>
    {result.flags?.length>0&&<div className="mt-5 border-t border-slate-100 pt-4"><h3 className="font-bold text-slate-900 mb-3">{t.redFlags}</h3><ul className="space-y-2">{result.flags.map((f,i)=><li key={i} className="flex gap-2 text-sm text-slate-600"><AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5"/><span>{f.reason}{f.matches?.length?` (${f.matches.join(", ")})`:""}</span></li>)}</ul></div>}
    {result.status==="high"&&<div className="mt-5 rounded-xl bg-red-50 border border-red-100 p-4 flex gap-3"><Siren className="text-red-600 shrink-0"/><div><strong className="text-red-800">SCAM ALERT</strong><p className="text-sm text-red-700 mt-1">{t.highSteps}</p></div></div>}
  </Card>;
}

export default function App(){
  const [lang,setLang]=useState(()=>localStorage.getItem("sg-lang")||"en");
  const t=translations[lang];
  const [page,setPage]=useState("home");
  const [tab,setTab]=useState("message");
  const [message,setMessage]=useState("");
  const [url,setUrl]=useState("");
  const [evidenceText,setEvidenceText]=useState("");
  const [file,setFile]=useState(null);
  const [preview,setPreview]=useState("");
  const [result,setResult]=useState(null);
  const [scanCount,setScanCount]=useState(0);
  const [highCount,setHighCount]=useState(0);
  const [guard,setGuard]=useState(true);
  const [toast,setToast]=useState("");
  const [otpText,setOtpText]=useState("");
  const [otpResult,setOtpResult]=useState(null);
  const [members,setMembers]=useState(()=>JSON.parse(localStorage.getItem("sg-members")||"[]"));
  const [alerts,setAlerts]=useState([]);
  const [autoAlert,setAutoAlert]=useState(true);
  const [memberForm,setMemberForm]=useState({name:"",relation:"",phone:""});
  const [notifications,setNotifications]=useState(typeof Notification!=="undefined"&&Notification.permission==="granted");
  const [mobileOpen,setMobileOpen]=useState(false);
  const fileRef=useRef(null);
  const isHigh=result?.score>=70;

  useEffect(()=>{localStorage.setItem("sg-lang",lang);document.documentElement.lang=lang;},[lang]);
  useEffect(()=>{localStorage.setItem("sg-members",JSON.stringify(members));},[members]);
  useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(""),4200);return()=>clearTimeout(id);},[toast]);
  const notify=async(text)=>{
    setToast(text);
    if(typeof Notification!=="undefined"&&Notification.permission==="granted"){
      try { if(navigator.serviceWorker?.controller) navigator.serviceWorker.controller.postMessage({type:"SCAM_ALERT",message:text}); else new Notification("ShieldGuard AI",{body:text,icon:"/shield.svg"}); } catch {}
    }
  };
  const recordScan=(r)=>{
    setResult(r);setScanCount(n=>n+1);
    if(r.score>=70){setHighCount(n=>n+1);notify(t.toastHigh);if(autoAlert&&members.length){setAlerts(a=>[{id:Date.now(),text:`High-risk detection (${r.score}/100)`,time:new Date().toLocaleTimeString(),members:members.length},...a].slice(0,6));}}
    else notify(t.scanComplete);
  };
  const scanMessage=()=>{if(!message.trim()){notify(t.noText);return;}recordScan(analyzeText(message));};
  const scanUrl=()=>{if(!url.trim()){notify(t.noText);return;}const r=analyzeUrl(url);recordScan(r);};
  const scanEvidence=()=>{if(!evidenceText.trim()){notify(t.noText);return;}recordScan(analyzeEvidenceText(evidenceText));};
  const useSample=(key)=>{setTab("message");setMessage(samples[key]);setResult(null);};
  const pickFile=(f)=>{
    if(!f)return;
    const image=f.type.startsWith("image/"),audio=f.type.startsWith("audio/");
    if(!image&&!audio){notify(t.noFile);return;}
    setFile(f);setPreview(image?URL.createObjectURL(f):"");
    if(image){setEvidenceText("");notify("Image loaded. OCR is simulated; enter or correct the visible text below.");}
    else {setEvidenceText("");notify(t.audioUnsupported);}
  };
  const requestNotifications=async()=>{
    if(!("Notification" in window)){notify("Browser notifications are not supported on this device.");return;}
    const permission=await Notification.requestPermission();setNotifications(permission==="granted");
    notify(permission==="granted"?t.notificationsOn:"Notifications were not enabled. In-app alerts remain active.");
  };
  const checkOtp=()=>{
    if(!otpText.trim()){notify(t.noText);return;}
    const lower=otpText.toLowerCase();
    const negative=/(debit|withdraw|blocked|unauthori[sz]ed|not you|did not|didn't|unknown|refund|prize|job|share|send|tell|otp|verification code|ఓటిపి|ओटीपी)/.test(lower);
    const r=analyzeText(otpText);
    setOtpResult({bad:negative||r.score>=31,score:r.score});
    if(negative||r.score>=31)notify(t.otpBad);
  };
  const addMember=(e)=>{
    e.preventDefault();
    if(!memberForm.name.trim()||!memberForm.phone.trim())return;
    setMembers(m=>[...m,{...memberForm,id:Date.now()}]);setMemberForm({name:"",relation:"",phone:""});notify("Trusted family member added.");
  };
  const nav=[{id:"home",label:t.navHome,icon:Home},{id:"scan",label:t.navScan,icon:ScanSearch},{id:"family",label:t.navFamily,icon:Users},{id:"learn",label:t.navLearn,icon:BookOpen}];
  const navigate=(id)=>{setPage(id);setMobileOpen(false);if(id==="scan")document.getElementById("analyzer")?.scrollIntoView({behavior:"smooth"});};
  const statusText=guard?t.guardOn:t.guardOff;
  return <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
    <header className="sticky top-0 z-40 bg-navy text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[70px] flex items-center justify-between gap-3">
        <button className="flex items-center gap-2.5 min-w-0" onClick={()=>navigate("home")}><span className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shrink-0"><ShieldCheck size={25}/></span><span className="text-left"><b className="block text-[17px] leading-tight tracking-tight">ShieldGuard <span className="text-emerald-400">AI</span></b><small className="text-slate-400 text-[10px] hidden sm:block">{t.tagline}</small></span></button>
        <nav className="hidden lg:flex items-center gap-1">{nav.map(n=><button key={n.id} onClick={()=>navigate(n.id)} className={cx("px-4 py-2 rounded-lg text-sm font-medium transition",page===n.id?"bg-white/15 text-white":"text-slate-300 hover:bg-white/10 hover:text-white")}>{n.label}</button>)}</nav>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg bg-white/10 p-1 text-xs font-semibold" aria-label="Language selector">{[["en","EN"],["te","తెలుగు"],["hi","हिंदी"]].map(([v,l])=><button key={v} onClick={()=>setLang(v)} className={cx("px-2 py-1.5 rounded-md",lang===v?"bg-white text-navy":"text-slate-200")}>{l}</button>)}</div>
          <button className="lg:hidden p-2 rounded-lg hover:bg-white/10" onClick={()=>setMobileOpen(v=>!v)} aria-label="Toggle menu">{mobileOpen?<X/>:<Menu/>}</button>
        </div>
      </div>
      {mobileOpen&&<div className="lg:hidden px-4 pb-3 border-t border-white/10">{nav.map(n=><button key={n.id} onClick={()=>navigate(n.id)} className="w-full text-left flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-white/10"><n.icon size={18}/>{n.label}</button>)}</div>}
    </header>

    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-9">
      <div className="grid lg:grid-cols-[1fr_300px] gap-6 items-start">
        <div>
          <div className="mb-6"><div className="flex items-center gap-2 text-emerald-700 text-xs font-bold uppercase tracking-widest mb-2"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"/>{t.protected}</div><h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">{t.greeting}</h1><p className="text-slate-500 mt-2 text-sm sm:text-base">{t.subGreeting}</p></div>
          <Card className="overflow-hidden border-0 bg-gradient-to-r from-red-600 to-rose-700 text-white shadow-lg mb-6">
            <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0"><Siren size={26}/></div>
              <div className="flex-1"><p className="text-xs font-bold uppercase tracking-widest text-red-100">{t.helpline}</p><h2 className="text-xl sm:text-2xl font-extrabold mt-1">1930 <span className="text-sm font-medium text-red-100">· National Cyber Crime Helpline</span></h2><p className="text-sm text-red-100 mt-1">{t.helplineText}</p></div>
              <div className="flex flex-wrap gap-2"><a href="tel:1930" className="touch-btn bg-white text-red-700 hover:bg-red-50"><Phone size={17}/>{t.call1930}</a><a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="touch-btn bg-red-800/50 text-white border border-white/25 hover:bg-red-800"><ExternalLink size={16}/>{t.reportPortal}</a></div>
            </div>
            <div className="bg-red-950/20 px-5 sm:px-6 py-3 text-sm text-red-50"><b>{t.reportNow}:</b> {t.reportGuide}</div>
          </Card>

          {page==="home"&&<div className="grid sm:grid-cols-3 gap-3 mb-6">
            <Card className="p-4"><div className="flex justify-between text-slate-500 text-sm"><span>{t.safeScans}</span><Activity size={18}/></div><div className="text-3xl font-extrabold mt-2 text-slate-900 tabular-nums">{scanCount}</div><p className="text-xs text-slate-400 mt-1">This session</p></Card>
            <Card className="p-4"><div className="flex justify-between text-slate-500 text-sm"><span>{t.alerts}</span><ShieldAlert size={18} className="text-red-500"/></div><div className="text-3xl font-extrabold mt-2 text-slate-900 tabular-nums">{highCount}</div><p className="text-xs text-slate-400 mt-1">This session</p></Card>
            <Card className="p-4"><div className="flex justify-between text-slate-500 text-sm"><span>{t.guard}</span><LockKeyhole size={18} className="text-emerald-600"/></div><button onClick={()=>setGuard(v=>!v)} className={cx("mt-3 w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold",guard?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-500")}><span>{statusText}</span><span className={cx("w-10 h-6 rounded-full p-1 transition",guard?"bg-emerald-500":"bg-slate-300")}><span className={cx("block w-4 h-4 rounded-full bg-white transition",guard?"translate-x-4":"translate-x-0")}/></span></button></Card>
          </div>}

          {(page==="home"||page==="scan")&&<div id="analyzer">
            <Card className="p-5 sm:p-6">
              <SectionTitle icon={ScanSearch} title={t.analyzer} sub={t.analyzerSub}/>
              <div className="flex flex-wrap gap-1 bg-slate-100 rounded-xl p-1 mb-5">
                {[["message",t.messageTab],["evidence",t.evidenceTab],["url",t.urlTab]].map(([v,l])=><button key={v} onClick={()=>{setTab(v);setResult(null)}} className={cx("flex-1 min-w-[100px] px-3 py-2.5 text-xs sm:text-sm rounded-lg font-semibold transition",tab===v?"bg-white text-blue-700 shadow-sm":"text-slate-500 hover:text-slate-800")}>{l}</button>)}
              </div>
              {tab==="message"&&<div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{t.paste}</label><textarea value={message} onChange={e=>setMessage(e.target.value)} rows={6} className="field resize-y" placeholder={t.enterMessage}/>
                <div className="flex flex-wrap gap-2 mt-3">{[["scam",t.tryScam],["otp",t.tryOtp],["safe",t.trySafe]].map(([k,l])=><button key={k} onClick={()=>useSample(k)} className="sample-btn">{l}</button>)}</div>
                <button onClick={scanMessage} className="primary-btn mt-4"><ScanSearch size={18}/>{t.analyze}</button>
              </div>}
              {tab==="evidence"&&<div>
                <input ref={fileRef} type="file" accept=".png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/mp4" className="hidden" onChange={e=>pickFile(e.target.files?.[0])}/>
                <button onClick={()=>fileRef.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();pickFile(e.dataTransfer.files?.[0])}} className="w-full border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-2xl p-7 text-center bg-slate-50 hover:bg-blue-50/40 transition">
                  <UploadCloud size={30} className="mx-auto text-blue-600 mb-3"/><b className="block text-slate-800">{t.uploadTitle}</b><span className="block text-xs text-slate-500 mt-1">{t.uploadSub}</span><span className="inline-flex mt-4 rounded-lg bg-white border border-slate-200 px-4 py-2 text-sm font-semibold">{t.chooseFile}</span>
                </button>
                {file&&<div className="mt-4 rounded-xl border border-slate-200 p-3 flex gap-3 items-center"><div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">{file.type.startsWith("image/")?<ImageIcon/>:<FileAudio/>}</div><div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{file.name}</p><p className="text-xs text-slate-500">{(file.size/1024).toFixed(1)} KB · {t.simulated}</p></div><button onClick={()=>{setFile(null);setPreview("");setEvidenceText("")}} className="p-2 text-slate-400 hover:text-red-600" aria-label={t.remove}><Trash2 size={17}/></button></div>}
                {preview&&<img src={preview} alt="Uploaded screenshot preview" className="mt-4 max-h-64 max-w-full rounded-xl border border-slate-200 object-contain"/>}
                {file?.type.startsWith("audio/")&&<audio controls src={URL.createObjectURL(file)} className="w-full mt-4"/>}
                {file&&<div className="mt-4"><label className="block text-sm font-semibold mb-2">{t.extracted}</label><textarea value={evidenceText} onChange={e=>setEvidenceText(e.target.value)} rows={4} className="field" placeholder={file.type.startsWith("image/")?"Enter text visible in the screenshot. OCR demo does not read image pixels.":t.audioUnsupported}/><p className="text-xs text-slate-500 mt-2">{file.type.startsWith("image/")?"OCR is not run in this browser-only demo; review the screenshot and enter its text.":t.audioUnsupported}</p><button onClick={scanEvidence} className="primary-btn mt-3"><ScanSearch size={18}/>{t.runEvidence}</button></div>}
              </div>}
              {tab==="url"&&<div><label className="block text-sm font-semibold text-slate-700 mb-2">{t.urlTab}</label><div className="flex flex-col sm:flex-row gap-2"><input value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>e.key==="Enter"&&scanUrl()} className="field flex-1" placeholder={t.urlPlaceholder}/><button onClick={scanUrl} className="primary-btn shrink-0"><Link2 size={18}/>{t.checkUrl}</button></div><div className="mt-3 rounded-xl bg-amber-50 border border-amber-100 p-3 text-xs text-amber-800 flex gap-2"><AlertTriangle size={16} className="shrink-0"/> {guard?"Safe Link Guard is on. This checker evaluates URL characteristics but does not visit the website.":"Safe Link Guard is off. URL checks remain available manually."}</div></div>}
              <RiskResult result={result} t={t}/>
            </Card>
          </div>}

          {page==="family"&&<div className="space-y-5">
            <Card className="p-5 sm:p-6"><SectionTitle icon={Users} title={t.family} sub={t.familySub}/>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-blue-50 p-4 mb-5"><div><b className="text-slate-900">{t.autoAlert}</b><p className="text-xs text-slate-500 mt-1">Demo alert preview only; no SMS or calls are sent.</p></div><button onClick={()=>setAutoAlert(v=>!v)} className={cx("w-12 h-7 rounded-full p-1 transition shrink-0",autoAlert?"bg-emerald-500":"bg-slate-300")}><span className={cx("block w-5 h-5 bg-white rounded-full transition",autoAlert?"translate-x-5":"translate-x-0")}/></button></div>
              <h3 className="font-bold text-slate-900 mb-3">{t.addMember}</h3><form onSubmit={addMember} className="grid sm:grid-cols-3 gap-3"><input required className="field" placeholder={t.name} value={memberForm.name} onChange={e=>setMemberForm({...memberForm,name:e.target.value})}/><input className="field" placeholder={t.relation} value={memberForm.relation} onChange={e=>setMemberForm({...memberForm,relation:e.target.value})}/><input required type="tel" pattern="[+0-9() -]{7,20}" className="field" placeholder={t.phone} value={memberForm.phone} onChange={e=>setMemberForm({...memberForm,phone:e.target.value})}/><button className="primary-btn sm:col-span-3"><Plus size={18}/>{t.add}</button></form>
            </Card>
            <Card className="p-5 sm:p-6"><SectionTitle icon={ShieldCheck} title={t.protectedStatus}/><h3 className="text-sm font-bold text-slate-700 mb-3">{t.members} ({members.length})</h3>{members.length===0?<p className="text-sm text-slate-500 py-3">{t.noMembers}</p>:<div className="space-y-2">{members.map(m=><div key={m.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50"><div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">{m.name.slice(0,1).toUpperCase()}</div><div className="flex-1 min-w-0"><b className="text-sm block">{m.name}</b><span className="text-xs text-slate-500">{m.relation||"Family"} · {m.phone}</span></div><button onClick={()=>setMembers(ms=>ms.filter(x=>x.id!==m.id))} className="text-slate-400 hover:text-red-600 p-2" aria-label={t.remove}><Trash2 size={16}/></button></div>)}</div>}</Card>
            <Card className="p-5 sm:p-6"><div className="flex items-center justify-between gap-3 mb-4"><h3 className="font-bold text-slate-900">{t.alertLog}</h3><button onClick={()=>{setAlerts(a=>[{id:Date.now(),text:"Demo family safety alert",time:new Date().toLocaleTimeString(),members:members.length},...a].slice(0,6));notify("Demo family alert preview created.")}} className="sample-btn">{t.demoAlert}</button></div>{alerts.length===0?<p className="text-sm text-slate-500">{t.noAlerts}</p>:<div className="space-y-2">{alerts.map(a=><div key={a.id} className="flex gap-3 p-3 bg-red-50 rounded-xl"><Bell className="text-red-600 shrink-0" size={18}/><div className="flex-1"><p className="text-sm font-semibold text-red-800">{a.text}</p><p className="text-xs text-red-600">{a.time} · {a.members} protected contacts (preview only)</p></div></div>)}</div>}</Card>
          </div>}

          {page==="learn"&&<Card className="p-5 sm:p-6"><SectionTitle icon={BookOpen} title={t.tips} sub={t.tagline}/><div className="space-y-3">{[t.tip1,t.tip2,t.tip3,t.tip4].map((tip,i)=><div key={i} className="flex gap-3 p-4 rounded-xl bg-slate-50"><span className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm shrink-0">{i+1}</span><p className="text-sm text-slate-700 leading-relaxed">{tip}</p></div>)}</div><div className="mt-6 border-t border-slate-100 pt-5"><SectionTitle icon={LockKeyhole} title={t.otpTitle} sub={t.otpSub}/><textarea className="field" rows={3} value={otpText} onChange={e=>setOtpText(e.target.value)} placeholder={t.otpPlaceholder}/><button onClick={checkOtp} className="primary-btn mt-3"><ShieldAlert size={18}/>{t.checkOtp}</button>{otpResult&&<div className={cx("mt-4 rounded-xl p-4 border",otpResult.bad?"bg-red-50 border-red-200 text-red-800":"bg-emerald-50 border-emerald-200 text-emerald-800")}><b className="flex items-center gap-2"><AlertTriangle size={18}/>{t.otpWarning}</b><p className="text-sm mt-2">{otpResult.bad?t.otpBad:t.otpGood}</p></div>}</div></Card>}
        </div>

        <aside className="space-y-4">
          <Card className="p-5"><div className="flex items-center gap-2 mb-3"><ShieldCheck className="text-emerald-600"/><h3 className="font-bold text-slate-900">{t.guard}</h3></div><p className="text-sm text-slate-500 mb-4">{guard?t.guardOn:t.guardOff}</p><button onClick={()=>setGuard(v=>!v)} className={cx("w-full rounded-xl py-3 text-sm font-bold",guard?"bg-emerald-600 text-white hover:bg-emerald-700":"bg-slate-100 text-slate-700 hover:bg-slate-200")}>{guard?t.guardOn:t.guardOff}</button><p className="text-xs text-slate-400 mt-3">The guard warns based on URL heuristics. It cannot intercept navigation in other apps or browsers.</p></Card>
          <Card className="p-5"><div className="flex items-center gap-2 mb-3"><Bell className="text-blue-600"/><h3 className="font-bold text-slate-900">{t.notification}</h3></div><p className="text-sm text-slate-500 mb-4">{notifications?t.notificationsOn:"Get a browser alert when a high-risk scan is detected."}</p><button onClick={requestNotifications} className="w-full rounded-xl py-3 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-sm">{t.enableNotifications}</button></Card>
          <Card className="p-5"><h3 className="font-bold text-slate-900 mb-3">{t.otpTitle}</h3><p className="text-sm text-slate-500 mb-4">{t.otpSub}</p><button onClick={()=>{setPage("learn");setTimeout(()=>document.querySelector("textarea")?.focus(),50)}} className="w-full flex items-center justify-between text-sm font-bold text-blue-700 hover:text-blue-900">{t.checkOtp}<ChevronRight size={17}/></button><div className="mt-4 p-3 bg-red-50 rounded-xl text-red-800 text-sm font-semibold flex gap-2"><LockKeyhole size={18} className="shrink-0"/>{t.otpWarning}</div></Card>
        </aside>
      </div>
      <footer className="mt-9 border-t border-slate-200 pt-5 pb-3 text-center text-xs text-slate-500 leading-relaxed">{t.footer}<p className="mt-2">© {new Date().getFullYear()} ShieldGuard AI · Privacy-first local demo</p></footer>
    </main>
    {toast&&<div role="status" className="fixed z-50 bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md rounded-xl bg-slate-900 text-white shadow-2xl p-4 flex items-start gap-3"><Bell size={18} className="text-emerald-400 shrink-0 mt-0.5"/><p className="text-sm">{toast}</p><button onClick={()=>setToast("")} className="ml-auto text-slate-400 hover:text-white"><X size={17}/></button></div>}
  </div>;
}