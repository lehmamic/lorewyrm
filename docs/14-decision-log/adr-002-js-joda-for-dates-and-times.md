# ADR-002: js-joda for dates and times in TypeScript

## Context

The backend works only with NodaTime: it keeps an instant, a local date, a local time and a duration apart, and the
GraphQL API exposes them as the scalars `DateTime` (an `Instant`), `LocalDate`, `LocalTime`, `LocalDateTime` and
`Duration`. The JavaScript `Date` mixes all of these into one instant read in the browser's time zone. A session date
that is meant as "Friday, 19:00 in Zurich" shifts by a day or an hour as soon as it passes through `Date` on a machine
in another zone or across a daylight saving switch. Scheduling, play rhythm, date polls and session logs (task 03 and
task 18) depend on exactly these values.

We looked at keeping ISO strings plus `Intl`, which is what the date pickers did, and at `date-fns`. Both still use
`Date` for arithmetic. js-joda is a port of `java.time`, the model NodaTime follows too, so each backend type has a
counterpart with the same meaning.

## Decision

We will use js-joda (`@js-joda/core`, `@js-joda/timezone`, `@js-joda/locale`) for every date, time and duration in
the TypeScript code, and ESLint forbids `Date` outside of boundaries to foreign APIs.

## Status

Accepted

## Consequences

- Each scalar has one js-joda type: `DateTime` is `Instant`, `LocalDate`, `LocalTime`, `LocalDateTime` and `Duration`
  keep their names. Relay types the scalars as branded wire strings (`LocalDateWire`, …), and the codecs in
  `@lorewyrm/shared` (`parseLocalDate`, `serializeLocalDate`, …) turn them into js-joda values and back. Times are
  always written with seconds, because the server rejects `19:00`.
- Text for people comes from `useDateFormat()` in `@lorewyrm/shared` and the formatters of the design system, in
  English or German. js-joda has no localized styles, so the patterns per language are written out by hand. A
  locale starting with `de` gets German with a 24-hour clock, every other locale and a missing one English (US) with
  a 12-hour clock, so the apps always pass the active Lingui locale.
- js-joda values are objects: compare them with `equals`, never with `===`, and key React lists and effects by
  `toString()`.
- `no-restricted-globals` and `@typescript-eslint/no-restricted-types` fail on `Date` in `src/`. A boundary to a
  foreign API that needs a `Date` converts right there and says so:
  `// eslint-disable-next-line no-restricted-globals -- <library> needs a Date`. Tests fake the clock with epoch
  milliseconds from js-joda.
- The time zone rules and two locales add roughly 800 kB unminified to the web and Studio bundles. We accept that,
  because sessions are planned across zones.
