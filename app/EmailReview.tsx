"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Mail,ShieldCheck} from "lucide-react";
import {appointmentApi} from "./appointments-api";
import type {Suggestion} from "./EmailSuggestions";
import styles from "./appointments.module.css";
const offsets=[{n:0,label:"At appointment time"},{n:15,label:"15 minutes before"},{n:30,label:"30 minutes before"},{n:60,label:"1 hour before"},{n:120,label:"2 hours before"},{n:1440,label:"1 day before"},{n:2880,label:"2 days before"},{n:10080,label:"1 week before"}];
const initial={title:"",date:"",time:"",location:"",notes:"",reminderMinutes:[0]};
export default function EmailReview(){
 const [suggestion,setSuggestion]=useState<Suggestion|null>(null),[draft,setDraft]=useState(initial),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState("");
 useEffect(()=>{let active=true;const id=new URL(window.location.href).searchParams.get("id")||"";
  if(!/^[a-f0-9]{64}$/.test(id)){setError("Email suggestion not found.");setLoading(false);return;}
  void appointmentApi<{suggestion:Suggestion}>("mail-detail",{id}).then(({suggestion:s})=>{if(!active)return;setSuggestion(s);setDraft({...initial,title:s.title,date:s.date||"",time:s.time||"",location:s.route||""});}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to open suggestion.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[]);
 async function act(action:"accept"|"dismiss"){
  if(!suggestion||busy||done)return;setBusy(true);setError("");
  try{await appointmentApi(action==="accept"?"mail-accept":"mail-dismiss",action==="accept"?{id:suggestion.id,appointment:draft}:{id:suggestion.id});setDone(action==="accept"?(suggestion.category==="expiration"||suggestion.category==="deadline"?"Reminder saved.":"Appointment saved."):"Suggestion dismissed.");setSuggestion(null);window.dispatchEvent(new Event("taurus:appointments-updated"));}
  catch(e){setError(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false);}
 }
 const deadline=suggestion?.category==="expiration"||suggestion?.category==="deadline";
 const dateOnly=deadline&&!suggestion?.time;
 return <main className={styles.page}><header className={styles.top}><Link href="/appointments"><ArrowLeft size={17}/> Appointments</Link><span>TAURUS OS / PRIVATE WORKSPACE</span></header>
 <section className={styles.reviewShell}>
 <div className={styles.heading}><div><small>EMAIL INTELLIGENCE / REVIEW</small><h1>Email review</h1><p>Review this suggestion before adding it to your schedule.</p></div><Mail size={28}/></div>
 {loading&&<p role="status">Loading suggestion…</p>}{error&&<p role="alert" className={styles.notice}>{error}</p>}
 {done&&<section className={styles.panel}><h2 role="status">{done}</h2><p>Your original email has not been changed.</p><Link className={styles.reviewLink} href="/appointments">Back to appointments</Link></section>}
 {suggestion&&<><section className={styles.panel}><div className={styles.reviewMeta}><span>{suggestion.provider==="gmail"?"Gmail":"Outlook / Hotmail"}</span><span>{suggestion.category==="expiration"?"Expiration":suggestion.category==="deadline"?"Deadline":suggestion.category==="meeting"?"Meeting proposal":suggestion.category==="change"?"Schedule change":suggestion.kind==="flight"?"Flight booking":suggestion.kind==="appointment"?"Possible appointment":"Notification"}</span><span>{new Date(suggestion.receivedAt).toLocaleString("en-GB",{timeZone:"Europe/Malta"})}</span></div><h2 className={styles.reviewTitle}>{suggestion.title}</h2>{suggestion.source?<><p><strong>From:</strong> {suggestion.source.sender||"Not available"}</p><p><strong>Subject:</strong> {suggestion.source.subject||"Not available"}</p></>:<small>Source details not recorded in this older suggestion.</small>}{suggestion.route&&<p>{suggestion.route}</p>}{suggestion.date&&<p>{suggestion.date} · {suggestion.time?suggestion.time+" (Malta)":dateOnly?"Date only — no exact time given":"Time to be confirmed"}</p>}<p>{suggestion.reviewReason}</p><small><ShieldCheck size={14} style={{verticalAlign:"middle"}}/> Extracted suggestion only. Check your original email for full details.</small></section>
 {suggestion.kind!=="notice"?<form className={styles.panel} onSubmit={e=>{e.preventDefault();void act("accept");}}><h2>{deadline?"Reminder details":"Appointment details"}</h2><div className={styles.fields}>
 <label>Title<input required maxLength={160} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label>
 <label>Location<input maxLength={240} value={draft.location} onChange={e=>setDraft(d=>({...d,location:e.target.value}))}/></label>
 <label>{deadline?"Due date":"Date"}<input required type="date" value={draft.date} onChange={e=>setDraft(d=>({...d,date:e.target.value}))}/></label>
 <label>{dateOnly?"Reminder reference time (Malta)":"Time (Malta)"}<input required type="time" value={draft.time} onChange={e=>setDraft(d=>({...d,time:e.target.value}))}/></label>
 </div>{dateOnly&&<p>No exact deadline time was given. Choose a time to anchor your reminders; it is not the actual expiration time.</p>}<label>Notes<textarea maxLength={1000} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label>
 <fieldset><legend>Telegram reminders (up to five)</legend><div className={styles.options}>{offsets.map(o=><label key={o.n}><input type="checkbox" checked={draft.reminderMinutes.includes(o.n)} disabled={busy||(!draft.reminderMinutes.includes(o.n)&&draft.reminderMinutes.length>=5)} onChange={e=>setDraft(d=>({...d,reminderMinutes:e.target.checked?[...d.reminderMinutes,o.n]:d.reminderMinutes.filter(n=>n!==o.n)}))}/>{dateOnly&&o.n===0?"At selected reminder time":o.label}</label>)}</div></fieldset>
 <div className={styles.reviewActions}><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Dismiss this suggestion?"))void act("dismiss");}}>Dismiss</button><button className={styles.primary} disabled={busy}>{busy?"Saving…":deadline?"Save reminder":"Add to appointments"}</button></div></form>:<div className={styles.reviewActions}><button disabled={busy} onClick={()=>void act("dismiss")}>Dismiss notification</button></div>}</>}
 <footer>TAURUS OS · PRIVATE EMAIL REVIEW · MALTA TIME</footer></section></main>;
}
