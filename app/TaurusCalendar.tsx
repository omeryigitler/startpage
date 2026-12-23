"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from "lucide-react";
import styles from "./appointments.module.css";

const firstDay = "0001-01-01", lastDay = "9999-12-31";
const key = (d: Date) => d.toISOString().slice(0, 10);
const asDate = (day: string) => new Date(day + "T12:00:00Z");
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const dateLabel = (day: string) => dayFormat.format(asDate(day));

export function maltaToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Malta", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const fields = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return fields.year + "-" + fields.month + "-" + fields.day;
}

export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < firstDay) return false;
  const parsed = asDate(value);
  return Number.isFinite(parsed.getTime()) && key(parsed) === value;
}

type Limits = { min?: string; max?: string };
type Selection = { value: string; onChange: (day: string) => void };
function clamp(day: string, min: string, max: string) {
  return day < min ? min : day > max ? max : day;
}
function adjacent(day: string, months: number) {
  const date = asDate(day);
  const number = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + months, 1);
  if (date.getUTCFullYear() < 1) return firstDay;
  if (date.getUTCFullYear() > 9999) return lastDay;
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(number, date.getUTCDate()));
  return key(date);
}

// Selection is a draft. Moving through the grid never commits a form value.
export function TaurusCalendar({value, onChange, min = firstDay, max = lastDay}: Selection & Limits) {
  const today = maltaToday();
  const [cursor, setCursor] = useState(() => clamp(validDay(value) ? value : today, min, max));
  const month = cursor.slice(0, 7);
  const first = asDate(month + "-01");
  const blank = (first.getUTCDay() + 6) % 7;
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const grid = useRef<HTMLDivElement>(null);
  const focusGrid = useRef(false);
  useEffect(() => {
    if (focusGrid.current) grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
    focusGrid.current = false;
  }, [cursor]);
  function move(event: KeyboardEvent<HTMLButtonElement>, day: string) {
    const delta: Record<string, number> = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 };
    let next: string;
    if (event.key === "PageUp" || event.key === "PageDown") {
      next = adjacent(day, (event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1));
    } else if (Object.hasOwn(delta, event.key)) {
      const d = asDate(day);
      d.setUTCDate(d.getUTCDate() + delta[event.key]);
      next = d.getUTCFullYear() < 1 ? firstDay : d.getUTCFullYear() > 9999 ? lastDay : key(d);
    } else return;
    event.preventDefault();
    event.stopPropagation();
    next = clamp(next, min, max);
    focusGrid.current = next !== cursor;
    setCursor(next);
  }
  function navigation(offset: number, label: string, Icon: typeof ChevronLeft) {
    const next = clamp(adjacent(cursor, offset), min, max);
    return <button type="button" aria-label={label} disabled={next.slice(0,7) === month}
      onClick={() => setCursor(next)}><Icon size={17} aria-hidden="true" /></button>;
  }
  return <div className={styles.picker}>
    <div className={styles.pickerMonth}>
      {navigation(-12, "Previous year", ChevronsLeft)}
      {navigation(-1, "Previous month", ChevronLeft)}
      <strong aria-live="polite">{monthFormat.format(first)}</strong>
      {navigation(1, "Next month", ChevronRight)}
      {navigation(12, "Next year", ChevronsRight)}
    </div>
    <div className={styles.pickerCalendar} ref={grid}>
      {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => <span key={day}>{day}</span>)}
      {Array.from({ length: blank }, (_,i) => <span key={"blank-"+i} />)}
      {Array.from({ length: last.getUTCDate() }, (_,i) => {
        const day = month + "-" + String(i+1).padStart(2,"0");
        return <button type="button" key={day} aria-label={dateLabel(day)} tabIndex={cursor === day ? 0 : -1}
          disabled={day < min || day > max} aria-current={day === today ? "date" : undefined}
          aria-pressed={day === value} onKeyDown={event => move(event,day)}
          onClick={() => {setCursor(day); onChange(day);}}>{i+1}</button>;
      })}
    </div>
    {today >= min && today <= max && <button className={styles.pickerToday} type="button"
      onClick={() => { setCursor(today); onChange(today); }}>Today · {dateLabel(today)}</button>}
  </div>;
}

export type DateOptions = Limits & { value: string; required?: boolean };
export function TaurusDateDialog({value, min = firstDay, max = lastDay, required, onFinish}:
  DateOptions & { onFinish: (day: string | null) => void }) {
  const [selected, setSelected] = useState(() => clamp(validDay(value) ? value : maltaToday(), min, max));
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus({preventScroll:true});
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={styles.reviewDialog + " " + styles.dateDialog} aria-label="Select date"
    onCancel={event => {event.preventDefault(); onFinish(null);}}
    onClick={event => {if (event.target === event.currentTarget) onFinish(null);}}>
    <div className={styles.reviewDialogInner}>
      <header><h2>Select date</h2><button type="button" aria-label="Close calendar" onClick={() => onFinish(null)}><X size={18}/></button></header>
      <div className={styles.reviewDialogBody}>
        <TaurusCalendar value={selected} min={min} max={max} onChange={setSelected} />
      </div>
      <div className={styles.dateActions}>
        {!required && <button type="button" onClick={() => onFinish("")}>Clear</button>}
        <button type="button" className={styles.primary} onClick={() => onFinish(selected)}>Done</button>
      </div>
    </div>
  </dialog>;
}

export function TaurusDateField({value, onChange}: Selection) {
  const [open, setOpen] = useState(false);
  return <>
    <button className={styles.dateTrigger} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <CalendarDays size={16} aria-hidden="true"/>{validDay(value) ? dateLabel(value) : "Select date"}
    </button>
    {open && <TaurusDateDialog value={value} onFinish={day => {setOpen(false); if (day !== null) onChange(day);}}/>}
  </>;
}
