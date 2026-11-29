"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Mail,ShieldCheck,CalendarDays,Clock,MapPin,Bell,Pencil,X} from "lucide-react";
import {appointmentApi} from "./appointments-api";
import type {Suggestion} from "./EmailSuggestions";
import styles from "./appointments.module.css";
const offsets=[{n:1440,label:"1 day before"},{n:60,label:"1 hour before"},{n:30,label:"30 minutes before"},{n:15,label:"15 minutes before"},{n:0,label:"At scheduled time"},{n:120,label:"2 hours before"},{n:2880,label:"2 days before"},{n:10080,label:"1 week before"}];
const initial={title:"",date:"",time:"",location:"",notes:"",reminderMinutes:[0]};
function readableDate(date:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return "Date not confirmed";const d=new Date(date+"T12:00:00Z");return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Malta"}).format(d):"Date not confirmed";}
function categoryLabel(s:Suggestion){return s.category==="expiration"?"Expiration":s.category==="deadline"?"Deadline":s.category==="meeting"?"Meeting proposal":s.category==="change"?"Schedule change":s.kind==="flight"?"Flight booking":s.kind==="appointment"?"Possible appointment":"Notification";}
export default function EmailReview(){
 const [suggestion,setSuggestion]=useState<Suggestion|null>(null),[draft,setDraft]=useState(initial),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(""),[panel,setPanel]=useState<"source"|"edit"|"reminders"|null>(null);
 const dialogRef=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=dialogRef.current;if(!dialog)return;if(panel&&!dialog.open)dialog.showModal();else if(!panel&&dialog.open)dialog.close();},[panel]);
 useEffect(()=>{let active=true;const id=new URL(window.location.href).searchParams.get("id")||"";
  if(!/^[a-f0-9]{64}$/.test(id)){setError("Email suggestion not found.");setLoading(false);return;}
  void appointmentApi<{suggestion:Suggestion}>("mail-detail",{id}).then(({suggestion:s})=>{if(!active)return;setSuggestion(s);setDraft({...initial,title:s.title,date:s.date||"",time:s.time||"",location:s.location||s.route||""});}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to open suggestion.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[]);
 async function act(action:"accept"|"dismiss"){
  if(!suggestion||busy||done)return;
  if(action==="accept"&&(!draft.title.trim()||!draft.date||!draft.time)){setPanel("edit");setError("Enter a title, date and time before confirming.");return;}
  if(action==="accept"&&!draft.reminderMinutes.length){setError("Choose at least one reminder.");return;}
  setBusy(true);setError("");
  try{await appointmentApi(action==="accept"?"mail-accept":"mail-dismiss",action==="accept"?{id:suggestion.id,appointment:draft}:{id:suggestion.id});setDone(action==="accept"?(suggestion.category==="expiration"||suggestion.category==="deadline"?"Reminder saved.":"Appointment saved."):"Suggestion dismissed.");setSuggestion(null);window.dispatchEvent(new Event("taurus:appointments-updated"));}
  catch(e){setError(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false);}
 }
 const deadline=suggestion?.category==="expiration"||suggestion?.category==="deadline",dateOnly=deadline&&!suggestion?.time;
 const dismiss=()=>{if(window.confirm("Dismiss this suggestion?"))void act("dismiss");};
 const needsDetails=!draft.date||!draft.time||!draft.title.trim();
 const toggleReminder=(n:number,checked:boolean)=>setDraft(d=>({...d,reminderMinutes:checked?[...new Set([...d.reminderMinutes,n])]:d.reminderMinutes.filter(v=>v!==n)}));
 const choice=(o:{n:number;label:string})=><label key={o.n}><input type="checkbox" checked={draft.reminderMinutes.includes(o.n)} disabled={busy||(!draft.reminderMinutes.includes(o.n)&&draft.reminderMinutes.length>=5)} onChange={e=>toggleReminder(o.n,e.target.checked)}/>{dateOnly&&o.n===0?"At selected reminder time":o.label}</label>;
 return <main className={styles.reviewPage}>
 <header className={styles.reviewTop}><Link href="/appointments/suggestions"><ArrowLeft size={17}/> Suggestions</Link><span>TAURUS OS</span></header>
 <section className={styles.compactReview}>
 <div className={styles.reviewSummary}>
 <div className={styles.reviewHeader}><span>EMAIL INTELLIGENCE / REVIEW</span><Mail size={18}/></div>
 {loading&&<p role="status">Loading suggestion…</p>}
 {done&&<section className={styles.reviewCard}><h1 role="status">{done}</h1><p>Your original email has not been changed.</p><Link className={styles.reviewLink} href="/appointments/suggestions">Back to suggestions</Link></section>}
 {suggestion&&<><h1 className={styles.reviewHeadline}>{draft.title}</h1><p className={styles.reviewCategory}>{categoryLabel(suggestion)} · Confirmation required</p>
 <section className={styles.reviewCard} aria-label="Detected details">
 <div className={styles.reviewFact}><CalendarDays size={18}/><span>{readableDate(draft.date)}</span></div>
 <div className={styles.reviewFact}><Clock size={18}/><span>{draft.time?(dateOnly?"Reminder time: ":"")+draft.time+" · Malta":dateOnly?"Choose reminder time":"Time not confirmed"}</span></div>
 <div className={styles.reviewFact}><MapPin size={18}/><span className={styles.reviewEllipsis}>{draft.location||"Location not specified"}</span></div>
 <div className={styles.reviewSource}><strong>{suggestion.provider==="gmail"?"Gmail":"Outlook / Hotmail"}</strong>{suggestion.source?<><span className={styles.reviewEllipsis}>From: {suggestion.source.sender||"Not available"}</span><span className={styles.reviewEllipsis}>Subject: {suggestion.source.subject||"Not available"}</span></>:<span>Source details not recorded.</span>}<small>Received {new Date(suggestion.receivedAt).toLocaleString("en-GB",{timeZone:"Europe/Malta"})}</small></div>
 <button type="button" className={styles.reviewTextButton} aria-haspopup="dialog" onClick={()=>setPanel("source")}>Why this suggestion? · View details</button>
 </section></>}
 {!suggestion&&error&&<p role="alert" className={styles.reviewError}>{error}</p>}
 </div>
 {suggestion&&<div className={styles.reviewControls}>
 {suggestion.kind!=="notice"?<form className={styles.reviewForm} noValidate onSubmit={e=>{e.preventDefault();void act("accept");}}>
 <section className={styles.reviewCard}><h2><Bell size={17}/> Remind me</h2><div className={styles.reviewChoices}>{offsets.slice(0,5).map(choice)}</div><button className={styles.reviewTextButton} type="button" aria-haspopup="dialog" onClick={()=>setPanel("reminders")}>More options{draft.reminderMinutes.some(n=>offsets.slice(5).some(o=>o.n===n))?" · Additional reminder selected":""}</button></section>
 <div className={styles.reviewEditRow}><button type="button" aria-haspopup="dialog" onClick={()=>setPanel("edit")}><Pencil size={15}/> {needsDetails?"Complete details":"Edit details"}</button><button type="button" disabled={busy} onClick={dismiss}>Dismiss</button></div>
 {error&&<p role="alert" className={styles.reviewError}>{error}</p>}
 <button type="submit" className={styles.reviewConfirm} disabled={busy}>{busy?"Saving…":deadline?"Save reminder":"Confirm & schedule"}</button></form>:<><button type="button" className={styles.reviewConfirm} disabled={busy} onClick={dismiss}>Dismiss notification</button>{error&&<p role="alert" className={styles.reviewError}>{error}</p>}</>}
 </div>}
 <footer><ShieldCheck size={14}/> Private workspace · Malta time</footer>
 </section>
 <dialog ref={dialogRef} className={styles.reviewDialog} aria-labelledby="email-review-dialog-title" onClose={()=>setPanel(null)} onCancel={()=>setPanel(null)} onClick={e=>{if(e.target===e.currentTarget)setPanel(null);}}>
 {suggestion&&panel&&<div className={styles.reviewDialogInner}>
 <header><h2 id="email-review-dialog-title">{panel==="source"?"Suggestion details":panel==="edit"?(deadline?"Reminder details":"Appointment details"):"Reminder options"}</h2><button type="button" aria-label="Close dialog" onClick={()=>setPanel(null)}><X size={20}/></button></header>
 <div className={styles.reviewDialogBody}>
 {panel==="source"?<><h3>{draft.title}</h3><p><strong>Location:</strong> {draft.location||"Not specified"}</p><p><strong>From:</strong> {suggestion.source?.sender||"Not available"}</p><p><strong>Subject:</strong> {suggestion.source?.subject||"Not available"}</p><p>{suggestion.reviewReason}</p><p>Confirm the date, timezone and intent against the original email.</p></>:panel==="reminders"?<div className={styles.reviewChoices}>{offsets.map(choice)}</div>:<>
 <div className={styles.reviewFields}>
 <label>Title<input maxLength={160} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label>
 <label>Location<input maxLength={240} value={draft.location} onChange={e=>setDraft(d=>({...d,location:e.target.value}))}/></label>
 <label>{deadline?"Due date":"Date"}<input type="date" value={draft.date} onChange={e=>setDraft(d=>({...d,date:e.target.value}))}/></label>
 <label>{dateOnly?"Reminder reference time (Malta)":"Time (Malta)"}<input type="time" value={draft.time} onChange={e=>setDraft(d=>({...d,time:e.target.value}))}/></label>
 <label className={styles.reviewWide}>Notes<textarea maxLength={1000} rows={2} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label>
 </div>{dateOnly&&<p>The selected time anchors your reminders; it is not the actual expiration time.</p>}</>}
 </div>
 <button type="button" className={styles.reviewConfirm} onClick={()=>{if(panel==="edit"&&!needsDetails)setError("");setPanel(null);}}>Done</button>
 </div>}
 </dialog>
 </main>;
}
