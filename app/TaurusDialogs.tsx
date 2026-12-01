"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode,type CSSProperties} from "react";
import {CalendarDays,X} from "lucide-react";
import styles from "./appointments.module.css";
type Options={title?:string;confirmLabel?:string;danger?:boolean};
type Request={message:string;title:string;confirmLabel:string;danger:boolean;notice:boolean};
type DialogApi={confirmAction:(message:string,options?:Options)=>Promise<boolean>;showNotice:(message:string,title?:string)=>Promise<boolean>};
const Context=createContext<DialogApi|null>(null);
const btn:CSSProperties={border:"1px solid #45453f",borderRadius:9,minHeight:44,padding:"9px 13px",font:"inherit",background:"#101010",color:"#f4f4f0",cursor:"pointer",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6};
const primary:CSSProperties={...btn,background:"#e8cf2a",color:"#151515",borderColor:"#e8cf2a",fontWeight:650};
const danger:CSSProperties={...btn,background:"#a83131",color:"#fff",borderColor:"#d65a5a",fontWeight:650};
export function TaurusDialogs({children}:{children:ReactNode}){
 const [request,setRequest]=useState<Request|null>(null);
 const resolver=useRef<((value:boolean)=>void)|null>(null),dialog=useRef<HTMLDialogElement>(null);
 const open=useCallback((r:Request)=>new Promise<boolean>(resolve=>{if(resolver.current){resolve(false);return;}resolver.current=resolve;setRequest(r);}),[]);
 const confirmAction=useCallback((message:string,options:Options={})=>open({message,title:options.title||"Confirm action",confirmLabel:options.confirmLabel||"Confirm",danger:!!options.danger,notice:false}),[open]);
 const showNotice=useCallback((message:string,title="Notice")=>open({message,title,confirmLabel:"OK",danger:false,notice:true}),[open]);
 const finish=useCallback((accepted:boolean)=>{const done=resolver.current;if(!done)return;resolver.current=null;if(dialog.current?.open)dialog.current.close();setRequest(null);done(accepted);},[]);
 useEffect(()=>{if(request&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[request]);
 useEffect(()=>()=>{const done=resolver.current;resolver.current=null;done?.(false);},[]);
 return <Context.Provider value={{confirmAction,showNotice}}>{children}
 <dialog ref={dialog} className={styles.reviewDialog} aria-labelledby="taurus-confirm-title" aria-describedby="taurus-confirm-message" onCancel={e=>{e.preventDefault();finish(false);}} onClick={e=>{if(e.target===e.currentTarget)finish(false);}}>
 {request&&<div className={styles.reviewDialogInner} style={{padding:20}}><header><h2 id="taurus-confirm-title">{request.title}</h2><button type="button" aria-label="Close dialog" style={btn} onClick={()=>finish(false)}><X size={18}/></button></header>
 <div id="taurus-confirm-message" className={styles.reviewDialogBody} style={{lineHeight:1.55,whiteSpace:"pre-wrap"}}>{request.message}</div>
 <div style={{display:"grid",gridTemplateColumns:request.notice?"1fr":"1fr 1fr",gap:10}}>{!request.notice&&<button type="button" autoFocus style={btn} onClick={()=>finish(false)}>Go back</button>}<button type="button" style={request.danger?danger:primary} autoFocus={request.notice} onClick={()=>finish(true)}>{request.confirmLabel}</button></div></div>}
 </dialog></Context.Provider>;
}
export function useTaurusDialogs(){const ctx=useContext(Context);if(!ctx)throw Error("TaurusDialogs provider is missing.");return ctx;}
function today(){const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Malta",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function monthStart(month:string){const [y,m]=month.split("-").map(Number);return new Date(Date.UTC(y,m-1,1));}
function dateLabel(date:string){return new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));}
export function TaurusDateField({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState(""),[month,setMonth]=useState(today().slice(0,7));
 const ref=useRef<HTMLDialogElement>(null);
 const start=()=>{const date=/^\d{4}-\d{2}-\d{2}$/.test(value)?value:today();setSelected(date);setMonth(date.slice(0,7));setOpen(true);};
 const close=()=>{if(ref.current?.open)ref.current.close();setOpen(false);};
 useEffect(()=>{if(open&&ref.current&&!ref.current.open)ref.current.showModal();},[open]);
 const first=monthStart(month),y=first.getUTCFullYear(),m=first.getUTCMonth(),blank=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 const shift=(n:number)=>setMonth(new Date(Date.UTC(y,m+n,1)).toISOString().slice(0,7));
 return <><button type="button" aria-haspopup="dialog" style={{...btn,width:"100%"}} onClick={start}><CalendarDays size={16} color="#e8cf2a"/>{value?dateLabel(value):"Select date"}</button>
 <dialog ref={ref} className={styles.reviewDialog} aria-label="Select date" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
 {open&&<div className={styles.reviewDialogInner}><header><h2>Select date</h2><button type="button" aria-label="Close calendar" style={btn} onClick={close}><X size={18}/></button></header><div className={styles.reviewDialogBody}><div className={styles.picker}>
 <div className={styles.pickerMonth}><button type="button" style={btn} aria-label="Previous month" onClick={()=>shift(-1)}>‹</button><strong>{new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(first)}</strong><button type="button" style={btn} aria-label="Next month" onClick={()=>shift(1)}>›</button></div>
 <div className={styles.pickerCalendar}>{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><span key={d}>{d}</span>)}{Array.from({length:blank},(_,i)=><span key={"blank-"+i}/>)}{Array.from({length:days},(_,i)=>{const d=month+"-"+String(i+1).padStart(2,"0");return <button key={d} type="button" aria-label={dateLabel(d)} aria-pressed={selected===d} aria-current={d===today()?"date":undefined} style={{...(selected===d?primary:btn),minWidth:0,minHeight:36,padding:2,fontSize:14,borderColor:selected===d||d===today()?"#e8cf2a":"transparent"}} onClick={()=>setSelected(d)}>{i+1}</button>;})}</div>
 </div></div><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}><button type="button" style={btn} onClick={()=>{onChange("");close();}}>Clear</button><button type="button" style={primary} onClick={()=>{onChange(selected);close();}}>Done</button></div></div>}
 </dialog></>;
}
