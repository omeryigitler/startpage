"use client";
import {useCallback,useEffect,useState} from "react";
import {Mail,ShieldCheck} from "lucide-react";
import {appointmentApi} from "./appointments-api";
import styles from "./appointments.module.css";
type Provider="gmail"|"outlook";
type Connection={provider:Provider;configured:boolean;connected:boolean;folderReady:boolean;lastScanAt:number|null;scanState:string};
type Suggestion={id:string;provider:Provider;title:string;kind:"appointment"|"notice";receivedAt:number};
const names={gmail:"Gmail",outlook:"Outlook / Hotmail"};
const states:Record<string,string>={not_connected:"Not connected",waiting:"Awaiting first scan",scanning:"Scanning selected folder",ready:"Ready",folder_required:"Create Taurus Review folder or label",connection_error:"Connection error — reconnect if needed"};
export default function EmailSuggestions({onReview}:{onReview:(title:string)=>void}){
  const [connections,setConnections]=useState<Connection[]>([]),[suggestions,setSuggestions]=useState<Suggestion[]>([]);
  const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[open,setOpen]=useState(false);
  const refresh=useCallback(async()=>{try{const r=await appointmentApi<{connections:Connection[];suggestions:Suggestion[]}>("mail-status");setConnections(r.connections);setSuggestions(r.suggestions);setError("");}catch(e){setError(e instanceof Error?e.message:"Email suggestions are unavailable.");}finally{setLoading(false);}},[]);
  useEffect(()=>{const url=new URL(window.location.href),result=url.searchParams.get("mail");if(result){setOpen(true);setNotice(result==="connected"?"Mailbox connected. The scheduled scan will check the selected folder after Telegram verification.":result==="connection_cancelled"?"Connection cancelled.":"Connection could not be completed. Check the provider configuration.");url.searchParams.delete("mail");window.history.replaceState(null,"",url.pathname+url.search+url.hash);}void refresh();const timer=window.setInterval(refresh,60000);return()=>window.clearInterval(timer);},[refresh]);
  async function run(fn:()=>Promise<void>){setBusy(true);setError("");setNotice("");try{await fn();await refresh();}catch(e){setError(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false);}}
  async function connect(provider:Provider){
    if(!window.confirm("Connect read-only message metadata? Taurus will scan only the Taurus Review label or folder. It will not read message bodies or attachments, send mail, or create appointments automatically. The provider permission covers mailbox metadata, not just this folder."))return;
    setBusy(true);setError("");
    try{const r=await appointmentApi<{url:string}>("mail-connect",{provider});const u=new URL(r.url);if(u.protocol!=="https:"||!["accounts.google.com","login.microsoftonline.com"].includes(u.hostname))throw Error("Invalid authorization destination.");window.location.assign(u.href);}catch(e){setError(e instanceof Error?e.message:"Connection failed.");setBusy(false);}
  }
  return <section className={styles.panel} aria-label="Email suggestions">
    <div className={styles.heading} style={{margin:0}}><div><h2><Mail size={17} style={{verticalAlign:"middle",marginRight:8}}/>Email Suggestions</h2><p>Read-only email alerts. Nothing is added to your calendar without your review.</p></div><button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{suggestions.length} pending · {open?"Close":"Open"}</button></div>
    {open&&<>
      <p><ShieldCheck size={15} style={{verticalAlign:"middle"}}/> Only subjects in the <strong>Taurus Review</strong> label or folder are checked. No message bodies, attachments or external AI processing.</p>
      {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
      {loading?<p>Checking connections...</p>:connections.map(c=><article key={c.provider} className={styles.record}><div className={styles.details}><h2>{names[c.provider]}</h2><p>{!c.configured?"Provider setup required":states[c.scanState]||"Unknown status"}{c.lastScanAt?" · Last scan "+new Date(c.lastScanAt).toLocaleString("en-GB",{timeZone:"Europe/Malta"}):""}</p></div>{c.connected?<button disabled={busy} onClick={()=>{if(window.confirm("Disconnect this mailbox from Taurus? Existing suggestions remain until dismissed."))void run(async()=>{await appointmentApi("mail-disconnect",{provider:c.provider});setNotice("Mailbox disconnected. You can revoke the app permission in the provider account settings.");});}}>Disconnect</button>:<button disabled={busy||!c.configured} onClick={()=>void connect(c.provider)}>Connect</button>}</article>)}
      <small>Zoho Mail is not available in this first release. One account per supported provider. Create the label or top-level folder and set provider rules for relevant senders. Verify Telegram to enable scheduled scans.</small>
      <div className={styles.actions}><button disabled={busy} onClick={()=>void refresh()}>Refresh</button></div>
      {suggestions.length===0?<p className={styles.empty}>No email suggestions to review.</p>:suggestions.map(s=><article key={s.id} className={styles.record}><div className={styles.details}><small>{names[s.provider]} · {s.kind==="appointment"?"Possible appointment":"Notification"} · {new Date(s.receivedAt).toLocaleString("en-GB",{timeZone:"Europe/Malta"})}</small><h2>{s.title}</h2><p>Confirm the date and time in your original email.</p></div><div className={styles.actions}>{s.kind==="appointment"&&<button disabled={busy} onClick={()=>onReview(s.title.slice(0,160))}>Review appointment</button>}<button disabled={busy} onClick={()=>void run(async()=>{await appointmentApi("mail-dismiss",{id:s.id});})}>Dismiss</button></div></article>)}
    </>}
  </section>;
}
