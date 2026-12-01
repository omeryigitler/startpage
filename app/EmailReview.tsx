"use client";
import {useTaurusDialogs} from "./TaurusDialogs";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Mail,ShieldCheck,CalendarDays,Clock,MapPin,Bell,Pencil,X} from "lucide-react";
import {appointmentApi} from "./appointments-api";
import type {Suggestion} from "./EmailSuggestions";
import styles from "./appointments.module.css";
const offsets=[{n:1440,label:"1 day before"},{n:60,label:"1 hour before"},{n:30,label:"30 minutes before"},{n:15,label:"15 minutes before"},{n:5,label:"5 minutes before"},{n:0,label:"At scheduled time"},{n:120,label:"2 hours before"},{n:2880,label:"2 days before"},{n:10080,label:"1 week before"}];
const initial={title:"",date:"",time:"",location:"",notes:"",reminderMinutes:[0]};
const pad=(n:number)=>String(n).padStart(2,"0");
function maltaToday(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Malta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function monthStart(value:string){const [y,m]=value.split("-").map(Number);return new Date(Date.UTC(y,m-1,1));}
function dateKey(d:Date){return d.toISOString().slice(0,10);}
function DatePicker({value,month,onMonth,onChange}:{value:string;month:string;onMonth:(v:string)=>void;onChange:(v:string)=>void}){
 const first=monthStart(month),y=first.getUTCFullYear(),m=first.getUTCMonth(),blank=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 const shift=(n:number)=>onMonth(dateKey(new Date(Date.UTC(y,m+n,1))).slice(0,7));
 return <div className={styles.picker}>
 <div className={styles.pickerMonth}><button type="button" aria-label="Previous month" onClick={()=>shift(-1)}>‹</button><strong>{new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(first)}</strong><button type="button" aria-label="Next month" onClick={()=>shift(1)}>›</button></div>
 <div className={styles.pickerCalendar}>{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day=><span key={day}>{day}</span>)}{Array.from({length:blank},(_,i)=><span key={"blank-"+i}/>)}{Array.from({length:days},(_,i)=>{const d=month+"-"+pad(i+1);return <button key={d} type="button" aria-label={readableDate(d)} disabled={d<maltaToday()} aria-pressed={value===d} aria-current={d===maltaToday()?"date":undefined} onClick={()=>onChange(d)}>{i+1}</button>;})}</div>
 </div>;
}
function TimePicker({hour,minute,onHour,onMinute}:{hour:string;minute:string;onHour:(v:string)=>void;onMinute:(v:string)=>void}){
 const column=(label:string,value:string,set:(v:string)=>void,limit:number)=><div className={styles.pickerTimeColumn}><label>{label}<input aria-label={label} type="text" inputMode="numeric" autoComplete="off" maxLength={2} value={value} onChange={e=>{if(/^\d{0,2}$/.test(e.target.value))set(e.target.value);}} onBlur={()=>{if(value!==""&&Number(value)<=limit)set(pad(Number(value)));}}/></label><div className={styles.pickerStepper}><button type="button" aria-label={"Decrease "+label.toLowerCase()} onClick={()=>set(pad((Number(value||0)+limit)%(limit+1)))}>−</button><button type="button" aria-label={"Increase "+label.toLowerCase()} onClick={()=>set(pad((Number(value||0)+1)%(limit+1)))}>+</button></div></div>;
 return <div className={styles.pickerTime}><div>{column("Hour",hour,onHour,23)}</div><b aria-hidden="true">:</b><div>{column("Minute",minute,onMinute,59)}</div></div>;
}
function readableDate(date:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return "Date not confirmed";const d=new Date(date+"T12:00:00Z");return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Malta"}).format(d):"Date not confirmed";}
function categoryLabel(s:Suggestion){return s.category==="expiration"?"Expiration":s.category==="deadline"?"Deadline":s.category==="meeting"?"Meeting proposal":s.category==="change"?"Schedule change":s.kind==="flight"?"Flight booking":s.kind==="appointment"?"Possible appointment":"Notification";}
export default function EmailReview(){
 const {confirmAction}=useTaurusDialogs();
 const [suggestion,setSuggestion]=useState<Suggestion|null>(null),[draft,setDraft]=useState(initial),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(""),[panel,setPanel]=useState<"source"|"edit"|"reminders"|"change"|null>(null);
 const [targetId,setTargetId]=useState(""),[changeAction,setChangeAction]=useState<"cancel"|"reschedule"|"">("");
 const selected=suggestion?.change?.candidates.find(a=>a.id===targetId);
 const [picker,setPicker]=useState<"date"|"time"|null>(null),[pickedDate,setPickedDate]=useState(""),[pickedMonth,setPickedMonth]=useState(""),[pickedHour,setPickedHour]=useState("00"),[pickedMinute,setPickedMinute]=useState("00");
 const openPicker=(kind:"date"|"time")=>{if(kind==="date"){const today=maltaToday();const d=draft.date&&draft.date>=today?draft.date:today;setPickedDate(d);setPickedMonth(d.slice(0,7));}else{const [h,m]=(draft.time||"00:00").split(":");setPickedHour(h);setPickedMinute(m);}setPicker(kind);};
 const validTime=/^\d{1,2}$/.test(pickedHour)&&/^\d{1,2}$/.test(pickedMinute)&&Number(pickedHour)<=23&&Number(pickedMinute)<=59;
 const applyPicker=()=>{if(picker==="date"&&pickedDate)setDraft(d=>({...d,date:pickedDate}));else if(picker==="time"&&validTime)setDraft(d=>({...d,time:pad(Number(pickedHour))+":"+pad(Number(pickedMinute))}));else return;setPicker(null);};
 const closePanel=()=>{setPicker(null);setPanel(null);};
 const dateField=(label:string)=><label>{label}<button className={styles.pickerTrigger} type="button" disabled={busy} aria-haspopup="dialog" onClick={()=>openPicker("date")}><CalendarDays size={16}/>{draft.date?new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(draft.date+"T12:00:00Z")):"Select date"}</button></label>;
 const timeField=(label:string)=><label>{label}<button className={styles.pickerTrigger} type="button" disabled={busy} aria-haspopup="dialog" onClick={()=>openPicker("time")}><Clock size={16}/>{draft.time||"Select time"}</button></label>;
 const dialogRef=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=dialogRef.current;if(!dialog)return;if(panel&&!dialog.open)dialog.showModal();else if(!panel&&dialog.open)dialog.close();},[panel]);
 useEffect(()=>{let active=true;const id=new URL(window.location.href).searchParams.get("id")||"";
  if(!/^[a-f0-9]{64}$/.test(id)){setError("Email suggestion not found.");setLoading(false);return;}
  void appointmentApi<{suggestion:Suggestion}>("mail-detail",{id}).then(({suggestion:s})=>{if(!active)return;setSuggestion(s);setTargetId(s.change?.matchedId||"");setChangeAction(s.change?.action||"");setDraft({...initial,title:s.title,date:s.date||"",time:s.time||"",location:s.location||s.route||""});}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to open suggestion.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[]);
 async function act(action:"accept"|"dismiss"){
  if(!suggestion||busy||done)return;
  if(action==="accept"&&suggestion.category!=="change"&&(!draft.title.trim()||!draft.date||!draft.time)){setPanel("edit");setError("Enter a title, date and time before confirming.");return;}
  if(action==="accept"&&suggestion.category!=="change"&&!draft.reminderMinutes.length){setError("Choose at least one reminder.");return;}
  let changePayload:unknown=null;
  if(action==="accept"&&suggestion.category==="change"){
    if(!selected||!changeAction){setError("Select the existing appointment and requested action.");return;}
    if(changeAction==="reschedule"&&(!draft.date||!draft.time)){setError("Enter the confirmed new date and Malta time.");return;}
    const summary=selected.title+" · "+selected.date+" "+selected.time;
    if(!await confirmAction(changeAction==="cancel"?"Cancel "+summary+" and its pending reminders?":"Reschedule "+summary+" to "+draft.date+" "+draft.time+" (Malta), keeping the existing reminder offsets?",{title:changeAction==="cancel"?"Cancel appointment":"Reschedule appointment",confirmLabel:changeAction==="cancel"?"Cancel appointment":"Reschedule",danger:changeAction==="cancel"}))return;
    changePayload={action:changeAction,appointmentId:selected.id,version:selected.version,date:draft.date,time:draft.time};
  }
  setBusy(true);setError("");
  try{const response=await appointmentApi<{message?:string}>(action==="accept"?"mail-accept":"mail-dismiss",action==="accept"?{id:suggestion.id,appointment:changePayload||draft}:{id:suggestion.id});setDone(action==="accept"?(response.message||(suggestion.category==="expiration"||suggestion.category==="deadline"?"Reminder saved.":"Appointment saved.")):"Suggestion dismissed.");setSuggestion(null);window.dispatchEvent(new Event("taurus:appointments-updated"));}
  catch(e){setError(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false);}
 }
 const deadline=suggestion?.category==="expiration"||suggestion?.category==="deadline",dateOnly=deadline&&!suggestion?.time;
 const dismiss=async()=>{if(await confirmAction("Dismiss this suggestion? Your email will not be changed.",{title:"Dismiss suggestion",confirmLabel:"Dismiss"}))await act("dismiss");};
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
 <div className={styles.reviewFact}><CalendarDays size={18}/><span>{suggestion.category==="change"?(draft.date?"New date: "+readableDate(draft.date):"Review the original schedule change"):readableDate(draft.date)}</span></div>
 <div className={styles.reviewFact}><Clock size={18}/><span>{draft.time?(dateOnly?"Reminder time: ":"")+draft.time+" · Malta":dateOnly?"Choose reminder time":"Time not confirmed"}</span></div>
 <div className={styles.reviewFact}><MapPin size={18}/><span className={styles.reviewEllipsis}>{draft.location||"Location not specified"}</span></div>
 <div className={styles.reviewSource}><strong>{suggestion.provider==="gmail"?"Gmail":"Outlook / Hotmail"}</strong>{suggestion.source?<><span className={styles.reviewEllipsis}>From: {suggestion.source.sender||"Not available"}</span><span className={styles.reviewEllipsis}>Subject: {suggestion.source.subject||"Not available"}</span></>:<span>Source details not recorded.</span>}<small>Received {new Date(suggestion.receivedAt).toLocaleString("en-GB",{timeZone:"Europe/Malta"})}</small></div>
 <button type="button" className={styles.reviewTextButton} aria-haspopup="dialog" onClick={()=>setPanel("source")}>Why this suggestion? · View details</button>
 </section></>}
 {!suggestion&&error&&<p role="alert" className={styles.reviewError}>{error}</p>}
 </div>
 {suggestion&&<div className={styles.reviewControls}>
 {suggestion.category==="change"&&suggestion.change?<form className={styles.reviewForm} noValidate onSubmit={e=>{e.preventDefault();void act("accept");}}>
 <section className={styles.reviewCard}>
 <h2><CalendarDays size={17}/> Existing appointment</h2>
 <div className={styles.reviewFact}><span className={styles.reviewEllipsis}>{selected?selected.date+" "+selected.time+" · "+selected.title:"Select an upcoming appointment"}</span></div>
 <small>{changeAction==="cancel"?"Cancel appointment":changeAction==="reschedule"?(draft.date&&draft.time?"New time: "+draft.date+" "+draft.time+" (Malta)":"New date and time required"):"Choose cancellation or reschedule"}</small>
 <button type="button" className={styles.reviewTextButton} aria-haspopup="dialog" disabled={busy} onClick={()=>setPanel("change")}><Pencil size={15}/> {selected?"Edit change details":"Select appointment and change"}</button>
 <p>{suggestion.change.matchedId?"A unique booking reference matched this appointment. Verify it against the original email.":suggestion.change.candidates.length?"No unique reference match. Select the correct appointment yourself.":"No upcoming appointments are available to change."}</p>
 <small>{changeAction==="cancel"?"Pending reminders will be cancelled.":changeAction==="reschedule"?"Existing reminder offsets will be preserved. Past offsets will be skipped.":"Nothing changes until you confirm."}</small>
 </section>
 <div className={styles.reviewEditRow}><button type="button" disabled={busy} onClick={dismiss}>Dismiss</button></div>
 {error&&<p role="alert" className={styles.reviewError}>{error}</p>}
 <button type="submit" className={styles.reviewConfirm} disabled={busy||!selected||!changeAction||(changeAction==="reschedule"&&(!draft.date||!draft.time))}>{busy?"Saving…":changeAction==="cancel"?"Confirm cancellation":changeAction==="reschedule"?"Confirm reschedule":"Confirm change"}</button>
 </form>:suggestion.kind!=="notice"?<form className={styles.reviewForm} noValidate onSubmit={e=>{e.preventDefault();void act("accept");}}>
 <section className={styles.reviewCard}><h2><Bell size={17}/> Remind me</h2><div className={styles.reviewChoices}>{offsets.slice(0,6).map(choice)}</div><button className={styles.reviewTextButton} type="button" aria-haspopup="dialog" onClick={()=>setPanel("reminders")}>More options{draft.reminderMinutes.some(n=>offsets.slice(6).some(o=>o.n===n))?" · Additional reminder selected":""}</button></section>
 <div className={styles.reviewEditRow}><button type="button" aria-haspopup="dialog" onClick={()=>setPanel("edit")}><Pencil size={15}/> {needsDetails?"Complete details":"Edit details"}</button><button type="button" disabled={busy} onClick={dismiss}>Dismiss</button></div>
 {error&&<p role="alert" className={styles.reviewError}>{error}</p>}
 <button type="submit" className={styles.reviewConfirm} disabled={busy}>{busy?"Saving…":deadline?"Save reminder":"Confirm & schedule"}</button></form>:<><button type="button" className={styles.reviewConfirm} disabled={busy} onClick={dismiss}>Dismiss notification</button>{error&&<p role="alert" className={styles.reviewError}>{error}</p>}</>}
 </div>}
 <footer><ShieldCheck size={14}/> Private workspace · Malta time</footer>
 </section>
 <dialog ref={dialogRef} className={styles.reviewDialog} aria-labelledby="email-review-dialog-title" onClose={closePanel} onCancel={e=>{e.preventDefault();if(picker)setPicker(null);else closePanel();}} onClick={e=>{if(e.target===e.currentTarget){if(picker)setPicker(null);else closePanel();}}}>
 {suggestion&&panel&&<div className={styles.reviewDialogInner}>
 <header><h2 id="email-review-dialog-title">{picker==="date"?"Select date":picker==="time"?"Select time (Malta)":panel==="source"?"Suggestion details":panel==="change"?"Confirm change details":panel==="edit"?(deadline?"Reminder details":"Appointment details"):"Reminder options"}</h2><button type="button" aria-label={picker?"Back to details":"Close dialog"} onClick={()=>picker?setPicker(null):closePanel()}>{picker?<ArrowLeft size={20}/>:<X size={20}/>}</button></header>
 <div className={styles.reviewDialogBody}>
 {picker==="date"?<DatePicker value={pickedDate} month={pickedMonth} onMonth={setPickedMonth} onChange={setPickedDate}/>:picker==="time"?<TimePicker hour={pickedHour} minute={pickedMinute} onHour={setPickedHour} onMinute={setPickedMinute}/>:panel==="source"?<><h3>{draft.title}</h3><p><strong>Location:</strong> {draft.location||"Not specified"}</p><p><strong>From:</strong> {suggestion.source?.sender||"Not available"}</p><p><strong>Subject:</strong> {suggestion.source?.subject||"Not available"}</p><p>{suggestion.reviewReason}</p><p>Confirm the date, timezone and intent against the original email.</p></>:panel==="change"&&suggestion.change?<> <div className={styles.reviewFields}>
 <label className={styles.reviewWide}>Appointment<select value={targetId} disabled={busy} onChange={e=>setTargetId(e.target.value)}><option value="">Select appointment</option>{suggestion.change.candidates.map(a=><option key={a.id} value={a.id}>{a.date} {a.time} · {a.title}{a.linked?" · linked reference":""}</option>)}</select></label>
 <label className={styles.reviewWide}>Action<select value={changeAction} disabled={busy||!!suggestion.change.action} onChange={e=>setChangeAction(e.target.value as "cancel"|"reschedule"|"")}><option value="">Choose action</option><option value="cancel">Cancel appointment</option><option value="reschedule">Reschedule appointment</option></select></label>
 {changeAction==="reschedule"&&<>{dateField("New date")}{timeField("New time (Malta)")}</>}
 </div><p>Check the original email. Nothing changes until you confirm on the review screen.</p></>:panel==="reminders"?<div className={styles.reviewChoices}>{offsets.map(choice)}</div>:<>
 <div className={styles.reviewFields}>
 <label>Title<input maxLength={160} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label>
 <label>Location<input maxLength={240} value={draft.location} onChange={e=>setDraft(d=>({...d,location:e.target.value}))}/></label>
 {dateField(deadline?"Due date":"Date")}
 {timeField(dateOnly?"Reminder reference time (Malta)":"Time (Malta)")}
 <label className={styles.reviewWide}>Notes<textarea maxLength={1000} rows={2} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label>
 </div>{dateOnly&&<p>The selected time anchors your reminders; it is not the actual expiration time.</p>}</>}
 </div>
 <button type="button" className={styles.reviewConfirm} disabled={picker==="time"&&!validTime||picker==="date"&&pickedDate<maltaToday()} onClick={()=>{if(picker){applyPicker();return;}if(panel==="edit"&&!needsDetails||panel==="change")setError("");closePanel();}}>Done</button>
 </div>}
 </dialog>
 </main>;
}
