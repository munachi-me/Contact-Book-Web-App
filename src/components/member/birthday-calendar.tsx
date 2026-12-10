"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Cake, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type Birthday = { id: string; firstName: string; lastName: string | null; displayName: string | null; birthday: string; date: string; daysUntil: number };
const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function BirthdayCalendar({ birthdays, today, timezone }: { birthdays: Birthday[]; today: string; timezone: string }) {
  const todayDate = new Date(`${today}T12:00:00`);
  const [year, setYear] = useState(todayDate.getFullYear());
  const [month, setMonth] = useState(todayDate.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(todayDate.getDate());
  const monthName = new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(year, month, 1));
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayMonday = (new Date(year, month, 1).getDay() + 6) % 7;
  const calendarCells = [...Array(firstDayMonday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const birthdaysByDay = useMemo(() => {
    const map = new Map<number, Birthday[]>();
    for (const person of birthdays) {
      const [, personMonth, personDay] = person.birthday.split("-").map(Number);
      if (personMonth !== month + 1 || !personDay) continue;
      map.set(personDay, [...(map.get(personDay) ?? []), person]);
    }
    return map;
  }, [birthdays, month]);
  const selected = selectedDay ? birthdaysByDay.get(selectedDay) ?? [] : [];
  function changeMonth(delta: number) {
    const date = new Date(year, month + delta, 1);
    setYear(date.getFullYear()); setMonth(date.getMonth()); setSelectedDay(null);
  }
  const upcoming = birthdays.filter((person) => person.daysUntil <= 30).slice(0, 6);

  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
    <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><CalendarDays size={17} /></span><div><h2 className="text-sm font-semibold">Birthday calendar</h2><p className="mt-1 text-[10px] text-[var(--muted)]">{timezone}</p></div></div><div className="flex items-center gap-2"><button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-muted)]"><ChevronLeft size={16} /></button><span className="min-w-[125px] text-center text-xs font-semibold">{monthName} {year}</span><button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-muted)]"><ChevronRight size={16} /></button></div></div>
      <div className="grid grid-cols-7 gap-1 px-3 pb-2 pt-4 sm:gap-2 sm:px-5">{weekday.map((day) => <div key={day} className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">{day}</div>)}
        {calendarCells.map((day, index) => day ? <button key={day} type="button" onClick={() => setSelectedDay(day)} aria-label={`${monthName} ${day}${birthdaysByDay.has(day) ? `, ${birthdaysByDay.get(day)?.length} birthday(s)` : ""}`} className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-xs transition hover:bg-[var(--surface-muted)] ${selectedDay === day ? "bg-[var(--accent)] font-semibold text-white hover:bg-[var(--accent-strong)]" : day === todayDate.getDate() && month === todayDate.getMonth() && year === todayDate.getFullYear() ? "font-bold text-[var(--accent)]" : "text-[var(--text)]"}`}><span>{day}</span>{birthdaysByDay.has(day) ? <span className={`mt-1 flex gap-0.5 ${selectedDay === day ? "text-white" : "text-[var(--accent)]"}`} aria-hidden="true">{[...Array(Math.min(3, birthdaysByDay.get(day)?.length ?? 0))].map((_, dot) => <span key={dot} className="size-1 rounded-full bg-current" />)}</span> : null}</button> : <span key={`blank-${index}`} className="aspect-square" />)}
      </div>
      <div className="mx-4 mb-4 rounded-xl bg-[var(--surface-subtle)] px-4 py-3 sm:mx-5"><div className="flex items-center justify-between"><p className="text-[11px] font-semibold">{selectedDay ? `${monthName} ${selectedDay}` : "Choose a day"}</p><Badge>{selected.length} {selected.length === 1 ? "birthday" : "birthdays"}</Badge></div>{selected.length ? <div className="mt-3 space-y-2">{selected.map((person) => <Link key={person.id} href={`/contacts/${person.id}`} className="flex items-center gap-2 text-xs font-medium hover:text-[var(--accent)]"><Cake size={14} className="text-amber-500" />{person.displayName || [person.firstName, person.lastName].filter(Boolean).join(" ")}<ChevronRight size={13} className="ml-auto text-[var(--muted)]" /></Link>)}</div> : <p className="mt-2 text-[10px] text-[var(--muted)]">No birthdays on this day.</p>}</div>
    </section>
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
      <div className="border-b border-[var(--border)] px-5 py-4"><h2 className="text-sm font-semibold">Coming up next</h2><p className="mt-1 text-[10px] text-[var(--muted)]">The next 30 days</p></div>
      {upcoming.length ? <div className="divide-y divide-[var(--border)]">{upcoming.map((person) => <Link key={person.id} href={`/contacts/${person.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-[var(--surface-subtle)]"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-300"><Cake size={17} /></span><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-semibold">{person.displayName || [person.firstName, person.lastName].filter(Boolean).join(" ")}</strong><small className="text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { month: "long", day: "numeric", timeZone: timezone }).format(new Date(`${person.date}T12:00:00Z`))}</small></span><Badge variant={person.daysUntil === 0 ? "amber" : "neutral"}>{person.daysUntil === 0 ? "Today" : `${person.daysUntil}d`}</Badge></Link>)}</div> : <div className="p-7 text-center"><Cake size={22} className="mx-auto text-[var(--muted)]" /><p className="mt-2 text-xs font-semibold">No birthdays coming up</p><p className="mt-1 text-[10px] text-[var(--muted)]">Add a birthday to a contact to see it here.</p></div>}
      <div className="border-t border-[var(--border)] px-5 py-3 text-[10px] leading-5 text-[var(--muted)]">In-app reminders follow your timezone and reminder preferences. No email notifications are sent.</div>
    </section>
  </div>;
}
