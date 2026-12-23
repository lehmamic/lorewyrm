# ADR-033: Theme and language are preferences of the user

## Context

Theme and language were stored only in the browser, so everyone had to choose them again in every browser and in the Studio.
They must also be right before the first request is answered, or the wrong theme flashes at the start.

## Decision

- **An own aggregate `UserPreferences` in the collection `userPreferences`**, with the id of the user. They are not fields of
  `User`: syncing the name and old pods during a rollout replace the whole user document and would drop them.
- **The theme is an enum, the locale a validated language tag.** A new language needs no change in the backend. A client
  ignores a locale it does not know and does not overwrite it.
- **A missing field in `updateMyPreferences` stays as it is**, so theme and language are saved independently.
- **The local value applies first, the saved one wins.** The apps start with the value in the local storage, load
  `myPreferences` after the sign-in, apply it and cache it. A change made while it loads wins.
- **A change that is not saved yet wins over the saved value.** The names of the unsaved fields are in the local storage
  (`dm-tool-unsaved-preferences`) until their save succeeds. The next start keeps the local value and sends it again, for
  example after an expired session. The marks belong to one user: those of another user do not count and are removed at the
  next start. Signing out clears them.
- **Without a saved value the local one is saved**: the cached value, else the language of the browser (English when it is not
  supported) and the theme `System`. When loading fails, nothing is saved.
- **A change applies at once and is saved in the background.** When saving fails, it stays on the device and a toast says so.
- **`appearance.theme` and `appearance.language` have the effect `Change`**, because they write data now.
- **`studioHintDismissed` says that the hint about the Studio on the dashboard of the web app was closed** or the Studio was
  downloaded. It only ever goes from open to dismissed, so it counts as soon as the local storage or the account says so, and
  needs no mark in `dm-tool-unsaved-preferences`: a dismissal missing in the account is sent again at the next start. The hint
  stays hidden until the saved values are known, and a failed save shows no toast.
- **`measurementSystem` stays empty until the user chooses.** Without a value the language decides, so the default is never saved, and
  an empty saved value clears the cached one. See [ADR-044](adr-044-measures-are-converted-for-display.md).
- **The login passes the language to Keycloak as `ui_locales`**: `/bff/login?locale=` for the web app, the authorization
  URL in the Studio. A value that is not a language tag is left out.

## Status

Accepted

## Consequences

- The agent of the Studio can no longer switch the theme or the language ([ADR-025](adr-025-steering-the-app-through-its-commands.md)).
  The command bar still can.
- A change that could not be saved is sent again only at the next start, not in the running app. It then wins even over a
  newer value from another device.
- In a new browser, theme or language can change once after the sign-in, when the saved values arrive.
- In a shared browser, a user without saved preferences takes over the local values of the previous one.
- In a shared browser, a dismissed Studio hint stays dismissed for the next user too, and is saved to their account.
- Without a stored choice the apps follow the theme of the system. Before, they were dark.
