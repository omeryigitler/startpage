"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,CloudSun,TrendingUp,Clock3,CalendarDays,RefreshCw} from "lucide-react";
import {defaultConfig,normalizeEnglishConfig,type StartpageConfig} from "./startpage-config";
import styles from "./daily.module.css";

type View="weather"|"markets"|"time";
type Weather={temp:number;feels:number;text:string;high:number;low:number;rain:number;wind:number};
type Quote={value:string;change:string};
const sections=[{href:"/daily/weather",title:"Weather",Icon:CloudSun,view:"weather"},{href:"/daily/markets",title:"Markets",Icon:TrendingUp,view:"markets"},{href:"/appointments",title:"Appointments",Icon:CalendarDays,view:"appointments"},{href:"/daily/time",title:"System Time",Icon:Clock3,view:"time"}] as const;
const cityKey=(city:StartpageConfig["cities"][number])=>city.name+"-"+city.country;
const metric=(n:number|undefined,suffix:string)=>typeof n==="number"&&Number.isFinite(n)?n+suffix:"—";
const formatClock=(now:Date,zone:string,options:Intl.DateTimeFormatOptions)=>{try{return new Intl.DateTimeFormat("en-GB",{...options,timeZone:zone}).format(now);}catch{return "—";}};

export default function DailyDetail({view}:{view:View}){
  const [config,setConfig]=useState<StartpageConfig>(defaultConfig),[configured,setConfigured]=useState(false),[configWarning,setConfigWarning]=useState(false);
  const [weather,setWeather]=useState<Record<string,Weather>>({}),[quotes,setQuotes]=useState<Record<string,Quote>>({});
  const [loading,setLoading]=useState(true),[error,setError]=useState(""),[refresh,setRefresh]=useState(0),[updated,setUpdated]=useState<number|null>(null);
  const [now,setNow]=useState<Date|null>(null);
  useEffect(()=>{let active=true;async function load(){
    let fallback=defaultConfig;
    try{const raw=localStorage.getItem("startpage-config-v1");if(raw)fallback=normalizeEnglishConfig({...defaultConfig,...JSON.parse(raw)});}catch{}
    try{const response=await fetch("/api/state",{cache:"no-store"});const data=await response.json();if(!response.ok)throw Error("Configuration unavailable");if(data.hasStoredState&&data.config)fallback=normalizeEnglishConfig(data.config);}catch{if(active)setConfigWarning(true);}
    if(active){setConfig(fallback);setConfigured(true);}
  }void load();return()=>{active=false;};},[]);
  useEffect(()=>{if(view!=="time")return;const tick=()=>setNow(new Date());tick();const id=window.setInterval(tick,1000);return()=>window.clearInterval(id);},[view]);
  useEffect(()=>{if(!configured||view==="time")return;const controller=new AbortController();let active=true;
    async function load(){setLoading(true);setError("");try{
      if(view==="weather"){const results=await Promise.allSettled(config.cities.map(async city=>{const params=new URLSearchParams({lat:String(city.latitude),lon:String(city.longitude),timezone:city.timezone||"auto"});const response=await fetch("/api/weather?"+params,{signal:controller.signal});if(!response.ok)throw Error("Weather unavailable");return [cityKey(city),await response.json() as Weather] as const;}));if(!active)return;const entries=results.flatMap(r=>r.status==="fulfilled"?[r.value]:[]);setWeather(Object.fromEntries(entries));if(entries.length<config.cities.length)setError("Some weather data is unavailable.");if(entries.length)setUpdated(Date.now());}
      else{const symbols=config.markets.map(item=>item.symbol).filter(Boolean).join(",");const response=await fetch("/api/markets?symbols="+encodeURIComponent(symbols),{signal:controller.signal});if(!response.ok)throw Error("Market data unavailable");const data=await response.json() as Record<string,Quote>;if(!active)return;setQuotes(data);if(Object.keys(data).length)setUpdated(Date.now());if(config.markets.some(item=>!data[item.symbol]))setError("Some market quotes are unavailable.");}
    }catch{if(active)setError("Unable to load current data. Try refreshing.");}finally{if(active)setLoading(false);}}
    void load();return()=>{active=false;controller.abort();};},[configured,config,view,refresh]);
  const selected=sections.find(s=>s.view===view)!;
  const Icon=selected.Icon;
  return <main className={styles.page}><header className={styles.top}><Link href="/#daily"><ArrowLeft size={17}/> Daily</Link><span>TAURUS OS / PERSONAL WORKSPACE</span></header>
    <section className={styles.shell}><div className={styles.heading}><div><small>DAILY / EUROPE · MALTA</small><h1><Icon size={30}/>{selected.title}</h1></div>{view!=="time"&&<button type="button" disabled={!configured||loading} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16}/> Refresh</button>}</div>
    <nav className={styles.nav} aria-label="Daily navigation">{sections.map(s=><Link key={s.href} href={s.href} aria-current={s.view===view?"page":undefined}><s.Icon size={16}/>{s.title}</Link>)}</nav>
    {configWarning&&<p role="status" className={styles.notice}>Saved configuration could not be refreshed. Showing locally available settings.</p>}
    {view!=="time"&&<><p className={styles.status} role="status">{!configured||loading?"Loading data…":updated?"Last loaded "+formatClock(new Date(updated),"Europe/Malta",{hour:"2-digit",minute:"2-digit"})+" · Malta · provider data may be cached":"No data loaded yet"}</p>{error&&<p role="alert" className={styles.notice}>{error}</p>}</>}
    {view==="weather"&&configured&&<div className={styles.grid}>{config.cities.map(city=>{const w=weather[cityKey(city)];return <article className={styles.card} key={cityKey(city)}><div className={styles.cardHeader}><div><h2>{city.name}</h2><small>{city.country}</small></div><CloudSun size={24}/></div><div className={styles.reading}>{metric(w?.temp,"°C")}</div><p>{w?.text|| (loading?"Loading…":"Unavailable")}</p><dl className={styles.facts}><div><dt>Feels like</dt><dd>{metric(w?.feels,"°C")}</dd></div><div><dt>High / low</dt><dd>{metric(w?.high,"°")} / {metric(w?.low,"°")}</dd></div><div><dt>Rain probability</dt><dd>{metric(w?.rain,"%")}</dd></div><div><dt>Wind</dt><dd>{metric(w?.wind," km/h")}</dd></div></dl></article>;})}{!config.cities.length&&<p>No cities configured.</p>}</div>}
    {view==="markets"&&configured&&<div className={styles.grid}>{config.markets.map(item=>{const quote=quotes[item.symbol];return <article className={styles.card} key={item.symbol}><div className={styles.cardHeader}><div><h2>{item.symbol}</h2><small>{item.name}</small></div><TrendingUp size={22}/></div><div className={styles.reading}>{quote?.value||"—"}</div><p className={quote?.change?.startsWith("-")?styles.negative:quote?.change?styles.positive:undefined}>{quote?.change|| (loading?"Loading…":"Unavailable")}</p></article>;})}{!config.markets.length&&<p>No markets configured.</p>}</div>}
    {view==="time"&&<article className={styles.clock}><Clock3 size={28}/><strong>{now?formatClock(now,"Europe/Malta",{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"—:—:—"}</strong><p>{now?formatClock(now,"Europe/Malta",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"Loading time…"}</p><small>Europe/Malta · local time</small></article>}
    <footer>TAURUS OS · DAILY</footer></section></main>;
}
