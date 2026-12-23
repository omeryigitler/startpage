"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode,type CSSProperties} from "react";
import {X} from "lucide-react";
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
