"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Cake, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/cn";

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
  const upcoming = birthdays.filter((person) => person.daysUntil <= 30).slice(0, 7);

  function changeMonth(delta: number) {
    const date = new Date(year, month + delta, 1);
    setYear(date.getFullYear());
    setMonth(date.getMonth());
    setSelectedDay(null);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink"><CalendarDays size={15} /></span>
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Birthday calendar</h2>
              <p className="text-[10px] text-ink-muted">{timezone}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="flex size-7 items-center justify-center rounded-md border border-line text-ink-muted transition hover:bg-surface-2 hover:text-ink"><ChevronLeft size={14} /></button>
            <span className="min-w-[118px] text-center text-[11.5px] font-medium text-ink">{monthName} {year}</span>
            <button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="flex size-7 items-center justify-center rounded-md border border-line text-ink-muted transition hover:bg-surface-2 hover:text-ink"><ChevronRight size={14} /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 px-3 pb-2 pt-3 sm:px-4">
          {weekday.map((day) => <div key={day} className="py-1.5 text-center text-[9.5px] font-medium uppercase tracking-[0.06em] text-ink-muted">{day}</div>)}
          {calendarCells.map((day, index) => day ? (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              aria-label={`${monthName} ${day}${birthdaysByDay.has(day) ? `, ${birthdaysByDay.get(day)?.length} birthday(s)` : ""}`}
              className={cn(
                "relative flex aspect-square flex-col items-center justify-center rounded-md text-[11.5px] transition",
                selectedDay === day
                  ? "bg-brand font-semibold text-brand-contrast"
                  : day === todayDate.getDate() && month === todayDate.getMonth() && year === todayDate.getFullYear()
                    ? "font-semibold text-brand-ink ring-1 ring-inset ring-brand/30"
                    : "text-ink-soft hover:bg-surface-2",
              )}
            >
              <span>{day}</span>
              {birthdaysByDay.has(day) ? (
                <span className={cn("mt-0.5 flex gap-0.5", selectedDay === day ? "text-white" : "text-brand-ink")} aria-hidden>
                  {[...Array(Math.min(3, birthdaysByDay.get(day)?.length ?? 0))].map((_, dot) => <span key={dot} className="size-1 rounded-full bg-current" />)}
                </span>
              ) : null}
            </button>
          ) : <span key={`blank-${index}`} className="aspect-square" />)}
        </div>
        <div className="mx-3 mb-3 rounded-md border border-line bg-surface-2/50 px-3 py-2.5 sm:mx-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-ink">{selectedDay ? `${monthName} ${selectedDay}` : "Choose a day"}</p>
            <Badge variant="neutral">{selected.length} {selected.length === 1 ? "birthday" : "birthdays"}</Badge>
          </div>
          {selected.length ? (
            <div className="mt-2 space-y-1.5">
              {selected.map((person) => (
                <Link key={person.id} href={`/contacts/${person.id}`} className="flex items-center gap-2 text-[11.5px] font-medium text-ink-soft hover:text-brand-ink">
                  <Cake size={12} className="text-warning" />
                  {person.displayName || [person.firstName, person.lastName].filter(Boolean).join(" ")}
                  <ChevronRight size={12} className="ml-auto text-ink-muted" />
                </Link>
              ))}
            </div>
          ) : <p className="mt-1.5 text-[10.5px] text-ink-muted">No birthdays on this day.</p>}
        </div>
      </Card>

      <Panel title="Coming up next" description="The next 30 days." bodyClassName="divide-y divide-line" footer={<p className="text-[10px] leading-4 text-ink-muted">In-app reminders follow your timezone and preferences. No email notifications are sent.</p>}>
        {upcoming.length ? upcoming.map((person) => (
          <Link key={person.id} href={`/contacts/${person.id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-surface-2/60">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-warning/20 bg-warning-soft text-warning"><Cake size={13} /></span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-[11.5px] font-medium text-ink">{person.displayName || [person.firstName, person.lastName].filter(Boolean).join(" ")}</strong>
              <small className="text-[10px] text-ink-muted">{new Intl.DateTimeFormat("en", { month: "long", day: "numeric", timeZone: timezone }).format(new Date(`${person.date}T12:00:00Z`))}</small>
            </span>
            <Badge variant={person.daysUntil === 0 ? "warning" : "neutral"}>{person.daysUntil === 0 ? "Today" : `${person.daysUntil}d`}</Badge>
          </Link>
        )) : (
          <div className="px-4 py-8 text-center">
            <Cake size={20} className="mx-auto text-ink-muted" />
            <p className="mt-2 text-[11.5px] font-medium text-ink">No birthdays coming up</p>
            <p className="mt-0.5 text-[10.5px] text-ink-muted">Add a birthday to a contact to see it here.</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
