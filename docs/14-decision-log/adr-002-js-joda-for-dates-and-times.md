# ADR-002: Use js-joda for dates and times in TypeScript

## Status

Accepted

## Context

The backend uses NodaTime and keeps instants, local dates, local times and durations apart. The JavaScript `Date` mixes them
into one instant in the time zone of the browser. A session planned for Friday, 19:00 in Zurich shifts as soon as it passes through
`Date` on a machine in another zone or across a daylight saving switch.

We looked at ISO strings with `Intl` and at `date-fns`. Both still use `Date` for arithmetic. js-joda is a port of `java.time`,
the model NodaTime follows too.

## Decision

We will use js-joda for every date, time and duration in the TypeScript code and forbid `Date` outside of boundaries to foreign APIs.

## Consequences

- Every date and time scalar of the API has one js-joda type with the same meaning as in the backend.
- js-joda values are objects. They are compared with `equals`, never with `===`.
- js-joda has no localized styles, so we maintain the date patterns per language ourselves.
- The web and Studio bundles grow by roughly 800 kB unminified.
