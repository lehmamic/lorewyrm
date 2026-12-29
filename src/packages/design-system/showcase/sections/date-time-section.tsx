import { type LocalDate, type LocalDateTime, LocalTime } from '@js-joda/core';
import { CalendarCheck, Vote } from 'lucide-react';
import { useState } from 'react';

import { Tone } from '../../src/components/core/tone';
import { Calendar } from '../../src/components/date-time/calendar';
import { DatePicker } from '../../src/components/date-time/date-picker';
import { DateTimePicker } from '../../src/components/date-time/date-time-picker';
import { today as currentDate } from '../../src/components/date-time/date-utils';
import { MonthCalendar, MonthCalendarEntry } from '../../src/components/date-time/month-calendar';
import { TimePicker } from '../../src/components/date-time/time-picker';
import { Example, ExampleTitle, Grid, Row, Section, SectionTitle } from '../showcase.styled';

const presets = [
  LocalTime.of(14, 0),
  LocalTime.of(18, 0),
  LocalTime.of(19, 0),
  LocalTime.of(19, 30),
  LocalTime.of(20, 0),
];

export function DateTimeSection() {
  const today = currentDate();
  const [month, setMonth] = useState(today);
  const [calendarValue, setCalendarValue] = useState<LocalDate>(today);
  const [dateEn, setDateEn] = useState<LocalDate | null>(null);
  const [dateDe, setDateDe] = useState<LocalDate | null>(today.plusDays(3));
  const [timeEn, setTimeEn] = useState<LocalTime | null>(LocalTime.of(19, 30));
  const [timeDe, setTimeDe] = useState<LocalTime | null>(null);
  const [sessionEn, setSessionEn] = useState<LocalDateTime | null>(null);
  const [sessionDe, setSessionDe] = useState<LocalDateTime | null>(today.plusDays(7).atTime(19, 0));

  return (
    <Section id="date-time">
      <SectionTitle>Date & Time</SectionTitle>

      <Grid>
        <Example>
          <ExampleTitle>Calendar (en-US, Sunday First)</ExampleTitle>
          <Calendar
            value={calendarValue}
            onChange={setCalendarValue}
            previousMonthLabel="Previous Month"
            nextMonthLabel="Next Month"
            locale="en-US"
            weekStartsOn={0}
          />
        </Example>
        <Example>
          <ExampleTitle>Kalender (de-CH, Min/Max)</ExampleTitle>
          <Calendar
            value={calendarValue}
            onChange={setCalendarValue}
            previousMonthLabel="Voriger Monat"
            nextMonthLabel="Nächster Monat"
            locale="de-CH"
            min={today.minusDays(10)}
            max={today.plusDays(30)}
            isDateDisabled={(date) => date.equals(today.plusDays(2))}
          />
        </Example>
      </Grid>

      <Example>
        <ExampleTitle>Month Calendar</ExampleTitle>
        <MonthCalendar
          month={month}
          onMonthChange={setMonth}
          previousMonthLabel="Previous Month"
          nextMonthLabel="Next Month"
          todayLabel="Today"
          locale="en-US"
          renderDay={(date) =>
            date.equals(today) || date.equals(today.plusDays(3)) ? (
              <MonthCalendarEntry
                tone={date.equals(today) ? Tone.Success : Tone.Warning}
                icon={date.equals(today) ? <CalendarCheck aria-hidden /> : <Vote aria-hidden />}
                time="07:00 PM"
                isTentative={!date.equals(today)}
              >
                A night with a very long title
              </MonthCalendarEntry>
            ) : null
          }
          dayAction={{
            label: (date) => `New on ${date.toString()}`,
            isAvailable: (date) => date.isAfter(today) && !date.equals(today.plusDays(3)),
            onSelect: () => {},
          }}
        />
      </Example>

      <Example>
        <ExampleTitle>Date Picker</ExampleTitle>
        <Row>
          <DatePicker
            value={dateEn}
            onChange={setDateEn}
            aria-label="Session Date"
            placeholder="Pick a Date…"
            previousMonthLabel="Previous Month"
            nextMonthLabel="Next Month"
            clearLabel="Clear Date"
            locale="en-US"
            weekStartsOn={0}
          />
          <DatePicker
            value={dateDe}
            onChange={setDateDe}
            aria-label="Sitzungsdatum"
            placeholder="Datum wählen…"
            previousMonthLabel="Voriger Monat"
            nextMonthLabel="Nächster Monat"
            clearLabel="Datum entfernen"
            locale="de-CH"
          />
          <DatePicker
            value={null}
            onChange={() => {}}
            aria-label="Disabled Date"
            placeholder="Disabled…"
            previousMonthLabel="Previous Month"
            nextMonthLabel="Next Month"
            disabled
          />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Time Picker</ExampleTitle>
        <Row>
          <TimePicker
            value={timeEn}
            onChange={setTimeEn}
            aria-label="Start Time"
            placeholder="Pick a Time…"
            hoursLabel="Hours"
            minutesLabel="Minutes"
            timeInputLabel="Time (hh:mm)"
            timeInputPlaceholder="19:30…"
            presets={presets}
            presetsLabel="Common Times"
            clearLabel="Clear Time"
            locale="en-US"
          />
          <TimePicker
            value={timeDe}
            onChange={setTimeDe}
            aria-label="Startzeit"
            placeholder="Zeit wählen…"
            hoursLabel="Stunden"
            minutesLabel="Minuten"
            timeInputLabel="Uhrzeit (hh:mm)"
            timeInputPlaceholder="19:30…"
            minuteStep={15}
            clearLabel="Zeit entfernen"
            locale="de-CH"
          />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Date & Time Picker</ExampleTitle>
        <Row>
          <DateTimePicker
            value={sessionEn}
            onChange={setSessionEn}
            aria-label="Next Session"
            placeholder="Pick a Date…"
            previousMonthLabel="Previous Month"
            nextMonthLabel="Next Month"
            timeInputLabel="Time (hh:mm)"
            timeInputPlaceholder="19:30…"
            presets={presets}
            presetsLabel="Common Times"
            todayLabel="Today"
            clearLabel="Clear"
            doneLabel="Done"
            locale="en-US"
          />
          <DateTimePicker
            value={sessionDe}
            onChange={setSessionDe}
            aria-label="Nächste Sitzung"
            placeholder="Datum wählen…"
            previousMonthLabel="Voriger Monat"
            nextMonthLabel="Nächster Monat"
            timeInputLabel="Uhrzeit (hh:mm)"
            timeInputPlaceholder="19:30…"
            presets={presets}
            presetsLabel="Übliche Zeiten"
            todayLabel="Heute"
            clearLabel="Entfernen"
            doneLabel="Fertig"
            locale="de-CH"
          />
        </Row>
      </Example>
    </Section>
  );
}
