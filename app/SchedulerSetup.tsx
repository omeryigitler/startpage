"use client";
import {useTaurusDialogs} from "./TaurusDialogs";
import {useEffect,useRef,useState} from "react";
import {appointmentApi} from "./appointments-api";
import styles from "./appointments.module.css";
const endpoint="https://omeryigitler.com/api/agent?action=appointment-cron";
export default function SchedulerSetup({verified,configured,available,onChanged}:{verified:boolean;configured:boolean;available:boolean;onChanged:()=>Promise<void>}){
 const {confirmAction}=useTaurusDialogs();
  const key=useRef("");
  const [hasKey,setHasKey]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[error,setError]=useState("");
  useEffect(()=>{if(!hasKey)return;const timer=window.setTimeout(()=>{key.current="";setHasKey(false);},5*60000);return()=>window.clearTimeout(timer);},[hasKey]);
  useEffect(()=>()=>{key.current="";},[]);
  if(!available)return null;
  async function generate(){
    if(configured&&!await confirmAction("Rotate the scheduler key? The previous key will stop working immediately.",{title:"Rotate scheduler key",confirmLabel:"Rotate key",danger:true}))return;
    setBusy(true);setError("");setStatus("");key.current="";setHasKey(false);
    try{const result=await appointmentApi<{authorization:string}>("scheduler-key",{});if(!/^Bearer taurus_cron_[A-Za-z0-9_-]{43}$/.test(result.authorization))throw Error("Invalid scheduler response.");key.current=result.authorization;setHasKey(true);setStatus("Key created. Copy it once before leaving this page.");await onChanged();}
    catch(e){setError(e instanceof Error?e.message:"Unable to create scheduler key.");}
    finally{setBusy(false);}
  }
  async function copy(){
    try{if(!key.current)throw Error("Key is unavailable. Rotate it to create another.");await navigator.clipboard.writeText(key.current);key.current="";setHasKey(false);setStatus("Authorization header copied. Paste it only into the scheduler's secret configuration.");}
    catch(e){setError(e instanceof Error?e.message:"Clipboard unavailable. Try again.");}
  }
  async function revoke(){
    if(!await confirmAction("Revoke the external scheduler key? Its automatic requests will stop.",{title:"Revoke scheduler key",confirmLabel:"Revoke key",danger:true}))return;
    setBusy(true);setError("");setStatus("");key.current="";setHasKey(false);
    try{await appointmentApi("scheduler-revoke",{});await onChanged();setStatus("External scheduler key revoked.");}
    catch(e){setError(e instanceof Error?e.message:"Unable to revoke key.");}
    finally{setBusy(false);}
  }
  return <section className={styles.panel}><h2>Independent scheduler</h2><p>Schedule reminders even when this browser is closed. An independent HTTPS scheduler is required.</p><small>Credential: {configured?"Created":"Not configured"} · Telegram: {verified?"Verified":"Verification required"}</small>
    <details><summary>One-time setup</summary><p>Use a trusted external scheduler. Configure a GET request every minute to:</p><code style={{overflowWrap:"anywhere"}}>{endpoint}</code><p>Set the secret Authorization header to the generated value. For Cloudflare Workers, use a secret environment variable and a scheduled handler. Never put the key in a URL or source code.</p><a href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Open Cloudflare dashboard</a></details>
    <div className={styles.actions}><button disabled={busy||!verified||hasKey} onClick={()=>void generate()}>{configured?"Rotate scheduler key":"Create scheduler key"}</button>{hasKey&&<button className={styles.primary} onClick={()=>void copy()}>Copy authorization header</button>}{configured&&<button disabled={busy} onClick={()=>void revoke()}>Revoke key</button>}</div>
    {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}
    <small>Only a hash is stored. The key is not displayed or saved in browser storage. A created key alone does not confirm automatic execution.</small>
  </section>;
}
