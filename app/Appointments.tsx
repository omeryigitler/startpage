"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowUpRight,Bell,CalendarDays,Plus,Sparkles} from "lucide-react";
import {appointmentApi} from "./appointments-api";
import styles from "./appointments.module.css";
import EmailSuggestions from "./EmailSuggestions";
type Reminder={minutes:number;dueAt:number;state:string};
type Appointment={seriesFrequency?:string;seriesIndex?:number;id:string;title:string;date:string;time:string;startsAt:number;location:string;notes:string;status:string;reminders:Reminder[]};
type Draft={recurrence?:{frequency:"daily"|"weekly"|"monthly";count:number};id?:string;title:string;date:string;time:string;location:string;notes:string;reminderMinutes:number[]};
const initial:Draft={title:"",date:"",time:"",location:"",notes:"",reminderMinutes:[1440]};
const options=[{n:0,label:"At appointment time"},{n:15,label:"15 minutes before"},{n:30,label:"30 minutes before"},{n:60,label:"1 hour before"},{n:120,label:"2 hours before"},{n:1440,label:"1 day before"},{n:2880,label:"2 days before"},{n:10080,label:"1 week before"}];
function when(a:Appointment){return new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Malta"}).format(new Date(a.startsAt));}
function offset(n:number){return n===0?"At appointment time":n%1440===0?n/1440+" day(s) before":n%60===0?n/60+" hour(s) before":n+" minute(s) before";}
function useAppointments(){
  const [items,setItems]=useState<Appointment[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  const refresh=useCallback(async()=>{try{const result=await appointmentApi<{appointments:Appointment[]}>("list");setItems(result.appointments);setError("");}catch(e){setError(e instanceof Error?e.message:"Unable to load appointments.");}finally{setLoading(false);}},[]);
  useEffect(()=>{void refresh();const onUpdate=()=>void refresh();window.addEventListener("taurus:appointments-updated",onUpdate);return()=>window.removeEventListener("taurus:appointments-updated",onUpdate);},[refresh]);
  return {items,error,loading,refresh};
}
export function AppointmentSummary(){
  const {items,error,loading}=useAppointments();
  const next=items.filter(a=>a.status==="scheduled"&&a.startsAt>=Date.now()).slice(0,3);
  return <article className="dailyPanel"><header><span><CalendarDays size={18}/> Appointments</span><Link href="/appointments" aria-label="Open appointments"><ArrowUpRight size={16}/></Link></header>
    {loading?<p>Loading schedule...</p>:error?<p>Open appointments to connect.</p>:next.length?next.map(a=><div className="dailyMarketRow" key={a.id}><div><strong>{a.title}</strong><small>{when(a)}</small></div><Bell size={14}/></div>):<p>No upcoming appointments.</p>}
    <Link href="/appointments">View calendar →</Link></article>;
}
export default function Appointments(){
  const {items,error,loading,refresh}=useAppointments();
  const [draft,setDraft]=useState<Draft|null>(null),[tab,setTab]=useState("upcoming"),[command,setCommand]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failure,setFailure]=useState("");
  const [confirmation,setConfirmation]=useState<string|null>(null),[health,setHealth]=useState(""),[verificationCode,setVerificationCode]=useState(""),[awaitingCode,setAwaitingCode]=useState(false);
  const [day,setDay]=useState(""),[month,setMonth]=useState(()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Malta",year:"numeric",month:"2-digit"}).format(new Date()).replace("/","-"));
  const upcoming=items.filter(a=>a.status==="scheduled"&&a.startsAt>=Date.now());
  const history=items.filter(a=>a.status!=="scheduled"||a.startsAt<Date.now());
  const visible=(tab==="history"?history:upcoming).filter(a=>!day||a.date===day);
  async function run(fn:()=>Promise<void>){setBusy(true);setFailure("");setMessage("");try{await fn();await refresh();window.dispatchEvent(new Event("taurus:appointments-updated"));}catch(e){setFailure(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false);}}
  const change=(key:keyof Draft,value:string)=>setDraft(d=>d?{...d,[key]:value}:d);
  function edit(a:Appointment){setDraft({id:a.id,title:a.title,date:a.date,time:a.time,location:a.location,notes:a.notes,reminderMinutes:a.reminders.map(r=>r.minutes)});}
  return <main className={styles.page}>
    <header className={styles.top}><Link href="/"><ArrowLeft size={17}/> Start Page</Link><span>TAURUS OS / PERSONAL WORKSPACE</span></header>
    <section className={styles.shell}>
      <div className={styles.heading}><div><small>PRIVATE WORKSPACE / EUROPE · MALTA</small><h1>Appointments</h1><p>Personal schedule and Telegram reminders.</p></div><button className={styles.primary} onClick={()=>setDraft({...initial})}><Plus size={16}/> New appointment</button></div>
      <div className={styles.metrics}><div><small>UPCOMING</small><b>{upcoming.length}</b></div><div><small>PENDING REMINDERS</small><b>{upcoming.flatMap(a=>a.reminders).filter(r=>r.state==="pending").length}</b></div><div><small>HISTORY</small><b>{history.length}</b></div></div>
      <form className={styles.panel} onSubmit={e=>{e.preventDefault();if(!command.trim())return;void run(async()=>{const r=await appointmentApi<{message:string;confirmationId?:string}>("command",{text:command});setMessage(r.message);setConfirmation(r.confirmationId||null);setCommand("");});}}>
        <label htmlFor="appointment-command"><Sparkles size={16}/> TAURUS AI</label><div className={styles.command}><input id="appointment-command" value={command} onChange={e=>setCommand(e.target.value)} placeholder="Create an appointment and remind me one day before..." maxLength={1500}/><button className={styles.primary} disabled={busy||!command.trim()}>Run</button></div><small>Include a title, date, time and reminder offset. English or Turkish commands are supported.</small>
      </form>
      {message&&<p role="status" className={styles.notice}>{message}</p>}{confirmation&&<div className={styles.actions}><button disabled={busy} onClick={()=>{setConfirmation(null);setMessage("No changes were made.");}}>Dismiss</button><button className={styles.primary} disabled={busy} onClick={()=>void run(async()=>{const r=await appointmentApi<{message:string}>("command",{text:"Confirm appointment "+confirmation});setMessage(r.message);setConfirmation(null);})}>Confirm change</button></div>}{(failure||error)&&<p role="alert" className={styles.notice}>{failure||error}</p>}
      <EmailSuggestions onReview={title=>{setDraft({...initial,title});window.requestAnimationFrame(()=>document.getElementById("appointment-editor")?.scrollIntoView({behavior:"smooth",block:"start"}));}} />
      {draft&&<form id="appointment-editor" className={styles.panel} onSubmit={e=>{e.preventDefault();void run(async()=>{await appointmentApi("save",draft);setDraft(null);setMessage(draft.recurrence?"Recurring appointments saved.":"Appointment saved.");});}}>
        <h2>{draft.id?"Edit appointment":"New appointment"}</h2><div className={styles.fields}>
          <label>Title<input required maxLength={160} value={draft.title} onChange={e=>change("title",e.target.value)}/></label>
          <label>Location<input maxLength={240} value={draft.location} onChange={e=>change("location",e.target.value)}/></label>
          <label>Date<input required type="date" value={draft.date} onChange={e=>change("date",e.target.value)}/></label>
          <label>Time (Malta)<input required type="time" value={draft.time} onChange={e=>change("time",e.target.value)}/></label>
        </div>{!draft.id&&<div className={styles.fields}><label>Repeat<select value={draft.recurrence?.frequency||"none"} onChange={e=>{const value=e.target.value;setDraft(d=>d?{...d,recurrence:value==="none"?undefined:{frequency:value as "daily"|"weekly"|"monthly",count:d.recurrence?.count||4}}:d);}}><option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>{draft.recurrence&&<label>Number of occurrences<input type="number" min={2} max={24} required value={draft.recurrence.count} onChange={e=>{const count=Number(e.target.value);setDraft(d=>d?.recurrence?{...d,recurrence:{...d.recurrence,count}}:d);}}/></label>}</div>}<label>Notes<textarea maxLength={1000} value={draft.notes} onChange={e=>change("notes",e.target.value)}/></label>
        <fieldset><legend>Telegram reminders (up to five)</legend><div className={styles.options}>{[...options,...draft.reminderMinutes.filter(n=>!options.some(o=>o.n===n)).map(n=>({n,label:offset(n)}))].map(o=><label key={o.n}><input type="checkbox" checked={draft.reminderMinutes.includes(o.n)} onChange={e=>setDraft(d=>d?{...d,reminderMinutes:e.target.checked?[...d.reminderMinutes,o.n].slice(0,5):d.reminderMinutes.filter(n=>n!==o.n)}:d)}/>{o.label}</label>)}</div></fieldset>
        <div className={styles.actions}><button type="button" onClick={()=>setDraft(null)}>Close</button><button className={styles.primary} disabled={busy}>Save appointment</button></div>
      </form>}
      <div className={styles.filters}><div><button aria-pressed={tab==="upcoming"} onClick={()=>{setTab("upcoming");setDay("");}}>Upcoming</button><button aria-pressed={tab==="history"} onClick={()=>{setTab("history");setDay("");}}>History</button><button aria-pressed={tab==="calendar"} onClick={()=>{setTab("calendar");setDay("");}}>Calendar</button></div>{day&&<button onClick={()=>setDay("")}>Clear date</button>}</div>
      {tab==="calendar"&&<section className={styles.panel}><label>Calendar month<input type="month" value={month} onChange={e=>{setMonth(e.target.value);setDay("");}}/></label><div className={styles.calendar}>{Array.from({length:31},(_,i)=>i+1).filter(d=>{const [y,m]=month.split("-").map(Number);return d<=new Date(y,m,0).getDate();}).map(d=>{const key=month+"-"+String(d).padStart(2,"0");const count=items.filter(a=>a.status==="scheduled"&&a.date===key).length;return <button key={key} aria-pressed={day===key} onClick={()=>setDay(key)}>{d}{count>0&&<small>{count} event(s)</small>}</button>;})}</div></section>}
      {loading?<p>Loading appointments...</p>:!visible.length?<p className={styles.empty}>No appointments to display.</p>:visible.map(a=><article key={a.id} className={styles.record}><div className={styles.date}><b>{a.date.slice(-2)}</b><small>{new Date(a.startsAt).toLocaleString("en-GB",{month:"short",timeZone:"Europe/Malta"})}</small></div><div className={styles.details}><h2>{a.title}</h2>{a.seriesFrequency&&<small>Recurring · {a.seriesFrequency} · occurrence {a.seriesIndex}</small>}<p>{when(a)}{a.location?" · "+a.location:""}</p>{a.notes&&<p>{a.notes}</p>}<div className={styles.reminders}>{a.reminders.map(r=><span key={r.minutes}><Bell size={13}/>{offset(r.minutes)} · {r.state}</span>)}</div></div><div className={styles.actions}>{a.status==="scheduled"&&a.startsAt>Date.now()&&<button onClick={()=>edit(a)}>Edit</button>}{a.status==="scheduled"&&<><button disabled={busy} onClick={()=>void run(async()=>{await appointmentApi("transition",{id:a.id,status:"completed"});})}>Complete</button><button disabled={busy} onClick={()=>{if(window.confirm("Cancel this appointment and its pending reminders?"))void run(async()=>{await appointmentApi("transition",{id:a.id,status:"cancelled"});});}}>Cancel</button></>}<small>{a.status}</small></div></article>)}
      <section className={styles.panel}><h2>Notification connection</h2><p>Verify your private Telegram account once to enable scheduled reminders. This does not change your Gateway login.</p><div className={styles.actions}><button disabled={busy} onClick={()=>void run(async()=>{const r=await appointmentApi<{ownerVerified:boolean;telegramConfigured:boolean;telegramVerified:boolean;aiConfigured:boolean;scheduler:string}>("health");setHealth("Owner: verified · Telegram: "+(r.telegramVerified?"verified":r.telegramConfigured?"verification required":"not configured")+" · AI: "+(r.aiConfigured?"configured":"not configured")+" · Scheduler: "+r.scheduler);})}>Check connection</button><button disabled={busy} onClick={()=>void run(async()=>{const r=await appointmentApi<{message:string}>("test",{});setMessage(r.message);setHealth(r.message);setAwaitingCode(true);})}>Send test notification</button></div>{awaitingCode&&<div className={styles.command}><input aria-label="Telegram verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verificationCode} onChange={e=>setVerificationCode(e.target.value.replace(/\D/g,""))} placeholder="Six-digit code"/><button className={styles.primary} disabled={busy||verificationCode.length!==6} onClick={()=>void run(async()=>{const r=await appointmentApi<{message:string}>("verify",{code:verificationCode});setHealth(r.message);setMessage(r.message);setVerificationCode("");setAwaitingCode(false);})}>Verify Telegram</button></div>}{health&&<p role="status">{health}</p>}</section>
      <footer>TAURUS OS · PRIVATE APPOINTMENTS · MALTA TIME</footer>
    </section>
  </main>;
}
