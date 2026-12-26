# Changelog

All notable changes to `@ariyatech/dynamic-ui` (the Nuxt layer).

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions
follow [SemVer](https://semver.org/). Tags are **unprefixed** and match
`package.json` → `version` exactly (`1.0.1`, not `v1.0.1`) — see README §14.

The backend counterpart (`ariya-tech/dynamic-ui`) releases in **lockstep** — the same
version number — and its tags **are** `v`-prefixed. The JSON contract they share is
[`NUXT_INTEGRATION.md`](./NUXT_INTEGRATION.md).

---


## [1.31.2] — 2026-12-26

Public release on GitHub (github.com/Ariya-Tech-Net/DynamicUI-Nuxt), free for
non-commercial use under the Ariya Tech Non-Commercial License (see `LICENSE`).
No code changed; links point to GitHub. Pairs with `ariya-tech/dynamic-ui` v1.31.2.

## [1.31.1] — 2026-12-21

Pairs with `ariya-tech/dynamic-ui` v1.31.1 (no code change there; version alignment).

### Fixed

- **A tree page reloads after a move or a delete.** `DynamicTreeComponent` emits
  `refresh` once it has persisted a drag (`reorderUrl`) or a node was deleted — §8.6 step 5
  says "then refetch" — but `DynamicPageComponent` rendered the tree without listening, so
  the change was saved and the tree kept showing the old order and the deleted node until
  a full reload. It now refetches the rows on `refresh`, the same `fetchRows()` the page
  loads with, but QUIETLY (`fetchRows({ quiet: true })`): the tree on screen stays until
  the new rows arrive, with no "Loading…" swap — the tree already shows the move, and
  blanking it on every drag made it flash. The first load still shows the loading state.
  Hosts that render `DynamicTreeComponent` themselves still own the listener.

- **A dropped node moves at once.** The tree draws from its own copy of the rows and
  applies the move on drop; the refetch then replaces it, which also undoes a move the
  server refused.
- **A reorder no longer shuts the branches the user opened.** Expansion is seeded once;
  a later refetch only drops ids that are gone and opens new ones per the schema.
- **Dragging a node DOWN under the same parent landed one place too low.** `position` is
  the index among the NEW siblings (§8.6) but the dragged node was counting itself.

## [1.31.0] — 2026-12-13

No code changed; version alignment with `ariya-tech/dynamic-ui` v1.31.0, whose quick
search now also matches a record's id (no payload change).

## [1.30.0] — 2026-12-13

Pairs with `ariya-tech/dynamic-ui` v1.30.0, which adds `TableColumn::maxChars()`.

### Added

- **Long cell text is cut, in every table.** Text and link cells, including a row's
  name rendered as a link action, show at most `max_chars` characters (default 50)
  with "…", and the full text as a tooltip. A long product name used to stretch its
  column until the rest of the row scrolled out of sight. `0` never cuts. Counted in
  characters, so Arabic and emoji never split mid-letter.
- **Filters pick "equals" for you on choice columns.** A filter on a select column
  (static or table-backed) or a boolean column now chooses "equals" and locks the
  method box: "contains" against an id or a yes/no value means nothing. A column with
  only one method is locked the same way.
- **Boolean columns filter with a True / False select**, not a text box. It sends
  `1` / `0`: the backend validates the filter with Laravel's `boolean` rule, which
  rejects the strings "true" / "false".
- **`DuiLangDropdown` takes a `cookie` prop** for hosts that keep the language under
  their own cookie name. Writing only `i18n_locale` there switched nothing, because the
  host's boot plugin put the old language straight back. A `?lang=` in the address is
  rewritten to the new language on the reload instead of pinning the old one.

### Fixed

- **Inputs, selects and switches are one height, per theme.** A new `--dui-field-h`
  variable, set by each theme to its own input height (38px minimal/laravel/shadcn,
  42px soft, 36px fluent, 44px vibrant, 48px material). The select box and the switch
  row used a fixed 44px and stood taller than a 38px text input beside them.
- **A switch field is laid out like every other field**: label above, a box of the
  input's height holding the switch, hint below. With the label inside the box, the
  box was taller than its neighbours and its top lined up with their labels.
- **Card images from a cards-only column.** A column hidden from the table but given a
  card slot (`->hideFromTable()->cardImage()`) was skipped with the other hidden
  columns, so the cards showed no picture.
- **Card titles wrap to two lines** instead of being cut to one, and drop the table's
  small avatar when the card already shows the picture.

## [1.29.0] — 2026-12-07

Pairs with `ariya-tech/dynamic-ui` v1.29.0, which lets a host add its own tabs and
fields to the ui-settings screen (§11.13; no frontend change needed for that).

### Fixed

- **A delete on a show page's table row no longer leaves the page.** The show page
  treated every confirmed delete as the record itself being deleted and navigated to
  the list. Now only a delete from the page's own header actions does; a row delete
  (a student taken out of a class, say) re-fetches the page and stays on its tab.

## [1.28.2] — 2026-12-05

Pairs with `ariya-tech/dynamic-ui` v1.28.2 (no code changed there; version alignment).

### Fixed

- **A page that refreshes itself no longer shows it.** A show page's live refresh
  (`refreshInterval`, §6.8) and the re-fetch after a show action lit the top progress
  bar each time, and the dynamic-page route could fall back to its loading spinner.
  Now the page stays on screen and the new data replaces it quietly:
  - `useDynamicPage().reload()` and `useDynamicShow().refresh()` are quiet when a page is
    shown — no loading state, and a failed refresh keeps the page;
  - the dynamic-page route treats its reload as quiet even for a server-rendered page;
  - `utils/loadingBar` gains `apiQuiet`, `apiBusy()` and `quietly()`; the layer's
    loading-bar plugin follows `apiBusy()`, so quiet requests never start the bar.
    Hosts keep calling `startApiLoad()` / `endApiLoad()` for every request — no change.

## [1.28.1] — 2026-12-05

Pairs with `ariya-tech/dynamic-ui` v1.28.1 (no code changed there; version alignment).

### Fixed

- **A long link on a show page wraps inside its card.** A URL has no spaces to break
  at, so a link field showing its address ran past the card's edge.
  `.dui-show-link` now has `overflow-wrap: anywhere`.

## [1.28.0] — 2026-12-05

Pairs with `ariya-tech/dynamic-ui` v1.28.0 (`DynamicShow::refreshInterval()`).

### Added

- **A show page can refresh itself** (`refreshInterval`, §6.8): seconds between
  re-fetches of the whole page while it is visible — a 5s floor, paused while the tab
  is hidden, re-fetched when it is shown again, skipped while an action's form modal
  is open. For a record still changing (a job running, a post publishing); the server
  stops it by sending the page without the key.

## [1.27.2] — 2026-12-02

Pairs with `ariya-tech/dynamic-ui` v1.27.2 (no code changed there; version alignment).

### Fixed

- **An open select is no longer hidden under the form's footer.** `.multiselect--active`
  was `z-20`, the same as the sticky action footer (`.dui-form-footer`) that follows it
  in the DOM — so a select near the bottom of a form opened UNDER the footer and its
  first options were covered. It is `z-30` now, like CountrySelect's list.
- **Dark mode: the option list's scrollbar is dark.** It was the browser's light
  scrollbar — a white strip down a dark panel. `color-scheme: dark` on the panel.

## [1.27.1] — 2026-12-01

Pairs with `ariya-tech/dynamic-ui` v1.27.1 (no code changed there; version alignment).

### Fixed

- **A switch row is the same height as the inputs and selects beside it.**
  `.dui-switch-row` had `py-2.5`: the 24px toggle plus 20px of padding plus the
  theme's 2px border made a one-line row 48px, while `.ui-input` and the select box
  are 44px (2.75rem) — so in a two-column form a toggle never lined up with the field
  next to it. It is `py-2` now: exactly 44px. A row with a helper line still grows.

## [1.27.0] — 2026-11-27

Pairs with `ariya-tech/dynamic-ui` v1.27.0 (no code changed there; version alignment).

No contract change: a date field still sends and receives `yyyy-mm-dd`
(`yyyy-mm-ddTHH:mm` for `datetime-local`).

### Changed

- Date and date-time inputs always read **dd/mm/yyyy** (`26/11/2026`,
  `26/11/2026 14:30`), whatever the browser's language. The native
  `<input type="date">` prints in the visitor's OS locale — `11/26/2026` on an
  English-US machine — and no page can change that, so `03/04/2026` meant March to
  one admin and April to another. The new `DateInput` draws the text itself (typed
  digits get their separators, impossible dates like `31/02` never reach the model)
  and keeps the browser's own calendar behind a button (`showPicker()`). Used by
  `BaseInput` for `date` / `datetime-local` and by an editable table cell's date
  editor. New built-in string `ui.open_calendar` (en / ar / ckb).

## [1.26.1] — 2026-11-22

Pairs with `ariya-tech/dynamic-ui` v1.26.1 and the first tagged Flutter renderer,
`dynamic_ui` 1.26.1. No contract change.

### Fixed

- A tabbed form now forwards `input-change` from every tab (`DynamicFormTab` →
  `DynamicTabbedFormComponent` → `DynamicFormComponent`). Before, a host listening on
  the outer form heard nothing when the endpoint returned a TabbedForm (§7), because
  each tab keeps its own form state. The fix shipped on the 1.25.x line as 1.25.2 but
  missed 1.26.0, so moving from 1.25.2 to 1.26.0 lost it (an admin's live preview of
  a tabbed settings form stopped updating).

## [1.26.0] — 2026-11-20

Pairs with `ariya-tech/dynamic-ui` v1.26.0. Contract: NUXT_INTEGRATION.md §18, §19.

### Added

- **A "Delete" button on edit forms** (§2.19): a form's `deleteAction` renders a danger button in
  the title row and the footer. It confirms in the shared delete modal, sends DELETE, emits
  `deleted`, then navigates to its `redirectTo`, the form's single `redirectTo`, or back.
- **`usePlatform().contactAddress` / `.contactHours`** (§11.12): the platform's address and
  support hours from the brand payload, set on the ui-settings General tab. Null when blank.
- **`dynamicUi.apiVersion`** (`NUXT_PUBLIC_DYNAMIC_UI_API_VERSION`, default `v1`): pins an
  unversioned `platformUrl` / `pageResolveUrl` to the server's versioned path
  (`…/api/platform` → `…/api/v1/platform`). An explicitly versioned URL is used as written.
- **Shared components** (NUXT_INTEGRATION.md §18), twins of the Flutter package's:
  `NetImage`, `SkeletonBlock`, `EmptyState`, `SectionHeader`, `PillChip`,
  `SegmentedControl`, `PriceTag`, `ReviewsSection`, `FavoriteButton`, `CountryFlagIcon`,
  `CountrySelect`, `ConversationList`, `ChatThread`, `ChatComposer`, `LegalDocument`,
  `SupportWhatsApp`, `MaintenanceGate`; helpers `whatsappLink`, `chatTime`/`chatDay`/`chatWhen`.
- **`config.countryFlagUrl`**: where `<CountryFlagIcon>` loads flags (`{code}` template);
  unset → an ISO-code chip.
- Built-in messages for them (`app.*`, `reviews.*`, `chat.*`, `favorites.*`, more `ui.*`) in en/ar/ku.

---
## [1.25.1] — 2026-11-16

Pairs with `ariya-tech/dynamic-ui` v1.25.1.

### Fixed

- **The voice-input language menu stays on screen.** It opened upwards and was pinned to
  the chip's end edge, so where the chip sits at the start of a card (the ticket form's
  "Describe your problem by voice") it ran off the leading edge of a phone screen, and an
  ancestor with `overflow: hidden` could cut it off. It is now teleported to `<body>`
  and placed with `position: fixed`: below the chip when there is room, above it
  otherwise, shifted sideways to stay inside the viewport (LTR and RTL), and
  repositioned on scroll and resize. Escape closes it.

---

## [1.25.0] — 2026-11-14

Pairs with `ariya-tech/dynamic-ui` v1.25.0.

### Added

- **`<DuiServerStatus>`, a server-status card for the dashboard** (`NUXT_INTEGRATION.md`
  §12.11): CPU, memory, disk, load and uptime of the API host, polled every few seconds
  and paused while the tab is hidden. It is switched on and off on the backend only (the
  ui-settings *Dashboard* tab): it reads `serverStatus` from the platform payload and
  renders nothing while that is absent. Built-in en/ar/ku labels (`server.*`).
- **Table and card row actions can call their link** (`method`, §3.3.4). An action with
  `method: "POST"` (or `PUT`/`PATCH`) is sent rather than followed. The cell shows the
  API's message and the table re-fetches. Actions without it are unchanged.

---

## [1.24.0] — 2026-11-06

Pairs with `ariya-tech/dynamic-ui` v1.24.0.

### Added

- **Replay protection and server-side switches** (`NUXT_INTEGRATION.md` §17.8, §17.9). Every
  encrypted request carries a single-use stamp. What gets encrypted now comes from the platform
  payload, so the Nuxt env holds only the public key.
- **Hidden API paths and CDN-safe tokens**, both tied to the encryption key (`NUXT_INTEGRATION.md`
  §17.5, §17.6). The `hidePaths` switch sends every call as `POST /api/_dui`.
  `useAuthToken()` keeps tokens in `localStorage` while a key is set, and `clientOnlyHosts` /
  `clientOnlyPaths` render those pages in the browser only, with a loading screen first. `useEncryptionHooks()` wires a host
  client from env. With no key, all of this is off.
- **Sidebar links can carry their page descriptor** (`DynamicSidebar::preloadPages()` on the
  backend, `NUXT_INTEGRATION.md` §9.6), which saves the `dynamic-page` request on a click.
  Without it, nothing changes.
- **Optional payload encryption** (ECDH P-256 key agreement, AES-256-GCM, a random IV per
  message), `NUXT_INTEGRATION.md` §17. Set `NUXT_PUBLIC_DYNAMIC_UI_ENCRYPTION_PUBLIC_KEY` to
  turn it on for the library's requests; only the server's public key ships to the browser. Downloads and the branding request are
  encrypted too. Requests and responses use separate AES
  keys, and an `Authorization` header that `withEncryption()` receives is sealed (§17.4).
  Unset, nothing changes. `NUXT_PUBLIC_DYNAMIC_UI_ENCRYPT_MULTIPART=true` also encrypts file
  uploads. `withEncryption()` and `encryptionHooks()` (for an `ofetch` client) are exported for a
  host's own HTTP client.

---

## [1.23.9] — 2026-11-01

Pairs with `ariya-tech/dynamic-ui` v1.23.9 (no code changed there; version alignment).

### Fixed

- **Voice dictation on Android still repeated Arabic words** after 1.23.8. That fix
  only caught a segment that repeated the transcript exactly or extended it; Android
  also sends segments that OVERLAP the transcript's end ("مرحبا انا", "أنا عزيز"),
  often re-spelt (أ/ا, ي/ی, ك/ک), and those were still appended. Two changes:
  - On Android the browser engine runs with `continuous: false`, so each mic tap is
    one utterance that ends after a pause. Android's continuous mode is where the
    re-sent results come from.
  - `mergeDictationSegments` now compares words by letters only (ignoring diacritics,
    tatweel, punctuation, case and alef/ya/kaf/ta-marbuta variants) and drops the
    longest run of the transcript's last words that a segment starts with.

## [1.23.8] — 2026-11-01

Pairs with `ariya-tech/dynamic-ui` v1.23.8 (no code changed there; version alignment).

### Fixed

- **Voice dictation no longer repeats words on Android.** Chrome on Android re-sends
  recognition results — the same final segment again, or a segment holding the whole
  sentence so far — and `useVoiceInput` appended every final result, so one word was
  fine but "انا عزیز" came out "انا انا انا عزیز عزیز عزیز". The browser engine now
  rebuilds the session transcript from all results, folds repeats and cumulative
  segments together, and hands `onText` only the words it has not delivered yet. The
  fold is exported as `mergeDictationSegments()`.

---

## [1.23.7] — 2026-10-29

Pairs with `ariya-tech/dynamic-ui` v1.23.7 (case-insensitive quick search).

### Fixed

- **`vue-i18n` is declared.** `DuiLangDropdown` imports it, but the layer never listed
  it — every existing host happened to have it, so a fresh app without it (eimane's
  admin) failed to build with "Rollup failed to resolve import vue-i18n".

---

## [1.23.6] — 2026-10-29

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.23.6.

---

## [1.23.5] — 2026-10-29

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.23.5.

---

## [1.23.4] — 2026-10-29

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.23.4.

---

## [1.23.3] — 2026-10-29

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.23.3.

---

## [1.23.2] — 2026-10-29

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.23.2.

---

## [1.23.1] — 2026-10-29

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.23.1.

---

## [1.23.0] — 2026-10-29

Ticket SLA and satisfaction ratings. Pairs with `ariya-tech/dynamic-ui` v1.23.0.
Contract: NUXT_INTEGRATION.md §16.8.

### Added

- `TicketThread` shows agents an SLA badge (state + next deadline, server colours
  hex-validated) and owners a "How did we do?" rating box on a resolved ticket; agents
  see the rating and comment. `useTicketsApi().rate()`; `sla` / `csat` on the `Ticket`
  type; strings in en / ar / ku.

---

## [1.22.1] — 2026-10-28

**No code changed; version alignment** with `ariya-tech/dynamic-ui` v1.22.1 (a fix to
how ticket participants are named on hosts in Eloquent strict mode).

---

## [1.22.0] — 2026-10-28

Support tickets and voice input. Pairs with `ariya-tech/dynamic-ui` v1.22.0.
Contract: NUXT_INTEGRATION.md §16 (new), §2 (`voice` on an input).

### Added

- **Ticket components** — `TicketList` (owner inbox with filters and paging),
  `TicketCreateForm` (categories / priorities / limits from the portal's `meta`),
  `TicketThread` (either side; controls come from the server's `permissions`:
  close for owners, triage / assign / internal notes / delete for agents; polls while
  visible), `TicketComposer`, `TicketBadge` (server colours, hex-validated), and the
  `useTicketsApi(base)` client. Server URLs reach an `href` only through
  `safeTicketLink()` (same-site path or http(s)).
- **Voice input** — `VoiceInputButton` + `useVoiceInput()`: Arabic / English through
  the browser's Web Speech API, Kurdish (and every language on a browser without it)
  recorded and sent to the backend's transcribe endpoint. The user picks the SPOKEN
  language (remembered per browser); a language that cannot run here is shown as
  unavailable up front. `BaseInput` renders it for a field with `voice` (`->voice()`),
  never on a password or adorned field. `TicketCreateForm`'s "describe by voice" fills
  the message and derives the subject (`subjectFromSpeech`).
- `config.voice` on `createDynamicUI()`; the Nuxt plugin fills `transcribeUrl` from
  `NUXT_PUBLIC_DYNAMIC_UI_VOICE_TRANSCRIBE_URL` (added to the unset-env warning).
- Built-in strings for both features in en / ar / ku.

---

## [1.21.0] — 2026-10-27

Contact details in the platform payload. Pairs with `ariya-tech/dynamic-ui` v1.21.0.
Contract: NUXT_INTEGRATION.md §11.2, §11.12.

### Added

- **`contactEmail` / `contactPhone`** on `DynamicPlatform` and on `usePlatform()` — the
  public contact details the ui-settings screen edits, now served in the §11 payload. Null
  when the server sent none, so a host ORs in its own fallback.

---

## [1.20.0] — 2026-10-15

Seven server-selected UI themes, a UI pass over tables, forms and show pages (quick
search, show all, language tabs, sticky save bar, card pickers, field hints and
adornments), the package's own strings in Arabic and Kurdish, server colours that win over
a host's brand CSS, and icons loaded on demand. Pairs with `ariya-tech/dynamic-ui`
v1.20.0. Contract: NUXT_INTEGRATION.md §2.1, §2.2, §3.3, §3.8, §3.9, §4, §11.2, §11.11.

### Added

- **Icons load on demand.** 50 common icons ship in the bundle (`EAGER_ICONS`,
  core/utils/eagerIcons.ts) and render at once; any other Lucide name is fetched as one
  separate chunk the first time a page shows it, with an icon-sized placeholder until then.
  `LucideIcon` and `DuiSidebar` used `import * as icons`, which put all ~3,400 icons in
  every host's main bundle. The PHP side documents which names are instant
  (`LucideIcons::EAGER`). Exported: `EAGER_ICONS`, `EAGER_ICON_NAMES`, `eagerIcon()`,
  `loadIconModule()`.
- **Quick search (§3.9).** A table that sends `quickSearch: true` gets a search box in
  the page header; the term goes out debounced as `search`, back on page 1.
- **Arabic and Kurdish for every package string.** `core/i18n/builtInMessages.ts` ships
  en / ar / ku (Sorani) for the chrome — paginator, filters, upload boxes, save bar,
  dialogs, notifications, aria-labels — and `tr()` now resolves host `t()` → the table in
  the active language → the call site's English. "Drag file here", "Save all",
  "Unsaved changes" and friends no longer show in English on an Arabic panel. Exported:
  `BUILT_IN_MESSAGES`, `builtInLanguage()`.
- **Language tabs for translated fields.** `name_translations[ar|ku|en]` siblings render as
  ONE field with language tabs (filled / error dots, opens on the UI language, jumps to
  the first errored tab). Purely presentational — every input still submits on its own.
- **Sticky save bar** on forms, with an "Unsaved changes" indicator and a
  leave-the-page prompt while the form is dirty.
- **Field extras (§2.1):** `helper` (hint under the field), `prefix` / `suffix` (fixed
  text in the box — "USD", "kg"; never submitted). Textareas grow with their content.
- **Select cards (§2.2):** `display: "cards"` lays a single static choice out as a radio
  group of cards with descriptions; `display: "ui-theme"` adds a schematic of each UI
  theme — the ui-settings theme picker. `BaseChoiceCards`, `UI_THEME_PREVIEWS`.
- **Two more UI themes:** `shadcn` and `fluent` (seven in all).
- **Tables:** icon-only row actions with tooltips and an overflow menu (`CellActions`,
  `ColumnAction.tooltip`); a loading skeleton and a progress bar on refetch; a compact /
  default row-height toggle (remembered per user); stacked cards on phones; numbers
  right-aligned and grouped; dates as a medium date with the relative time on hover.
- **Show pages:** calmer typography, boolean pills, key-value tiles.
- **Back arrow in the form header** on create/edit pages (not inside tabbed forms or
  modals), and tooltips on the page header's filter and export buttons (`ui-tip--below`).
- **`--dui-platform-*`** — the server palette under names that exist only when the server
  sent one, so a host whose Tailwind `primary` reads its own variable can follow it
  (wiki/Theming.md). `--dui-page-dark` / `--dui-panel-dark` / `--dui-popup-dark` let a UI
  theme set the sidebar's dark surfaces (fluent and shadcn do).
- `intlLocale()` — maps the hosts' `ku` (Sorani) to ICU's `ckb`, so Kurdish dates and
  numbers format in Kurdish instead of falling back to English.
- **UI themes, picked by the server (§11.11).** `uiTheme` on the platform payload
  chooses the component look: `vibrant` (default — the existing look), `soft`,
  `minimal`, and two new ones — **`material`** (Material 3 filled text fields with a
  floating label, pill buttons, data-table rows) and **`laravel`** (Breeze/Jetstream
  inputs, uppercase tracking-widest buttons, gray-50 table header, Laravel's segmented
  paginator) — and **`shadcn`** (zinc neutrals, hairlines, soft focus ring) and **`fluent`**
  (Microsoft Fluent 2: bottom-stroke inputs, DataGrid, high-contrast focus). All seven ship in `main.css`, scoped under `[data-dui-ui="<name>"]`, which
  `plugins/dynamic-platform.ts` sets on `<html>` during SSR — no flash, no rebuild, and a
  `refresh: "platform"` repaints it live. Server-only: there is no env var. Absent or
  unknown ⇒ `vibrant`.
- **"All" in the paginator's rows-per-page select (§3.8)** — shown only when the table
  sends `showAllLimit`, and sent as `per_page: 0`. The paginator pages by the cap, so a
  table larger than it still shows its pages and an honest range. `BasePaginator` gains
  `showAllLimit`; `BaseTable` and `DynamicCardGrid` pass it from `table_data`.
- `UI_THEMES`, `DEFAULT_UI_THEME`, `UI_THEME_ATTRIBUTE`, `uiThemeName()` and the
  `UiThemeName` type, exported from the package root; `usePlatform().uiTheme`.
- Theme hooks for what used to be hard-coded per component: `.ui-label`, `.ui-helper`,
  `.ui-error-text`, `.ui-field-box`, `.ui-btn--sm|md|lg`, `.ui-table-head`,
  `.ui-table-body`, `.ui-pager*`, `.ui-form-actions`. The full contract is listed in
  `main.css` and `wiki/Theming.md`.

### Changed

- Money on show pages always has two decimals and a space before the currency
  (`12.50 USD`, not `12.5USD`).
- **The server's palette now out-ranks the host's brand CSS.** The brand tier is written
  at `:root:root`, so a colour picked on the ui-settings screen applies even on a host
  that sets the same `--dui-*` hooks on `:root` (before, the host's sheet won the tie and
  the choice never showed). A host's CSS is still the brand whenever the server sends no
  colours.
- **Boolean fields** render as one row: label and hint beside the switch, inside the
  theme's field box, aligned with the field next to it.
- **Section containers and file boxes use translucent dark surfaces** instead of fixed
  grays, so they match the card in every theme (they were navy boxes in fluent/shadcn).
- A select whose options include `""` as a real choice ("Default") shows that option
  selected instead of the placeholder.
- Default date formatting is a medium date (`26 Aug 2026`) with Latin digits.
- **Every input widget now reads its label, helper and error text from the theme**,
  and the select (vue-multiselect), phone input and colour picker draw their box from
  the same selector group as `.ui-input` — so they match the text box beside them in
  every theme. The box look moved out of `_selectInput.css` / `_telInput.css` into the
  theme files.
- **Buttons.** Size is now a theme modifier, so laravel's buttons can be uppercase xs and
  material's pills. The stray `mx-1` on every `BaseButton` is gone (callers already use
  `gap`), the label is a `<span>` instead of a block `<p>` inside a `<button>`, and the
  spinner is sized to the label instead of lucide's 24px. Vibrant's primary gradient now
  runs deep → brand, fixing white-on-light contrast at its end, and the primary button
  in the vibrant form title is inverted so it no longer vanishes into the gradient bar.
  The page header's create button lost its physical `mr-2` (wrong side under RTL), and
  the active-filter state tints with the brand instead of a forced gray slab.
- **Table header.** One themed background for the whole header row instead of one per
  `th` (vibrant's gradient restarted at every column and read as stripes), on an opaque
  base so rows no longer show through the sticky header. Labels no longer wrap, align to
  the start, and the WHOLE label is the sort button — the click used to sit on the
  16px icon only. Sorted headers carry `aria-sort`.
- **Pagination** is styled by the theme instead of fixed scoped CSS, and sits OUTSIDE the
  table's horizontal scroller — on a wide table it used to slide off-screen with the
  columns. The chevrons mirror under RTL. The gap between pager buttons is the theme's
  (laravel joins them into one segmented control).
- **Vibrant form title** is a light header with a thin gradient accent instead of a tall
  filled pink bar.

### Fixed

- The dynamic-page route no longer logs Nuxt's "`setPageLayout` should not be called
  on the server within a component" warning on every page load: it now calls
  `setPageLayout` only when the resolved layout differs from the route's own.
- An empty textarea no longer collapses when it mounts before it is laid out.
- Translation groups inside a section container honour `colSpan: 2`.
- Tooltips on icon `BaseButton`s were clipped by the button's own `overflow-hidden`.
- **Selects rendered as plain white boxes in any theme whose box differs from
  vue-multiselect's default** (seen in material): hosts import the vendor CSS after the
  layer, and its `.multiselect__tags` won on order. Themes now target
  `.multiselect .multiselect__tags`; the error border is `.multiselect.has-error …`.

## [1.19.0] — 2026-10-04

**Minor.** Fill actions and a submit button in the form's title row, plus translation
fixes found running the layer under Arabic (pay4me). Pairs with `ariya-tech/dynamic-ui`
**v1.19.0** (`DynamicForm::fillAction()`).

### Added

- **Fill actions (`fillActions`, NUXT_INTEGRATION.md §2.18).** Buttons in a form's title
  row that send the current values to an endpoint and fill the form with the `data` it
  answers — nothing is saved. Built for "fill the Arabic, press Translate". Only fields
  the form has are written; a 422 shows inline. `useDynamicForm()` gains
  `runFillAction(action)`, `fillFrom(values)` and the `fillingAction` ref.
- **The submit button also sits in the form's title row**, beside the title, so a long
  form saves without scrolling to the end. The foot keeps its own. Not shown in a modal
  form (`hideTitle`). Submits and fill actions disable each other while one runs.

### Fixed

- **The error page could never be translated.** `<DynamicErrorPage>` read its copy from
  `ui.error.*`, but hosts define `ui.error` as a string (the layer's own "Something went
  wrong" toast), and vue-i18n cannot hold a key that is both a string and a namespace —
  so every language showed the English fallback. The keys are now `ui.error_page.*`
  (NUXT_INTEGRATION.md §13.3); the old `ui.error.*` key is still consulted second.
- **Dates ignored the host's language.** `formatDate` (table date cells, show `date`
  fields, the notification list) and the show `datetime` field formatted in the
  RUNTIME's locale — Node's during SSR, the browser's after hydration — so an Arabic
  portal showed `10/3/2026` and the two renders could disagree. They now use
  `config.locale`, which the Nuxt plugin already fills from the active i18n locale.
  `formatDate(value, locale?)` gained the optional second argument.

---

## [1.18.1] — 2026-09-30

### Fixed

- **The presence dot now renders on a `has_action` column.** `DynamicCell` suppressed
  `->onlineStatus()` whenever the column was an action column, but the usual host for
  the dot is a name that links to its show page — which is `has_action`. The avatar and
  dot already render ahead of the action section, so the exclusion was simply removed.

---

## [1.18.0] — 2026-09-30

**Minor, with a behaviour change for hosts that relied on the defaults.** Pairs with
`ariya-tech/dynamic-ui` v1.18.0 (no code changed there; version alignment).

### Changed

- **`dynamicUi.pageResolveUrl` and `dynamicUi.platformUrl` have no default any more.**
  `NUXT_PUBLIC_DYNAMIC_UI_PAGE_RESOLVE_URL` used to fall back to `/api/dynamic-page`
  and `NUXT_PUBLIC_DYNAMIC_UI_PLATFORM_URL` to `/api/platform`, so every host that never
  implemented §10/§11 paid a guaranteed-404 request — the platform one on every app
  start, from SSR *and* the browser. Unset now means **not called at all**:
  - `plugins/dynamic-platform.ts` and `usePlatform().refresh()` skip the request; the
    app keeps the built-in palette and its own name/logo props, exactly as a failed
    request already left it. The `defaultTheme` tier is still painted.
  - `DynamicPageRoute.vue` skips the resolve and renders the in-place 404.
  - The dev/build env warning now describes these consequences.

  **Upgrading:** a host that serves either endpoint and relied on the default must now
  set the env var (or `runtimeConfig.public.dynamicUi.*`) explicitly.

---

## [1.17.0] — 2026-09-30

**Minor.** Pairs with `ariya-tech/dynamic-ui` (the `onlineStatus()` builders).

### Added

- **Presence dot beside a value** (`->onlineStatus()` on the backend). A column's
  `status_key` puts it on the corner of the cell's `image_key` avatar — or before
  the value when there is none — the way `image_key` adds the avatar; a show
  field's / the show header's `status` does the same there, and a show-table
  column's `status_key` before each cell. `online` → green, `away` → yellow,
  `busy` → red, each pinging; `offline` → a still gray dot. Booleans and `1`/`0`
  are accepted (true ⇒ online), as are `idle`/`dnd`; anything else is offline.
  Tooltip from `status_labels`, else the host's `ui.status_<status>`, else
  English. The ping honours `prefers-reduced-motion`. Exported as
  `<OnlineStatusDot>` (+ the `OnlineStatus` type). NUXT_INTEGRATION.md §6.0.1.

### Fixed

- **RTL: a multi-select chip's remove "×" overlapped its text.** vue-multiselect
  pins the icon to the physical right and doesn't flip it for `dir="rtl"`, so in
  Arabic it sat on the chip's first letters while the room reserved for it (the
  chip's logical end padding) stayed empty. The icon now sits at the chip's
  logical end in both directions.

## [1.16.1] — 2026-09-28

**Patch.** Pairs with `ariya-tech/dynamic-ui` **v1.16.1** (no code changed there;
version alignment only).

### Changed

- **`<DynamicErrorPage>` drops the `logo` prop.** Sat above the status icon,
  competing with it for the same "what is this screen" attention the icon
  badge (1.16.0) already carries — one focal point reads clearer than two. A
  host still passing `:logo` sees it silently dropped (Vue forwards it as a
  plain attribute on the root `<main>`, which does nothing); remove the prop.

## [1.16.0] — 2026-09-28

**Minor.** Pairs with `ariya-tech/dynamic-ui` **v1.16.0** (no code changed there;
version alignment only).

### Changed

- **A failed dynamic-page resolve no longer tears down the whole app (§10, §13).**
  `DynamicPageRoute.vue` used to answer a missing/failed page with
  `showError({ fatal: true })`, which unmounts the ENTIRE app and mounts only the
  host's `error.vue` in its place — correct for "the app itself broke", far too
  heavy for "this one URL has nothing behind it" (a stale link, a bot probing
  `/wp-admin`, a deleted record), which is the overwhelmingly common case. It now
  renders `<DynamicErrorPage>` **in place** instead: the route's own layout (sidebar,
  chrome, every other tab's client state) stays exactly as mounted, and only that
  route's content changes. The real HTTP status is still reported faithfully via
  `setResponseStatus`, so a 404 still answers 404 (crawlers, uptime checks and cache
  layers all see the real code) and a 401/403/5xx still carries its own status.
  `dynamicPageRoute()` gained two new options to support this — `home` and
  `loginPath` (both default sensibly, `/` and `/login`) — since this component has
  no parent to hand the error screen's "go home"/"sign in" clicks to. A host that
  was relying on `error.vue` seeing a failed resolve (a custom Sentry breadcrumb, a
  redirect there) needs to move that logic to `DynamicPageRoute.vue`'s new inline
  path instead; `error.vue` is unaffected for every other kind of fatal error.

### Fixed

- **`<DynamicErrorPage>`'s icon read as a smudge, not a status.** A flat 64px badge
  holding a 20–32px icon (the exact pixel size depended on which of two
  conflicting size hints — the `size` prop vs. the `class`, whichever CSS or the
  attribute happened to win) had no visual weight next to the surrounding copy.
  The badge is 96px now, with a soft glow behind it and a ring for definition, the
  icon itself an explicit 40px; the logo above it went from 48px to 64px tall.
  Themed off the same `primary` token as before — no new host configuration.

---

## [1.15.1] — 2026-09-28

**Patch.** Pairs with `ariya-tech/dynamic-ui` **v1.15.1**.

### Fixed

- **A `multiple` select no longer closes after each pick.** `BaseSelect` hard-coded
  `close-on-select` to `true`, so choosing several options meant reopening the
  dropdown (and re-typing the search) once per option. It now closes on select only
  in single mode; a multi-select stays open until the user clicks away.

---

## [1.15.0] — 2026-09-27

**Minor.** Pairs with `ariya-tech/dynamic-ui` **v1.15.0**.

### Added

- **An editable avatar beside a cell's value (`image_editable`, §3.6).** The
  `image_key` thumbnail a name column shows could only be looked at; changing the
  picture needed a second, `display_type: "image"` column showing the same face
  again. With `image_editable: true` the avatar itself is the upload target: clicking
  it picks a file and POSTs `{ id, column: image_key, value: <file> }` as multipart
  to the table's `editableUrl` — the request an image cell already makes, so an
  endpoint that accepted an avatar column accepts this unchanged. Independent of
  `editable`: the value beside it stays read-only unless that is set too. A row with
  no avatar shows a placeholder that is itself the upload button.

---

## [1.14.0] — 2026-09-26

**Minor.** Pairs with `ariya-tech/dynamic-ui` **v1.14.0**, which adds the platform
settings screen behind `ALLOW_EDIT_PLATFORM_SETTING`. No layer change is needed to
render it: it is a §7 tabbed form served through the §10 dynamic-page route, and it
answers the existing §11 brand endpoint.

### Fixed

- **A 404 from the dynamic-page route was reported to Sentry.** A resolve with
  no page `throw`-ed out of setup, which reaches error trackers through Vue's
  error handler (`vue:error`) — and @sentry/nuxt reports that hook whatever the
  status, so every unknown URL and every bot probe became an issue. The first
  render now raises it with `showError()`, which goes through `app:error`, where
  trackers filter 3xx/4xx and still report a 5xx. The HTTP response keeps the
  real status. A host with its own catch-all page copied from this one should
  make the same change.
- **The error page's buttons had no padding.** `.ui-btn` carries none in any
  theme — sizing is `BaseButton`'s `size` prop — so the bare buttons on
  `DynamicErrorPage` rendered as a label with a background hugging it. They are
  now padded and share a minimum width.

---

## [1.13.1] — 2026-09-23

**Patch.** The 1.13.0 custom-component registry never rendered anything. Pairs
with `ariya-tech/dynamic-ui` **v1.13.1**.

### Fixed

- **A forwarded slot suppressed the fallback the registry lives in.** Every
  component that passes `#custom` / `#custom-section` down declared it
  UNCONDITIONALLY:

      <template #custom="slotProps">
        <slot name="custom" v-bind="slotProps" />
      </template>

  So the child always received a `custom` slot — one that rendered nothing when
  the host had given none. A slot's fallback only runs when the slot is
  *absent*, so the registry lookup added in 1.13.0 was unreachable: a host that
  registered components instead of forwarding a slot got a blank space where the
  widget should be.

  All eight forwarding sites are now guarded on `$slots.custom` /
  `$slots['custom-section']`, so the slot is declared only when the host
  actually supplied one.

### Notes

- **Nothing that worked before was affected.** A host passing a real `#custom`
  slot behaved correctly throughout — the guard preserves slot precedence, and
  that case is covered. Only the 1.13.0 registry path was broken, and it had no
  users yet.
- The failure was invisible to a build. It compiles, it type-checks, it renders
  an empty node. Verified this time with an actual SSR render of the structure:
  unguarded + no host slot renders nothing; guarded + no host slot renders the
  registered component; guarded + a host slot still renders the host's.

---

## [1.13.0] — 2026-09-23

**Minor.** A registry for server-declared custom components, so a host no longer
needs a page file per portal just to forward a slot. Pairs with
`ariya-tech/dynamic-ui` **v1.13.0**.

### Added

- **`createDynamicUI({ customComponents })`** — components for `custom` fields
  (§2.13) and `custom` show sections (§6.2), keyed by the name the backend
  sends:

      customComponents: { TeethSelector, TeethChart }

  `DynamicFormInput` and `DynamicShowComponent` resolve them directly, so a
  screen carrying a custom widget can be a plain resolved page.

- **`normaliseCustomName()`**, exported. Lookup tolerates casing and
  separators, so `TeethChart`, `teeth-chart` and `teeth_chart` are one key. A
  spelling mismatch between the backend and the host would otherwise render
  NOTHING, silently — an absent custom component is indistinguishable from a
  field the schema chose to omit.

### Notes

- **The `#custom` / `#custom-section` slots still WIN.** The registry is their
  fallback, so an app already forwarding slots is untouched and adopting this is
  additive rather than a migration.
- **The registry resolves LAZILY, and that is not an optimisation.** Layer
  plugins run before host plugins — the same ordering that makes
  `$dynamicUiHttp` a lazy read rather than a captured value — so a registry
  snapshotted at install would be permanently empty for exactly the hosts that
  use it. It is memoised only once something is actually registered, so a host
  plugin that has not run yet cannot pin an empty result forever.
- The Nuxt layer reads the host's entry through `$dynamicUiCustomComponents`,
  the same seam `$dynamicUiHttp` uses.

---

## [1.12.0] — 2026-09-22

**Minor, backend-only.** No frontend changes. Released to hold the lockstep with
`ariya-tech/dynamic-ui` **v1.12.0**, which moves the Telegram database backup out
of env and into the admin panel.

Nothing in this layer needed to change: the backup settings screen is built from
the PHP side's `BackupSettingsForm`, so it arrives as an ordinary DynamicForm
and the existing `list`, `text` and `boolean` inputs render it. That is the
contract working as intended rather than an omission.

Upgrade both halves together, as always — the version numbers are the pairing.

---

## [1.11.0] — 2026-09-22

**Minor.** A fourth theme colour, ten named presets, and acting on a response's
`refresh` flag. Pairs with `ariya-tech/dynamic-ui` **v1.11.0**.

### Added

- **`secondary` — a fourth themed colour** (§11.4). New `--dui-secondary` /
  `--dui-color-secondary` hooks, the same three-tier chain as the primary, wired into
  `--c-secondary` and registered with Tailwind so `bg-secondary`, `text-secondary` and
  `border-secondary` work.

  Its built-in fallback is the PRIMARY's own channels, not a second hardcoded hue: an app
  that has never set an accent should look monochrome-branded rather than sprouting an
  arbitrary teal next to its logo. No numeric ramp — a secondary is used as one tone, and
  nine shades of it would be nine more literals to keep in step with a palette the server
  owns.

- **Ten named theme presets** (§11.8), each setting all four colours in both modes.
  `themePresetOptions()` returns `{ value, label, swatch }` per preset, where `swatch` is
  the four hexes — so a picker can show the palette and not just its name. The eight
  1.10.0 slugs are unchanged; `light-blue` and `crimson` are new.

- **Acting on a response's `refresh` flag** (§15). `refreshTargets(response)` /
  `wantsRefresh(response, target)` read it, and `usePlatform().refresh()` re-requests the
  brand and repaints — the head injection is reactive, so replacing the state is all it
  takes.

  The layer honours the flag in `plugins/dynamic-ui.ts`, which wraps the HTTP adapter:
  that is the one place every library request passes through whatever adapter the host
  supplied, so it is honoured once rather than in each caller. Targets apply
  narrowest-first with `app` LAST, because a full reload discards everything in flight
  including the other refreshes.

  It runs inside `nuxtApp.runWithContext()`. This fires after an `await` on the request,
  so no component instance is current and no Nuxt context is on the stack — the
  `useNuxtApp()` that `useState` reaches for would throw `[nuxt] instance unavailable`, on
  exactly the successful save the feature exists for. Same class of bug as the 401 handler.

  `session` is announced rather than performed: the session lives in the host's own auth
  store, so the layer dispatches a `dui:refresh-session` window event. Doing nothing
  silently would make the flag look supported when it is not.

---

## [1.10.0] — 2026-09-21

**Minor.** Server-composed dashboards, a shared error page, and a real dark-mode brand.
Pairs with `ariya-tech/dynamic-ui` **v1.10.0**.

### Added

- **Dashboards (§12) — the one screen every panel had to hand-write.** A
  `DynamicDashboard` is now the same kind of object as a table or a show page: the
  backend describes the KPI tiles and the widget grid, `<DynamicDashboardComponent>`
  renders them, and **adding a chart is a backend change**. A new `dashboard` dynamic
  page type (§10) wires it to a URL, so a second app gets the same dashboard for the
  cost of a resolver.

  Five widget types on a 12-column grid: `chart`, `list` (a leaderboard), `table`,
  `html` and `calendar` (resources against days, with weekly availability and one-off
  events). Eight chart kinds — line, area, bar, stacked bar, horizontal bar, donut, pie
  and radial.

  **There is no charting dependency.** Every plot is plain SVG and CSS, which is also
  why the kind list is a closed union: a backend can only ask for a shape the panel can
  actually draw, instead of naming one and having the widget silently vanish. The maths
  a charting library would have provided is exported (`plotPoints`, `smoothPath`,
  `areaPath`, `arcSlices`, `valueBounds`, `alignSeries`, `colorAt`, `CHART_PALETTE`) for
  a host laying out its own plots.

  Two decisions worth knowing before building one: a widget's `width` is a **fraction**
  (`half`, `two_thirds`) and not a column count, because the grid is 12 columns on
  desktop and 1 on mobile and the backend cannot see the breakpoint; and a `null` in a
  series is a **gap**, not a zero — the line breaks across it rather than interpolating
  data that does not exist, and a gappy series gets no area fill for the same reason.

  `refreshInterval` polls, **pauses while the tab is hidden**, and fires once the moment
  it regains focus. A dashboard left open overnight costs nothing and is current the
  second it is looked at again, instead of showing yesterday until the next tick.

- **`<DynamicErrorPage>` (§13) — the 404/403/401/5xx screen, once.** Every app in this
  family was writing its own, and each one slightly differently: different copy, a
  hard-coded brand colour, and usually no distinction between the statuses that need
  different things from the reader. This one is themed off the `--dui-*` hooks and its
  copy goes through `t()`, so a host translates it instead of forking it.

  It **does not redirect**. A 401 renders a "sign in" button and emits `action`; the
  host decides what that means, because only the host knows which portal the browser is
  on and which cookie holds that portal's token — the same split §10 already draws for a
  failed resolve. It also takes no layout, because a fatal error can come *from* the
  layout, and an error page that re-mounts the thing that just threw renders a blank
  screen instead of the message.

  **403 is deliberately not grouped with 401**, which is the distinction most
  hand-written error pages miss: on a 401 the caller is unknown and a login form is the
  answer; on a 403 they are known and merely lack a permission, so a login form they are
  already past just loops them.

- **Theme presets and a default panel theme (§11.8).** Eight presets — `panel`,
  `emerald`, `blue`, `violet`, `rose`, `amber`, `slate`, `teal` — each carrying **both**
  modes' shades, exported as `THEME_PRESETS` / `themePreset()` / `themePresetNames()`.

  `panel` is painted automatically when a platform response carries no colours, so a
  tenant who has never opened a branding screen gets a coherent panel in both modes
  instead of the library's legacy gold. Override with
  `NUXT_PUBLIC_DYNAMIC_UI_DEFAULT_THEME`, or set it to `""` to paint none.

- **`iconDark` / `faviconDark` on the platform payload (§11.9).** Fields rather than
  something derived, because a colour can be chained from light to dark by the
  stylesheet and a raster logo cannot: a wordmark exported as dark ink on transparent is
  simply invisible on a near-black sidebar. Both swap with the **app's** colour scheme,
  not the OS's — that is the one the frontend can observe, and a light OS running the
  panel in dark mode is the common case they exist for. Absent ⇒ the light asset is used
  in both modes.

- **`usePlatform()`** — the resolved brand (`name`, `icon`, `favicon`, `theme`,
  `themeColor`), with the light/dark variants already picked. It **reads** the plugin's
  state and never re-requests: a component that fetched on its own would race the
  plugin, and a page with both a sidebar and a splash would do it twice.

- **`<meta name="theme-color">` and `<link rel="apple-touch-icon">`** are now emitted
  from the platform payload, so the browser chrome and an installed PWA's splash match
  the panel instead of disagreeing with it. The colour is derived from the brand rather
  than being its own field — a separate one would immediately drift from the brand it is
  meant to match, and nobody notices a wrong `theme-color` until they install the app.

- **`config.locale`** in the DI context, filled by the layer from the active i18n
  locale. Number formatting needs an explicit locale because `toLocaleString()`'s
  default is the **environment's**, and the server's is not the browser's — a dashboard
  figure rendered "1,240" on one side and "١٬٢٤٠" on the other, i.e. a hydration
  mismatch on the most prominent number on the page.

### Changed

- **`<DuiSidebar>` falls back to the platform brand.** `brandName` and `logo` are now
  optional, and an empty one makes the component read `usePlatform()` itself — so the
  §11.5 order (sidebar → platform → the host's prop) holds with no host wiring. Passing
  both still wins, unchanged.

- **`assets/css/_theme.css` gained a third tier**, `--dui-default-*`, between the brand
  hooks and the built-in palette. The default panel theme is written **there**, and the
  tier is the whole design: emitting it into `--dui-*` would have put the plugin's
  injected `<style>` in a specificity tie with every host's own `brand.css`, later in
  document order — and quietly turned apps that have been branded for years indigo the
  day they upgraded. A host or a tenant that has said anything at all still wins.

- **`themeCss()` / `themeCssVars()` take an optional tier** (`"brand"` | `"default"`).
  The default is `"brand"`, so existing calls are unchanged.

- **A dashboard widget's `width` may now be an integer 1-12**, not only one of the six
  named fractions (§12.2). `WidgetWidth` widened to `WidgetWidthName | number`, and the
  renderer carries a second literal class map for the twelve counts — written out in
  full, like the first, because a generated `lg:col-span-${n}` is invisible to
  Tailwind's scanner and survives dev while vanishing in production.

  The tablet span is derived by halving and rounding up (a 5 becomes 3, a 1 stays 1),
  which is exactly the reinterpretation the fractions exist to avoid — so they remain
  the recommended spelling. A count arriving as the string `"4"` is accepted, since
  that is what a hand-built payload often sends and treating it as an unknown fraction
  would silently full-width the widget.

- **The `vue` peer range is now `^3.5.0`** (was `^3.4.0`). The charts use `useId()`,
  which landed in 3.5 — and the range was already understated, since the `nuxt ^4.0`
  peer next to it cannot be satisfied by anything older than 3.5 anyway.

### Fixed

- **Two dependencies the package imports were never declared** — `vue-multiselect`
  (imported by `BaseSelect.vue` *and* `@import`ed by `assets/css/_selectInput.css`) and
  `@vueform/toggle`. Installed as a git dependency the package sits under the host's
  `node_modules` root, so upward resolution quietly found the host's copies and the gap
  was invisible. Link it from a folder outside the host tree — the ordinary way to
  develop against it — and the build fails on a CSS `@import` it cannot resolve. Both
  are now real dependencies.

---

## [1.9.2] — 2026-09-17

**Patch.** Four bug fixes. Pairs with `ariya-tech/dynamic-ui` **v1.9.2**.

### Changed

- **The `Releasing` wiki page still described the two repos as "versioned
  independently".** That policy was replaced by lockstep releases on 2026-09-16 and
  removed from both `CLAUDE.md`s, both release skills and both changelog intros — the
  wiki was missed, so the one page someone reads *while* cutting a release was the one
  still giving the old answer. It now states the lockstep rule, shows the branch and the
  tag pushed as separate commands (chained with `&&`, an earlier non-zero exit has
  silently skipped the commit while the tag still went up), and stops claiming neither
  package has a test suite — `php/` has had one since 1.5.0.

### Fixed

- **A dynamic page threw `[nuxt] instance unavailable` when the resolve came back 401 or
  403.** Two faults on the same path.

  The catch-all route re-raised a failed resolve from a **watcher**, and a watcher
  callback runs in a reactive flush: no component instance is current and no Nuxt context
  is on the stack, so the `useNuxtApp()` that `showError()` and `setPageLayout()` both
  reach for had nothing to resolve against. Every Nuxt call the route makes after its
  top-level `await` now goes through `nuxtApp.runWithContext()` — the watcher, the layout
  application, `refresh()`, and the resolve handler itself, so a host HTTP adapter that
  refreshes a token or reads a cookie on a 401 finds a context too.

  It showed up on 401/403 rather than on a 404 because those are the statuses that reach
  that branch with the session already gone — which is the second fault: **a failed
  resolve was raised as 502 whatever the backend said**. It now keeps its own status:
  any `400`–`599` passes through — `401`, `403`, `419` (Laravel's expired session), `422`,
  `429`, `503` — and only a request that produced no usable status at all (DNS, TLS, CORS,
  a timeout) becomes a 502. Range-checked, because one of the spellings `statusOf()` reads
  is a field of a JSON body rather than a real HTTP status. That matters because the
  resolver sits behind the same auth middleware as the pages it describes, so an expired
  session answers 401 and the host's `error.vue` is what redirects to sign-in. Reported as
  502 it was indistinguishable from a dead backend, and a logged-out user got "Bad
  Gateway".

- **Flipping a toggle left the row wearing its old `_row_color`.** The toggle POSTed to
  its own `linkAddress` and read nothing off the response but `message`, so a row whose
  tint, timestamp or status the server recomputed on the same request kept describing the
  state it had just left until something refetched the table.

  A `{ "row": { … } }` response is now **merged over the row**, exactly as an inline
  edit's already was (§3.5) — one `adoptRow()` shared by the text edit, the image upload
  and the toggle, since all three change one cell of a row the server may have changed
  more of. A response carrying only a message still works: the switch moves and nothing
  else does. `_row_color` on a searchable table's rows was never written down anywhere;
  it is now §3.1.2.

- **The platform brand could be pinned to a cached snapshot.** `/api/platform` was fetched
  during SSR and the result travelled in the page payload — but that payload is part of
  the rendered HTML, so a CDN, an `swr`/`isr` route rule, a prerendered route or the
  back-forward cache handed the next visitor whatever brand was current when the page was
  *rendered*. A tenant who changed their logo had to wait out a cache they could not see.

  The client now re-requests **at every app start**, in the background, without blocking
  boot: the payload's brand is already painted, this only corrects it. `useHead` is
  reactive rather than a snapshot taken during setup, so a brand that moved repaints as
  soon as it lands; a failed refresh keeps whatever is on screen. A host that wants only
  the one request overrides `app/plugins/dynamic-platform.ts`, as it can any layer file.

- **An image column that used `->image()` could not be edited.** Not a frontend fault, but
  the API made it near-impossible to get right: `->image($key)` hangs a thumbnail *beside*
  a text cell, so `->editable()` on such a column gives a text box over the URL and a
  thumbnail that ignores clicks — the upload editor dispatches on `display_type`, which
  never became `"image"`. The backend gains `TableColumn::imageCell()` (v1.9.2); §3.6 and
  the wiki now name the trap instead of leaving it to be rediscovered.

---

## [1.9.1] — 2026-09-16

**Patch.** One addition, one removal. Pairs with `ariya-tech/dynamic-ui` **v1.9.1**.

### Added

- **The layer now warns about every env key it reads that nothing set** — once, at dev
  or build start: `WARN [dynamic-ui] N of 6 env keys are not set`, each line naming the
  key, the config it feeds, and what the app does without it. Every one of those keys
  has a fallback, which is exactly the problem: an unset key is silent at build time and
  surfaces hours later as "the map is grey" or "every request 404s against the Nuxt
  origin".

  - **A value supplied any way counts as set** and drops out of the list: either env
    name, or `runtimeConfig.public.dynamicUi` in the host's own `nuxt.config.ts`. The
    check runs on `modules:done`, so a host *module* that writes runtime config counts
    too — the alternative warns at hosts that configured the layer correctly, which
    trains people to ignore the block.
  - **"Either env name" is two different strings** for four of the six keys. What
    `nuxt.config.ts` reads while the app is BUILT (`NUXT_PUBLIC_GOOGLE_MAPS_API_KEY`)
    is not the name Nuxt derives from the config PATH, which is the only one that can
    still move the value in an already-built app
    (`NUXT_PUBLIC_DYNAMIC_UI_GOOGLE_MAPS_API_KEY`). Both are accepted, and README §2.4
    now tabulates the pairs instead of mentioning three keys in a footnote.
  - `dynamicUi: { envWarnings: false }` silences the block.
  - The list lives in `module.ts` → `DYNAMIC_UI_ENV_KEYS`, with a pointer to it from
    `nuxt.config.ts`: a key added to one and not the other makes the warning quietly
    stop covering the whole surface.

### Removed

- **`dynamicUi.sessionUrl` and `NUXT_PUBLIC_DYNAMIC_UI_SESSION_URL`** (added in 1.7.2).
  `app/layouts/dynamic-panel.vue` now uses a fixed `/api/profile`.

  A removal in a patch release, deliberately: the only thing in-tree that ever read the
  key was that example layout, and a host whose profile route lives elsewhere overrides
  the layout *wholesale* — Nuxt resolves a host `app/layouts/dynamic-panel.vue` ahead of
  the layer's — so a host needing a different address was never reaching the knob to
  begin with. The session is one route on the app's own API, not a per-deploy address,
  which is what separates it from `pageResolveUrl` and `platformUrl`. §9.6 says this
  now, in both repos. **If you did set that env var, confirm your profile route is
  `/api/profile`, or ship your own layout.**

## [1.9.0] — 2026-09-16

**Minor.** Additive; nothing removed. Pairs with `ariya-tech/dynamic-ui` **v1.9.0**.

### Added

- **Server-driven platform branding** — name, icon, favicon and brand colours, from one
  **public** endpoint (`NUXT_INTEGRATION.md` §11). Until now branding was host CSS plus
  hard-coded props, fixed at deploy, so one deployment could only ever be one brand.

  - **Public and unauthenticated on purpose.** The login screen has to be branded
    *before* a session exists, and branding is per-TENANT where the session (§9.6) is
    per-USER — which also makes this response cacheable in a way session data never is.
    §9.6 now says explicitly that branding does not ride the session request, and why.
  - **The fallback was already there; this only had to not break it.**
    `assets/css/_theme.css` never *sets* a `--dui-*` hook, it only reads one, so an
    undefined hook falls through to the built-in palette. The work was therefore to emit
    a declaration for a shade that arrived and **nothing at all** for one that did not —
    because `--dui-primary: ;` is *not* equivalent to undefined: an empty custom
    property makes `var()` substitute empty, the declaration goes invalid at
    computed-value time, and the colour resolves to `unset` rather than to the fallback.
  - **One hex per shade**, mapped to the two representations the stylesheet needs: RGB
    channels for `--dui-primary*` (so `bg-primary/10` works — a hex there produces no
    colour at all) and the hex itself for `--dui-svg-primary` / `--dui-color-primary*`.
  - **A light brand themes both modes.** Each `.dark` rule chains
    `--dui-dark-primary` → `--dui-primary` → the fallback, so `theme.dark` is only for
    where dark mode should genuinely differ.
  - **Validated, not trusted.** Colours must be `#rgb`/`#rrggbb` — `red`, `#ff`, a
    `javascript:` URL and an attempted `}` CSS escape are all dropped to the fallback
    rather than emitted. `icon`/`favicon` go through the same `src` rule as a schema
    `icon` (§6.0), so a protocol-relative `//host/x.png` is rejected.
  - **Precedence:** `sidebar.brandName`/`sidebar.logo` stay authoritative where present
    — one app can serve an admin panel and a customer portal with different names — with
    the platform values as the tenant-wide default beneath, and the host's own props
    below that.

  Frontend pieces: `dynamicUi.platformUrl` (default `/api/platform`, env
  `NUXT_PUBLIC_DYNAMIC_UI_PLATFORM_URL`), the `DynamicPlatform`/`DynamicTheme` types, the
  exported `themeCss()` / `themeCssVars()` / `hexToChannels()` helpers, and
  `plugins/dynamic-platform.ts`.

  - **It injects through `useHead`, not `documentElement.style.setProperty`.** Setting
    the properties after hydration paints the fallback palette first and repaints branded
    a tick later — a visible flash of the wrong brand on every cold load, which is the
    one thing this feature exists to prevent. The `<style>` ships inside the HTML that
    first painted.
  - **It fails open.** A missing endpoint, a 500 or a malformed colour leaves the CSS
    fallbacks and the host's props exactly as they were. Nothing here throws.
  - The payload is cached in `useState`, so the client does not re-request what SSR
    already fetched, and a bare object (no `platform` wrapper) is accepted so a host can
    serve it from an existing settings endpoint unchanged.

## [1.8.2] — 2026-09-16

**No code changed — version alignment**, plus the policy that now makes it mandatory.

`ariya-tech/dynamic-ui` **v1.8.2** fixed three serialisation bugs (a select option
valued `"0"` shipped with no value; a select field lost its current value when that
value was `"0"`) and added that package's first test suite. None of it touches this
layer — but the two halves now release in **lockstep**, so this tag exists to keep the
pair readable.

### Changed

- **The two repos release in lockstep from now on.** The version NUMBERS always match;
  only the tag PREFIX differs (`1.8.2` here, `v1.8.2` there). A change to either half
  means a release of both, even when one has no code change — tagged, with its
  changelog saying so. Recorded in `CLAUDE.md` and the `release` skill, and the earlier
  "the layers version independently" wording is gone from both.
  - This reverses what 1.8.1's entry said ("a one-off alignment, not a commitment to
    lockstep"). It is now the commitment.

## [1.8.1] — 2026-09-16

**Version alignment. No code changed — `1.7.3` and `1.8.1` are byte-identical.**

Released only so the two halves read as a pair: `@ariyatech/dynamic-ui` **1.8.1** and
`ariya-tech/dynamic-ui` **v1.8.1**. The navigate-to-show convention (§3.3.2) spans both
repos, and its backend half took the version to 1.8.x — a minor there, because
`generateActions()` stopped emitting a show button — while the frontend half was a
patch. Matching numbers make it unambiguous which pair belongs together.

The layers still version independently by design; this is a one-off alignment, not a
commitment to lockstep. Nothing here needs upgrading from 1.7.3.

## [1.7.3] — 2026-09-16

**Patch.** One fix, plus the frontend half of a convention documented in §3.3.2. Pairs
with `ariya-tech/dynamic-ui` **v1.8.0**, which carries the behaviour change.

### Fixed

- **A linked primary column was swallowed by the card's actions slot.** `getCardSlots()`
  short-circuited on `has_action` before it read `card_slot`, which was harmless while
  the two never co-occurred — but a primary column that links to its own show page
  (§3.3.2) carries `has_action` *and* is normally the card's title, so a column
  annotated `cardTitle()` silently lost its heading and the card showed a bare link
  where the title belonged. An explicit `card_slot` now wins; a `has_action` column
  with no slot still becomes the actions slot, exactly as before.

### Notes

- **No renderer change was needed for the convention itself.** `DynamicCell`'s actions
  branch already renders an action with a `label` and no `iconName` as clickable text
  rather than a button, and `handleActionClick()` already routes an internal link
  through `navigate(toInternalPath(...))`. The frontend has always been able to draw
  this; what was missing was the backend saying it, and anyone writing it down.

## [1.7.2] — 2026-09-16

**Patch.** The shipped examples now demonstrate the conventions 1.7.1 wrote down,
instead of contradicting them. Additive: one new runtime-config key and two new
exported types, nothing removed.

### Added

- **`dynamicUi.sessionUrl`** (default `/api/profile`, env
  `NUXT_PUBLIC_DYNAMIC_UI_SESSION_URL`) — the profile / `check-login-status` endpoint
  that answers `{ user, sidebar }` (§9.6). Runtime config rather than a module option
  for the same reason `pageResolveUrl` is: it is an *endpoint*, so it differs per deploy
  while nothing about it is a build-time decision.
- **`IDynamicSessionResponse` and `DynamicSessionUser`** — the session payload's type.
  `DynamicSessionUser` names only the three fields `<DuiSidebar>` renders and keeps an
  index signature, deliberately: that object is the HOST's user, carrying an id, a role,
  a branch, and narrowing it here would force every host to cast to read its own fields.

### Changed

- **`app/layouts/dynamic-panel.vue` reads the sidebar from the session request.** It
  hard-coded `nav` and `user`, which is exactly what §9.6 says not to do — the layer's
  own worked example was teaching the pattern the docs had just argued against.
  - It fetches through the **injected `http` adapter** (`useDynamicUi()`), not a bare
    `$fetch`, so the host's bearer token, locale header and refresh-on-401 apply. That
    is the seam `$dynamicUiHttp` exists for, and a layout reaching around it would be
    the one request in the app that silently went out unauthenticated.
  - It still renders with **no backend at all**: a failed or absent session leaves
    `data` null and a built-in nav takes over, because this file's other job is being
    the install sanity-check you point a route at. A backend hiccup should degrade the
    shell's chrome, not blank the app.
  - A `401` stays the host's auth middleware to act on — the layout does not redirect.

### Notes

- `IDynamicSidebarResponse` is **deprecated but kept**: it models a `{ sidebar }`-only
  envelope, which is the dedicated sidebar endpoint §9.6 argues against. It is a
  published export, so removing it would break a host that imported it, and a §9.6
  payload still parses as its `sidebar` half.

## [1.7.1] — 2026-09-16

**Patch.** Four fixes and one addition, all in the Nuxt layer — **no `ariya-tech/dynamic-ui`
release is needed**. Everything here works against **v1.7.0** of the backend as it
stands: the new image cell is an existing column plus `display_type: "image"`, which the
PHP enum already has, and a tree's create button reads `createUrl`, which
`DynamicTree::createUrl()` already emits.

The shared contract gained the sections that describe all of it:
`NUXT_INTEGRATION.md` §3.5 (inline editing, which had never been written down), §3.6
(image cells) and a rewritten §3.3.1 / §8.3.

### Fixed

- **A tree page showed no create button, however the backend configured one.** The tree
  branch of `<DynamicPageComponent>` was the only one that didn't hand `table-columns` to
  `PageTitle` — and that prop is what carries the header's create button — so
  `tree_data.createUrl` reached the frontend and was then read by nothing at all.
  - `PageTitle` no longer requires a **title** to render the button either. It used to
    show only when `createButtonTitle` resolved, so a schema declaring just a
    `createUrl` — the half that actually says "this resource can be created" — got
    nothing; a label-less button now falls back to `ui.create` ("Create").
  - A URL still carrying a `:token` is treated as a **template, not a destination**: the
    header button emits `addButtonClicked` without navigating, rather than landing on a
    literal `:id`.

- **An inline editor opened EMPTY on `number` and `date` cells.** Both native controls
  silently refuse a value they can't parse and render blank, so a price the row carried
  as `"1,200.00"`, a quantity as `"12 kg"` or a date as an ISO timestamp all looked like
  the cell had been wiped — and there was nothing to edit, only to retype (and a blur
  then committed the empty box over real data). The draft is now normalised into the
  shape the control accepts, and falls back to a plain text box when it can't be, which
  at least shows the value. The editor also **focuses and selects itself** on open: it
  used to appear unfocused, so every edit cost a second click.

- **An inline edit ignored what the server sent back.** The optimistic write was final,
  so a value the endpoint normalised (trimmed, rounded, re-slugged) and any other field
  the edit moved — a line total, a status, a stock count — stayed stale until something
  refetched the table. The response is now folded into the row: `{ row: {…} }` (or a
  Laravel Resource's `{ data: {…} }`) is **merged** over it, `{ value, display? }`
  updates the one cell, and anything else leaves the optimistic write standing. The
  "did anything change?" test now compares against what the editor opened with, so
  clicking a formatted number cell and clicking away no longer POSTs a phantom edit.

- **A dynamic page could render a DIFFERENT page's descriptor.** `DynamicPageRoute` built
  its `useAsyncData` key once, from the first path the component instance ever saw — but
  Vue Router REUSES that instance across dynamic pages, so every later page was cached
  under the first one's key. Navigate `/x` → `/x/create` and the create descriptor is
  stored as `dui-page:/x`; arrive at `/x` again on a fresh instance and that cached
  payload is what renders. The key is now reactive per path, which Nuxt also watches —
  covering what `watch: [path]` used to.

### Added

- **Image cells (`display_type: "image"`), editable in the table.** A column renders as a
  thumbnail; click it to open the full-screen viewer a show page already uses, or mark it
  `editable` and clicking picks a file and uploads it in place.
  - Dispatched on `display_type`, **not** `type` — the same split `toggle` and `rating`
    use — so the column keeps a `string` type and therefore its ordinary filter control,
    and a backend opts in by changing one field on a column it already has.
  - The src comes from `image_key` when the column declares one, else its `display_key`,
    and is **validated** through `iconImageSrc()` before it reaches `<img>` — the same
    single rule an `icon` goes through, `//evil.host` case included. The pre-existing
    `image_key` avatar beside a text cell now goes through it too, where it used to be
    interpolated raw.
  - The upload is `multipart/form-data` to the SAME `editableUrl` with the SAME three
    fields (`id`, `column`, `value`) — a JSON body silently drops a `File`. The picked
    file previews locally while it is in flight; the response's `row`/`url`/`value` then
    replaces it, so the cell ends on the stored path rather than a base64 blob.
  - An editable column with **no image yet** shows a placeholder that is itself the
    upload button, so a row can gain its first image from the table.

- **A tree node can carry an "add child" button.** `tree_data.createUrl` written as an
  `:id` template (`/categories/create?parent=:id`) now renders one per node, hover-revealed
  beside the node's name, with tokens substituted from that row by the same helper a
  `linkAddress` cell uses. Written as a plain URL it stays the page header's create button
  instead — one key, two non-overlapping behaviours, so a plain URL doesn't give every
  node a duplicate of the page's own Create. `createButtonTitle` labels the header button.

### Documentation

House conventions that were being re-derived per project, now written down:

- **Table row actions are `hasAction` + `linkAction`, never a URL on the column**
  (§3.3, README §5). `has_action` is the one cell shape the frontend renders as
  *controls* — icon, label, per-mode colour, and the `emitName` hook delete
  confirmation rides on — and a row routinely needs four destinations, not one. The
  section spells out that `linkAddress` is a different feature (a cell's own text
  linking to a related entity, and the `toggle` cell's POST target), not the way to
  give a row its buttons.
- **The sidebar ships on the session request** — the profile / `check-login-status`
  call, alongside the user — not a separate `/sidebar` fetch (new §9.6, and §9.1
  corrected to match). The nav *is* the permission set, decided by the same check that
  decided the user is logged in: splitting them means two requests that can disagree,
  two waterfalls before the shell can paint, and a stale nav that outlives the session.
- **`NUXT_INTEGRATION.md` is byte-identical to the backend's copy again.** The two had
  quietly diverged — this copy had the Tailwind *safelist* warning, the backend's had
  the "`darkTailwindClasses` is **derived**, not required" paragraph, and neither had
  both. Two copies of a document titled "the one JSON contract" is the failure mode the
  sync rule exists to prevent, so they are now reconciled and the same file ships in
  both repos.
- **Every Nuxt host uses the package's `<AppSplash>` and `<DuiSidebar>`** (new §9.7,
  README §2.6) — `AppSplash` was exported but documented nowhere. Both carry behaviour
  that is invisible until it's missing: the splash honours `forceAriyaLogo` (what keeps
  a staging deploy visibly distinct from production) and paints from the `--dui-*`
  hooks; the sidebar persists collapse state per portal, sums group badges from their
  children, and consumes `nav` in exactly the shape the backend already sends.

### Notes

- The `NUXT_INTEGRATION.md` §3 subsections were renumbered and reordered: the header
  buttons moved to sit under §3.3 where they belong, `Cards` keeps §3.4, inline editing
  takes §3.5 (the number the code had always referenced at a section that did not exist),
  image cells §3.6, and the TypeScript types move to §3.7 — where they are now level with
  the schema, having missed `enableCards`, `createUrl`, `editable`/`editableUrl`,
  `card_slot` and `max`.

## [1.7.0] — 2026-09-15

**Stable.** Pairs with `ariya-tech/dynamic-ui` **v1.7.0** — dynamic pages are a
shared payload shape (`NUXT_INTEGRATION.md` §10), so both halves must move together.

This is the beta line promoted unchanged. What it contains, in one place:

- **Dynamic pages** (beta.1) — one catch-all route that renders every page type the
  server can answer with, `useDynamicPage()`, `sanitizeHtml()`, `extractRows()`,
  `dynamicPageRoute()`, server-driven layout, and the `?domain=` a multi-domain host
  needs.
- **Rows pages render** (beta.2) — `<DynamicPageComponent>` rendered `<BaseTable>`
  before its schema resolved, which threw during SSR (`tableData.totalItems` on
  undefined) and left a permanently empty table on the client. Both renderers are now
  gated on the resolved schema.
- **A top-level sidebar link keeps its icon** (beta.3) — the plain-link branch passed
  the icon NAME straight to `<component :is>` where the group and child branches
  resolved it, so the icon vanished and the count badge floated in the empty column.
- **Per-mode action colours** (beta.4) — `darkTailwindClasses` on an action, applied
  under `.dark`, with a pattern-based safelist so any colour the backend's enum grows
  actually generates CSS.

## [1.7.0-beta.4] — 2026-09-15

**Beta.** Adds one optional key to the action payload (`NUXT_INTEGRATION.md` §3.3,
§6). Additive: an action that doesn't send it behaves exactly as before, so the
backend can adopt it per action, at its own pace. The matching `ariya-tech/dynamic-ui`
change is a second `TailwindClasses` parameter on `ColumnAction` and `ShowAction`.

### Added

- **`darkTailwindClasses` on an action** — a second colour, for dark mode. An action
  colour has always been a single class picked for a LIGHT panel, and several values
  of the enum are unusable on a dark one: `text-gray-900` is near-black on near-black
  and the deep `primary` steps barely separate from the surface, so a row's Edit
  button simply vanished when the panel was dark.
  - The class is sent **unprefixed** — the same enum as the light field — and
    `actionClasses()` adds the `dark:` variant. A value that already carries the
    prefix passes through untouched, so either spelling works.
  - Applied everywhere an action is drawn: a table's action cell and its icon, a
    show page's action buttons, and the actions inside a show page's nested table.
  - Omitted ⇒ the light colour applies in both modes, which is the old behaviour.

### Changed

- **The action-colour safelist is now pattern-based.** These classes exist only
  inside an API response, where Tailwind's scanner cannot see them, so they have to
  be safelisted — and the previous fixed list meant a colour added to the PHP enum
  generated no CSS and silently did nothing. The patterns cover `text-*`/`fill-*`
  across the standard palettes and `primary`, each with its `dark:` twin.

## [1.7.0-beta.3] — 2026-09-15

**Beta.** No payload shape changed. One fix, in `<DuiSidebar>`.

### Fixed

- **A top-level nav link rendered no icon, and its badge floated alone in the icon
  column.** The plain-link branch passed `l.icon` straight to `<component :is>`,
  while the group and child branches beside it both went through `resolveIcon()`. A
  server-driven sidebar sends `icon` as a Lucide **name** (§9.3), and a bare string
  there resolves to an unknown element that renders nothing — so every top-level
  entry lost its icon, and the count badge, which is absolutely positioned against
  that icon's span, was left hanging in the empty column next to the label. Groups
  looked fine, which is what made it read as a badge-alignment problem rather than a
  missing icon.

## [1.7.0-beta.2] — 2026-09-15

**Beta.** Still pairs with `ariya-tech/dynamic-ui` **v1.7.0-beta.1** — no payload
shape changed. One fix: a resolved **rows page never rendered its table**, in any
host, on either side of hydration.

### Fixed

- **A `table` / `cards` dynamic page crashed SSR and rendered an inert table on the
  client.** `<DynamicPageComponent>` resolves a rows schema in an async watcher —
  for a `schemaUrl` page that is a whole fetch away — but rendered `<BaseTable>`
  immediately regardless. Two things followed from that, and both are now closed:
  - On the server the table was handed an **undefined `tableData`** and read
    `tableData.totalItems` straight off it. Vue does not await a watcher during SSR,
    so every index page 500'd with `Cannot read properties of undefined (reading
    'totalItems')`. Hosts were working around it by wrapping the whole page in
    `<ClientOnly>`; that workaround can go.
  - On the client the same early mount was the moment `BaseTable` captured its local
    copy of the state. The copy was taken **once, with no watcher**, so the object
    the page seeded a tick later never reached it: no rows, dead paging, and sort
    clicks writing into an object nobody read.

  Both renderers are now gated on `rowSchema`, exactly as the tree branch beside them
  always was — they mount with their state, not before it. `BaseTable` is also
  defensive on its own account, since its `tableData` prop is declared nullable:
  it falls back to an empty `useTableData()` rather than throwing, tracks a prop that
  arrives later, and guards the `totalItems` read the way `DynamicCardGrid` already
  did.

## [1.7.0-beta.1] — 2026-09-13

**Beta.** Pairs with `ariya-tech/dynamic-ui` **v1.7.0-beta.1** — dynamic pages are a
new shared payload shape (`NUXT_INTEGRATION.md` §10), so both halves must move
together. Additive only: nothing here changes an existing host's behaviour, and the
catch-all route stays off until a host opts in.

### Added

- **Dynamic pages — one route that renders every page type the server can answer
  with.** A catch-all route sends any unmatched URL to the backend and renders
  whatever comes back: a table, cards, a form, a tabbed form, a show page, a tree or
  server-authored HTML. The host stops owning a page file per resource; adding a
  screen becomes a backend-only change.
  - `<DynamicPageComponent>` dispatches on the descriptor's `type` and hands its
    `schema` to the renderer that type already has — there is no second rendering
    path, so a resolved route behaves exactly like a hand-routed one. It also owns
    the wiring a host page used to write by hand: seeding a form from an in-hand
    schema, fetching a table's rows and re-fetching on sort/filter/page, and
    publishing `SHOW_REFRESH` so a show page's own actions refresh the descriptor.
  - `useDynamicPage()` resolves a path and keeps `notFound` separate from `error` —
    a backend outage must not look like every URL in the app having been deleted.
  - `sanitizeHtml()` — allowlist sanitizer for an `html` page's markup, applied
    before it reaches `v-html`. String-based and DOM-free so it runs under SSR.
    Drops scripts (with their contents), every `on*` handler, `style` and `id`
    attributes, and non-`http(s)`/`mailto:`/`tel:` URLs — including the
    entity-encoded and whitespace-split spellings of `javascript:`. `src` reuses
    `iconImageSrc()`, so the `//evil.host` rule stays in one place.
  - `extractRows()` — rows + paging meta out of an `index` response, handling all
    three documented shapes (keyed paginated collection, bare `{data}`, plain array).
- **`dynamicPageRoute()`** (`#dynamic-ui-app/dynamic-page/route`) for apps that build
  their own route table in `router.options.ts` — a host that ignores the scanned
  routes never sees the module's registration, so it appends this instead.
- **`runtimeConfig.public.dynamicUi.pageResolveUrl`**
  (`NUXT_PUBLIC_DYNAMIC_UI_PAGE_RESOLVE_URL`, default `/api/dynamic-page`).
- **Server-driven layout.** The descriptor's `layout` is applied with
  `setPageLayout()` on every resolve, navigations included. One route renders every
  dynamic page, so a layout fixed at registration would wrap an admin table and a
  customer detail page in the same shell — the route's `layout` option is now only
  the fallback for payloads that don't name one.
- **The user's domain is sent with every resolve** (`?domain=`). The backend can't
  infer it: the `Host` header it sees is the API's own, and under SSR the caller is
  the Nuxt server, not the browser — so a multi-domain app had no way to tell
  `admin.acme.com` from `shop.acme.com`. Read from `useRequestURL()`, which resolves
  on both sides.
- **`schemaUrl` on a rows page.** A table/cards/tree descriptor may point at the
  resource's `index-data` endpoint instead of inlining the schema, so a resolver can
  hand over the two URLs it already has rather than building a table it may not need.
  Inline `schema` still wins where the schema depends on the request.
- **`.dui-html` typography** in `assets/css/main.css` — restores document styling for
  server-authored markup, which Tailwind's preflight would otherwise flatten.

### Notes

- **Opt-in.** The route is registered only when `dynamicUi.dynamicPage.enabled` is
  set, because turning it on changes what the app does with every 404. It is pushed
  **last**, so every real page outranks it.
- The catch-all route component takes no slots and emits nothing — a component
  rendered by `<RouterView>` has no parent for either. A host that needs a `#custom`
  section or its own `emitName` handling writes a thin page around
  `<DynamicPageComponent>`; see README § Dynamic pages.
- The path sent to the backend is built from `pathMatch`, not `route.path`, so
  `@nuxtjs/i18n`'s locale prefix is already stripped — `/ar/products` and
  `/products` both resolve as `/products`. The active locale travels as a query param.

---

## [1.6.0] — 2026-09-03

Pairs with `ariya-tech/dynamic-ui` **v1.6.0** — a `color` field's `allowClear` key is
a shared payload addition (`NUXT_INTEGRATION.md` §2.17).

### Added

- **`BaseColorSelector` can be cleared.** `modelValue` now accepts `null`, and a new
  `allowClear` prop (default **on**) shows an inline "×" button on the control plus a
  "Clear" button in the popover — both emit `update:modelValue`/`input` as `null`
  instead of forcing a hex fallback. Without a color the swatch preview shows a
  checkerboard "no color" pattern rather than black. Pass `:allow-clear="false"` to
  opt a usage back out. `DynamicFormInput` now reads a schema-driven `color` field's
  `allowClear` (`ColorInput::allowClear()` on the backend) and threads it through,
  defaulting to `true` when the backend omits it.

### Fixed

- **Active-filter chips on a select column showed the id, not its label.** A filter
  picked from a static or table-backed `BaseSelect` (e.g. `patient_id: 1`) rendered
  the chip as `1` instead of `Ahmed` — `PageTitle` only had the raw `ColumnFilter.value`
  to show. `BaseSelect` now also emits `optionChange` with the matched option(s), which
  `TableFilterModal` captures into a new `ColumnFilter.valueLabel`; the chip prefers that
  label and falls back to the raw value for plain text/number filters.
- **`BaseColorSelector`'s Done/Clear buttons and aria-labels weren't translatable.** They
  were hardcoded English strings; the component now pulls them through `useDynamicUi().tr()`
  under the `color_picker.*` keys (`done`, `clear`, `no_color`, `dialog`, `select_color`,
  `hex_label`, `swatch_input`), matching every other form component's i18n pattern.

## [1.5.0] — 2026-09-01

Pairs with `ariya-tech/dynamic-ui` **v1.5.0** — `sortableColumns`/`sort_url` are
shared payload keys (`NUXT_INTEGRATION.md` §6.2).

### Added

- **A show page's `table` section can be sorted.** Each column header gets a
  sort control when its key is listed in the section's `sortableColumns` (omit
  the list entirely to make every column sortable — the default — or send `[]`
  to turn sorting off). A click sorts the embedded `rows` client-side by
  default; when the section sets a `sort_url`, the click instead GETs that URL
  with `sort_column`/`sort_direction` query params and swaps in the response's
  `rows` (and `columns`, if the response includes them) — the show-table
  equivalent of a `DynamicTable`'s server-driven sort, scoped to one section
  instead of a whole paged fetch.

## [1.4.0] — 2026-08-30

### Added

- **`AppSplash` is now exported** from the package root — it existed in `core/` and
  shipped in 1.3.0's changelog, but was never added to `core/index.ts`, so no host
  could actually import it.
- **`AppSplash` can be forced to the ariya-tech logo.** A new `dynamicUi.forceAriyaLogo`
  config field — set from the `NUXT_IS_PREVIEW_MODE` env var — overrides whatever
  `logo` prop the host passes, so a preview/staging deploy stays visibly
  distinguishable from a rebranded production build. Read through the same injected
  `config` service every other core component already uses (via `inject`, not
  `useDynamicUi()`, so `AppSplash` still works with no `createDynamicUI()` plugin
  installed) — `core/` still imports nothing Nuxt-specific.
- **`BaseFileInput` shows a real thumbnail for image/video files** instead of the
  generic extension glyph — a stored file uses its URL directly, a freshly picked one
  gets a local `URL.createObjectURL()` preview (revoked on replace/clear/unmount).

### Fixed

- **Long file names could push the page past the viewport width on narrow screens.**
  `BaseFileInput`/`BaseImageInput` already truncated the name with CSS, but the grid
  item wrapping each form field had no `min-width: 0` — a grid item's default
  `min-width: auto` is content-based, so one long unbroken filename forced the grid
  track (and the whole layout) to overflow instead of letting `truncate` clip it.
  Added `min-w-0` to the field wrapper in `DynamicFormInput` and to the top-level
  form grid item in `DynamicFormComponent`.

## [1.3.0] — 2026-08-27

### Added

- **Real upload progress on a form's submit button.** `useDynamicForm.submitForm()`
  now passes an `onUploadProgress(percent)` callback to `http()` whenever the submit
  carries a File/Blob, and `formState.uploadProgress` (`0-100`, else `null`) drives a
  live fill + "N%" on `BaseButton` (new `progress` prop), wired automatically by
  `DynamicFormComponent`. `fetch`/`ofetch` have no upload-progress hook — only
  `XMLHttpRequest` does — so this ships a small wrapper, `xhrUpload`
  (`@ariyatech/dynamic-ui/utils/xhrUpload`), used by the package's own `$fetch`
  fallback for exactly this one call path. **A host adapter (`$dynamicUiHttp`) must
  opt in itself** — reuse `xhrUpload` for a multipart request that carries
  `onUploadProgress`, keep everything else on the usual client — see README §2.3
  ("Real upload progress") for the adapter snippet. Omitted/ignored by a host, the
  button just keeps its previous plain spinner — nothing else changes, and
  `extractLaravelErrors()` keeps working unchanged since `xhrUpload` rejects with the
  same `{ response: { status, _data, data } }` shape `ofetch` does.
- **Repeatable containers: a second "add" button below the last row, and a
  smooth-scroll to whatever row `addGroup()` just added.** Previously the only "add"
  button lived in the container header, so adding to a long list dropped a new row
  far below the fold with no visible feedback. Both buttons call the same
  `addGroup()`; the bracket-indexed payload (`values[0][…]`, `values[1][…]`, …) and
  `createNewItemContainer`'s index-rewrite are untouched — purely additive UI in
  `DynamicFormContainer`.

## [1.2.2] — 2026-08-24

### Added

- **`watchTableFilters(getFilters, fetch)`** (exported from the package root and
  `composables/useTableData`). Every resource store ends `init()` with the same
  deep watcher, and every one of them has to remember to watch `filters` rather
  than the whole `tableData` — a fetch writes `totalPages`/`totalItems` back onto
  that object, so a deep watch on the parent retriggers itself into a loop. One
  line now covers it:

  ```ts
  watchTableFilters(() => this.tableData!.filters, () => this.fetchDoctors())
  ```

### Fixed

- **`TableFilterModal`: applying with an unfilled row sent it as a real filter.**
  The modal seeds a blank starter row when it opens with nothing set, and
  `applyFilters` emitted every row it held — so pressing Apply without touching
  that row emitted `{column: '', method: null, value: ''}`. The host passed it
  straight into its query, and `PageTitle` rendered a chip for it reading
  **`filters.methods.null`** (the key `filters.methods.${method}` with `method`
  null, whose fallback is also null, so `tr` returns the key verbatim). Only rows
  with both a column and a method are emitted now. `value` is deliberately not
  required — a method like "is empty" is a complete filter with an empty value
  box.
- **`PageTitle`: filter chips ran their words together** — a chip read
  `الرمزيساويش` instead of `الرمز يساوي ش`. Column, method and value are three
  sibling `<span>`s on separate template lines, and Vue's default
  `whitespace: "condense"` deletes a whitespace-only text node containing a
  newline, so nothing separated them at runtime; only the first carried a margin.
  The wrapper is now `inline-flex items-center gap-1`, which doesn't depend on
  source formatting surviving compilation.
- **`PageTitle`: `methodLabel` no longer renders a raw i18n key** when a filter
  row has no method — belt-and-braces alongside the modal fix above.

## [1.2.1] — 2026-08-24

### Added

- **`TableFilterModal`: "Clear filters" button.** Empties every filter row and
  applies immediately (closing the modal with no active filters), rather than
  requiring rows to be removed one at a time then applied. Only shown when
  there's at least one row. New locale key: `filters.clear`.

### Fixed

- **`TableFilterModal`: reopening the filter modal stacked a duplicate blank row.**
  `onMounted` unconditionally pushed a blank filter row, even when `currentFilters`
  already had entries — every reopen of the modal added one more blank row on top
  of the existing filters. Now the blank starter row is only added when there are
  no filters yet.
- **`TableFilterModal`: switching a filter's column kept the previous column's
  method/value.** A row's `method` and `value` belong to whichever column was
  selected when they were set — `allowedSearchMethods` and `allowed_values`
  usually differ per column. Changing the column now resets `method`/`value` on
  that row, instead of silently sending a method/value combination that's invalid
  for the newly selected column.
- **`TableFilterModal`: `getMethodOptions` could throw** for a searchable column
  whose schema omits `allowedSearchMethods` (`Cannot read properties of undefined
  (reading 'map')`). Now falls back to no method options instead of crashing.
- **`DynamicTreeComponent`: header and cell columns drifted out of alignment.**
  The header row and every node row are independent `display: grid` elements —
  applying the same `grid-template-columns` STRING to each doesn't make them one
  grid. A range track (`minmax(4rem, 10rem)`, `minmax(0, auto)`) resolves its width
  from the max-content size of whatever's in that column in that particular grid
  instance, so the header (its own short label) and each row (its own value's
  length) landed on different widths for "the same" column whenever content length
  varied — the header visibly sat off from the body. Non-first columns are now
  fixed lengths (`8rem` data, `6rem` actions), which can't vary by content and so
  resolve identically everywhere; header labels also truncate instead of wrapping
  now that their track no longer grows to fit them.

## [1.2.0] — 2026-08-21

Pairs with `ariya-tech/dynamic-ui` **v1.2.0** — `background` is a shared payload key
(`NUXT_INTEGRATION.md` §2.16, §6.7).

### Added

- **Page backdrops: `background` on a form, a tabbed form and a show page.** One
  optional key paints the surface behind the content — a tenant's brand colour, a
  watermark behind a certificate form. It takes a hex colour (`#0f172a`, `#fff`) or an
  image URL under the same sources §6.0 allows for an `icon` (absolute `http(s)`, a
  base64 `data:image/…`, or a root-relative path); an image is cover-fitted and centred.
  A show page or tabbed form with a backdrop renders as a padded, rounded panel rather
  than a tint bleeding to the viewport edge. Omitted from the payload when unset, so
  nothing changes for a page that doesn't ask for one.

  The value is **validated, never interpolated** — the same rule the `_row_color` row
  tint follows, and for the same reason: it lands in a `style` attribute, where a raw
  `"` or `)` would close the `url()` and let the rest of the string be parsed as further
  CSS declarations. `backgroundStyle()` accepts a hex colour or an allowed image source
  and refuses any candidate still carrying a quote, paren, backslash or whitespace;
  anything unrecognised yields no style at all and the default surface is kept. A `;` is
  deliberately still allowed — it can't terminate anything from inside the quoted
  `url("…")` once those are gone, and every base64 data URL contains one.

### Fixed

- **A show header's image floated in the avatar slot instead of filling it.** The
  `icon`-or-image dispatch shipped in 1.1.5 made a logo *render*, but at glyph size — a
  28px image centred on a 56px primary-tinted square, which read as a mis-sized icon
  rather than an avatar. An image now bleeds to the full 14×14 slot with `object-cover`
  on a neutral backdrop, while a Lucide glyph keeps the tinted box it was designed for,
  so the two line up at the same size.

- **`DynamicShow`, `IDynamicFormData` and `ITabbedForm` accept extra server keys.**
  These payloads are whatever the backend sends, and portals routinely attach
  domain-specific keys the library knows nothing about (`infectious_warning`,
  `credit_status`, …) for the *host* to render beside the standard chrome. Reading one
  was a type error, so hosts were casting at every hop. Each root now carries an index
  signature (plus a conventional `meta?: Record<string, any>` for keeping extras
  grouped); the declared fields keep their real types.

- **The destination prompt's options are full width.** They were a two-up grid, but the
  labels are server-supplied and of unpredictable length, so a short option sat stranded
  beside a wrapped one. One per row also reads as the ordered list of choices it is.

- **`DynamicFormComponent` imported `computed`.** It had been relying on Nuxt's
  auto-import, which breaks the `core/` rule that nothing here may assume a framework is
  present — the file would not have compiled in the plain-Vite consumption path.

### Changed

- **The batch-save and destination-prompt strings are declared translation keys.** They
  always went through the host's `t()`, but nothing listed them, so a host had no way to
  know what to translate. `ui.save_all`, `ui.saved`, `ui.save_failed`, `ui.where_to_next`
  and `ui.stay_here` now sit in the built-in dictionary alongside `ui.save`/`ui.back`,
  and both components call them bare (`t('ui.save_all')`) exactly like every other
  button. Define the same keys in your locale files to override them.

  While aliasing `tr` to `t` in the tabbed form, four `(t) => t.key` callbacks turned out
  to shadow the translate function. Nothing broke, but a future `t('…')` added inside one
  would have silently resolved to the tab object; the parameters are now named `tab`.

---

## [1.1.5] — 2026-08-19

Pairs with `ariya-tech/dynamic-ui` **v1.1.5** — `redirectTo` as a list, `redirect_to`
in a submit response, `TabbedForm::saveAll()` and icon-as-URL are all shared payload
changes (`NUXT_INTEGRATION.md` §2.15, §6.0, §7).

### Fixed

- **"Edit" from a show tab dropped you on tab #1.** Reading a customer's *Orders* tab
  and hitting **Edit** opened the edit form on *Details*, so the first thing the user
  did was hunt for the tab they were already on. The open tab already lived in the show
  page's URL hash (`…/show#orders`) but stopped there: the edit link was navigated to
  bare, and `DynamicTabbedFormComponent` unconditionally selected `tabs[0]`. Now a show
  action that navigates internally **forwards the hash** and the tabbed form **reads
  it** — `…/show#orders` → `…/edit#orders` — and the tabbed form keeps the hash in step
  as the user switches tabs, so a reload comes back to the same place. A key the
  destination doesn't have falls back to its first tab, so forwarding is always safe. A
  link that carries its own hash keeps it. The helpers are shared and exported:
  `readTabHash`, `writeTabHash`, `initialTabKey`, `withTabHash`.

- **Switching the language left every server-rendered string stale.** `DuiLangDropdown`
  swapped the vue-i18n locale in place, which only retranslates strings the *frontend*
  owns — form labels, table headers and show fields had been translated by the API for
  the *previous* locale and stayed that way until each one happened to re-fetch. It now
  persists the `i18n_locale` cookie and hard-reloads: the layer's `i18n-init` plugin
  restores the new locale before hydration, so the whole page comes back translated in
  one go. (The cookie write is flushed with `nextTick()` first — otherwise the reload
  can race the watcher and return in the old language.)

- **A `file` field rendered as an image picker — and silently ate non-images.**
  `DynamicFormInput` routed `type: "file"` and `type: "image"` to the same
  `BaseImageInput`, so a "Contract (PDF)" field showed a drag-an-image dropzone
  and, worse, `handleFile()`'s `file.type.startsWith('image/')` guard **returned
  early without a word** for the PDF the user picked: no error, no filename, an
  empty field, and a form that submitted without the attachment. `file` now gets
  its own **`BaseFileInput`** — any type accepted, an extension-appropriate icon,
  the name and size, a download link for the already-stored file, and the same
  drag-and-drop, replace, remove and `file-selected` contract as the image picker,
  so nothing else in the form path changes. `image` keeps the thumbnail picker and
  its image-only filter, which is correct *there*.

- **A show page kept rendering pre-action state.** After an action the component
  performed itself — a `method` link, or an action form that submitted — the page only
  refreshed if the host happened to wire `@refresh`, so a status badge or a `count`
  could sit there lying. `useDynamicShow()` now publishes its own `refresh()` through
  the new `SHOW_REFRESH` injection key and the component calls it directly; the
  `@refresh` emit still fires for hosts that load the schema another way. `emitName`
  actions remain the host's to refresh, since the host owns that call.

### Added

- **`redirectTo` can be a LIST of destinations, not just a URL** (§2.15). Send
  `[{ name, url, icon? }, …]` and the form stops deciding for the user: once the server
  confirms the save it opens a prompt of those destinations plus **"Stay on this
  page"**. The record is already stored by then, so every way out — a choice, ✕,
  backdrop, Esc — is safe. Entries are filtered rather than trusted: anything without a
  usable string `name`/`url` is dropped, and a list with nothing left simply means "no
  redirect". A form in a modal (`redirect-on-success="false"`) never prompts.
  `useDynamicForm` gained `redirectChoices`, `resolveRedirect()` and
  `chooseRedirect(url | null)`; the prompt itself is the exported
  `RedirectChoiceModal`.

- **A `redirect_to` in the submit response overrides the schema's `redirectTo`.** The
  schema is built *before* the save, so it can't name a route that depends on the
  result — the new record's id, or which branch the save took. `{"id": 91,
  "redirect_to": "/invoices/91"}` now wins, and takes the same two shapes, so the
  backend can answer with a choice too.

- **"Save all" on a tabbed form.** One button above the tabs submits every tab **in
  order** (serial, not parallel: tabs of a page often depend on each other, and it
  makes progress readable), marks each tab header **✓** stored / **✗** failed as it
  resolves, doesn't stop at a failure, and opens the first failing tab so its inline
  errors are on screen. **A second click re-sends only what's still missing** — a tab
  already ✓ is skipped rather than POSTed twice — and a tab saved through its own
  submit button counts as ✓. The redirect fires only once every tab is in, honouring
  that tab's `redirect_to`/`redirectTo` (prompting when it's a list). Server-controlled
  via `saveAll` on the `TabbedForm`: **default true**, only an explicit `false` hides
  it, so a backend that predates the flag still gets the button.

- **A show-page `icon` may be an image URL instead of a Lucide name** (§6.0) — an
  uploaded category icon, a tenant logo. `LucideIcon` now renders an `<img>` for an
  absolute `http(s)` URL, an inline `data:image/…`, or a same-origin `/path`, and falls
  back to the name lookup otherwise. Because every icon slot on the page already went
  through that one component, the header, tabs, actions, sections, list items and
  fields all gained it at once.

### Security

- **`LucideIcon` no longer resolves inherited members.** `icons[name]` was a bare
  property read on the imported module, and icon names come from the server — so
  `"constructor"` returned a function that `<component :is>` would try to render. The
  lookup now requires a **PascalCase own property**, and the image branch accepts only
  `http(s)`, `data:image/…`, or a leading `/`: a `javascript:` string, or a
  protocol-relative `//host/x.png` that quietly leaves the origin, renders nothing
  rather than reaching an `src`.

---

## [1.1.4] — 2026-07-30

### Fixed

- **Show-page table cells lost their text — only booleans and links survived.** A text
  cell rendered blank while the same row's boolean and action columns showed fine. The
  cause was `String.prototype.link`: a legacy built-in that exists on *every* string, so
  the actions-detection check (`a.link != null`) was true for any non-empty text, and
  `looksLikeActions` misclassified an ordinary text cell as an empty actions cell and
  rendered nothing. `getActions` now returns `[]` for any scalar *before* the
  `Object.values()` fallback (so `"Homs"` no longer becomes `['H','o','m','s']`), and
  `looksLikeActions` additionally requires each element to be an object — so a plain
  string can never again be read as action-shaped.

- **Tree: a column with `has_action` broke the whole row and shoved the action to the
  end.** The tree pulled the `has_action` column out of the column list and always
  appended it as the last grid track and the last header — so an action declared first or
  second jumped to the row's end and every column after it slid under the wrong header.
  The action column is no longer split out: it stays in its **declared position**, and its
  cell renders the buttons through `DynamicCell`'s own `has_action` branch, exactly as a
  real table row does. The grid sizes an action track to its content (`minmax(0, auto)`)
  wherever it sits.

### Added

- **Click an `image` show field to open it full-screen.** The `image` field was a static
  thumbnail; it is now a button that opens the same zoom / rotate / pan / download
  lightbox the edit form's image input uses. Extracted that viewer into a shared
  `ImageLightbox` component (exported from the package) so "click to view" behaves
  identically in the form and the show page.

- **Per-row background colour from the server.** A row may carry a reserved `_row_color`
  hex string (`#rgb` / `#rrggbb`); the table row (`DynamicTableRow`) and the show-page
  `TableSection` tint that row's background with it, and fall back to the default surface
  when the key is absent or not a valid hex. The value is **validated, never interpolated
  raw**, so a stray server value can't inject CSS. Emitted by the backend's
  `TableSection::row($row, $color)` (see `ariya-tech/dynamic-ui` v1.1.4).

- **Custom show-page sections (`type: "custom"`, §6.2).** The show-page counterpart of
  the form's custom component field (§2.13). A section the **server declares** but the
  **host renders** — the escape hatch for domain-specific visualisations (charts, maps,
  timelines, …) the library has no built-in for. `DynamicShowComponent` exposes a scoped
  `#custom-section` slot carrying the section object (`component` tag name and any
  `componentProps`); the host drops in whatever component it likes and switches on
  `section.component`. It keeps its **position** in the tab's section list — between two
  built-in sections if that is where the server placed it — and works across tabs. The
  `#custom` slot (for action-form fields) is unchanged. Backend counterpart:
  `CustomSection::make('my-widget')` (see `ariya-tech/dynamic-ui` v1.1.4).

- **Schema-driven sidebar (`DynamicSidebar`, §9).** The backend can now define the app
  shell's navigation — brand, logo, variant, and the full nav tree — and return it as
  JSON. The frontend's `<DuiSidebar>` resolves Lucide icon name strings from the payload
  automatically (alongside direct component references for host-built nav arrays). New
  TypeScript types: `SidebarNavItem`, `DynamicSidebar`, `IDynamicSidebarResponse`.

## [1.1.3] — 2026-07-21

### Fixed

- **Mobile: the tree view no longer clips its columns out of reach.** The tree is a
  fixed-track grid inside an `overflow-hidden` shell, so on a narrow viewport the columns
  summed past the screen and the right-hand ones — including the **actions** column —
  were clipped away with no way to reach them. The grid now scrolls horizontally (the
  same treatment a real table already gets), and the first (name) column keeps a floor so
  it can't be crushed to nothing instead of scrolling. Header and rows share one grid
  template, so they scroll together and stay column-aligned.

- **Mobile: forms sat too far from the screen edge.** `.ui-form-shell` (`mx-5`) and the
  form body (`px-5`) stacked ~40px of horizontal spacing on each side. Both are now
  tighter below the `sm` breakpoint (`mx-2` / `px-3`) and unchanged from `sm` up, so the
  desktop layout is identical.

- **Mobile: show pages sat too far from the screen edge, too.** Section cards used a flat
  `p-5` (and the table section `px-5`); they now use `p-4` / `px-4` below `sm`, `p-5` /
  `px-5` from `sm` up.

- **Custom fields (`type: "custom"`) now render in tabbed forms and in a show page's action
  form.** The host's `#custom` slot was only forwarded on the plain single-form path, so a
  custom field rendered an empty `div` anywhere else. The slot was dropped at every hop of
  `DynamicFormComponent` → `DynamicTabbedFormComponent` → `DynamicFormTab` → the tab's own
  `DynamicFormComponent`, and `DynamicShowComponent` neither forwarded a slot to the modal
  form it renders nor exposed one to its host.

  **`DynamicShowComponent` gains a scoped `#custom` slot.** It owns the action-form modal
  (§6.4), so the host has no inner form to hand a slot to and must pass `#custom` to the
  show component itself. Tabbed forms need no host change — the slot still goes on
  `DynamicFormComponent`, exactly as before.

  Unchanged: top-level fields only (still not supported inside a repeatable container).
  See NUXT_INTEGRATION §2.13.

## [1.1.2] — 2026-07-14

### Added

- **List input** (`type: "list"`) — the classic `features[]` / `names[]` field: a column of
  input rows submitting a plain **array of scalars**. `itemType` picks the row control
  (`string` / `number` / `email` / `url` / `textAria`), with `minItems` / `maxItems` /
  `maxLength` and move up/down per row (order is data in a list).

  It is **not** `tags`, which it superficially resembles: tags are deduped chips for short
  keywords typed inline; a list is real input boxes, so each item can be a sentence, is
  editable in place, and duplicates are kept. Keywords ⇒ tags, content ⇒ list.

  Blank rows are never submitted — an empty row is the affordance for typing the next
  item, so sending it would put `""` in the column and let `required` pass on a list the
  user never filled in. See NUXT_INTEGRATION §2.14.

- **Custom component input** (`type: "custom"`). A field the **server declares** but the
  **host renders** — the escape hatch for anything the library has no built-in for.
  `DynamicFormComponent` exposes a scoped `#custom` slot carrying the input, its value and
  an `update` callback; the host drops in whatever component it likes and switches on
  `input.component`. It renders **inline at its server-declared position** (so it keeps its
  order in the form), and whatever the host reports through `update` **submits under the
  field's `name`**, like any input. Top-level fields only (not yet inside a repeatable
  container). See NUXT_INTEGRATION §2.13.
- **~500 emoji** in `BaseEmojiInput`, up from ~140 — nine groups now (Smileys, Gestures &
  People, Animals & Nature, Food & Drink, Activity & Travel, Shop & Money, Tech & Objects,
  Places & Buildings, Symbols), each keyword-searchable. Still inlined, no emoji package.

### Changed

- **`AppSplash` organised.** Its `<style>` block had `!important` overrides that fought the
  component's own `tone` prop — forcing a primary background and white text on *every* tone,
  so the `panel` tone rendered white text on white, and a hardcoded `::after` credit
  duplicated (and overrode) the `credit` prop. Colours are now driven entirely by the `tone`
  classes and props; the credit is a prop again (default empty); the style block is
  animations only.

## [1.1.1] — 2026-07-14

### Fixed

- **A show-page `TableSection` actions column rendered raw JSON**
  (`[ { "link": …, "emitName": "deleteButtonClicked" } ]`) instead of a delete button.
  `ShowColumn` had no notion of actions, so a `ColumnAction[]` cell fell through to the
  text renderer. An actions column now renders its `ColumnAction[]` as buttons and routes
  them through the page's existing `SHOW_ACTION` handler — so `deleteButtonClicked` gets
  the shared confirm-modal + refresh, exactly like a table delete. Declare it with
  `ShowColumn::actions('actions', …)`; a plain-text column holding an action-shaped array
  is also detected and rendered as buttons, so older payloads self-heal.
  `TableSection` rating cells also honour a `max` now (`ShowColumn::rating(...)`).
- **`nuxt build` failed with `Missing "./components/form/BaseInput.vue" specifier`.** The
  layer aliases `@ariyatech/dynamic-ui` → `<layer>/core`, so Nuxt's SSR-styles plugin
  resolves a styled component by the specifier `@ariyatech/dynamic-ui/components/form/…`
  (the `core/` segment stripped) — but the `exports` map only exposed `./core/*`, so
  Node's resolver couldn't find it. Dev never hit that path; the first production build
  did. Added a `"./*": "./core/*"` catch-all (existing `./assets/*`, `./nuxt`, `./core/*`
  still win by longest-prefix). Also stripped a UTF-8 BOM from `package.json`.
- **The phone country dropdown opened *behind* the next field**, so its options were
  unclickable. `backdrop-blur` on the tel wrapper was the cause: `backdrop-filter`
  **creates a stacking context**, which trapped the dropdown's `z-index` inside the
  control — the whole input then painted at its natural document order and the field
  below it covered the open list. The wrapper is now opaque (same look, no stacking
  context) and is raised on focus / while open, so the dropdown clears the fields after it.
- **`BaseButton`'s spinner had no gap from its label in Arabic.** `space-x-2` sets
  `margin-left` on the children — a *physical* direction, which does not flip under RTL.
  Replaced with `gap-2` (logical) here and in `DynamicFormComponent` / `FormPageTopButtons`,
  which had the same latent bug.

### Added

- **Emoji input** (`BaseEmojiInput`, form type `emoji`) — a searchable picker. It submits
  the **glyph itself** (`"🍎"`), not a shortcode (`:apple:`) or a codepoint, so the value
  renders anywhere a string renders — a table cell, a tree node, a show field — with no
  decoding step and no lookup table to keep in sync.
  The catalogue is inlined rather than pulled from an emoji package: the full sets are
  1–2 MB of JSON, and this field exists to pick a category icon, not to write prose.
  > Store it in a **utf8mb4** column. MySQL's "utf8" is three bytes per character and
  > cannot hold an emoji: the insert either throws or silently truncates the row at it.
- **`DuiSidebar` nav groups.** A `DuiSidebarNavItem` may now carry `children`, rendering
  as a collapsible group. The group **auto-opens when it owns the current route** — a deep
  link would otherwise land on a page whose nav entry is hidden inside a shut group, and
  the sidebar would look like nothing was selected. In the collapsed rail, clicking a group
  expands the rail rather than opening a flyout.
  A group with no `badge` of its own shows the **sum of its children's**, so a shut group
  cannot swallow the very count it exists to surface (e.g. `Orders (12)`).

---

## [1.1.0] — 2026-07-14

The stable release of everything in the `1.1.0-beta.*` line. No code changes since
`beta.3` other than the fixes below; the beta entries are kept for history.

### Headline

- **Cards view** (`DynamicCardGrid`) — the same `table_data`, re-slotted. Not a second
  schema or endpoint, so filters, sorting, pagination, export and row actions keep
  working and a page toggles table ⇄ cards by swapping the tag.
- **Tree view** (`DynamicTreeComponent`) — nests the flat rows the index endpoint already
  returns, with headers, search, drag re-order/re-parent, and depth shading.
- **New form inputs**: `orderable_list`, `rating`, `tags`, `range`, `signature`, `phone`.
- **New cell renderers**: `rating` and `toggle`, plus **inline cell editing**.
- **One cell renderer** (`DynamicCell`) shared by rows, cards and tree nodes, so a value
  looks the same everywhere and a new `display_type` is a one-file change.

### Fixed since beta.3

- **`BaseToggle`'s label was centred** (`text-center`, pre-existing) while every other
  input's label is start-aligned, so a toggle's caption never lined up with its column.
- **Tree in dark mode.** Tree rows never used `.table-cell`, so they inherited **no text
  colour** — dark text on a dark panel. They now carry the same colours and hover the
  table's rows do.
- **Tree depth tint killed the hover highlight.** It was an inline `background-color`,
  which beats the `hover:bg-*` class outright, so every tinted row (i.e. every child) lost
  its hover entirely. It is now a translucent `background-image`, which paints *above* the
  background colour — so the hover colour shows through beneath it and both survive.
- **Tree headers did not line up with their columns.** `.table-header` ships `px-6` while
  the row cells use `px-3`; a 24px vs 12px gutter is exactly why the headers sat off to one
  side. Both now use `px-3 text-start`.
- **Tree actions were hover-only** (`opacity-0 group-hover:opacity-100`), which made them
  undiscoverable — and unreachable entirely on touch, which has no hover. They are always
  visible.
- The tree header no longer paints its own background *under* `.table-header`'s gradient,
  which made it double-tinted and muddy in dark mode.

---

## [1.1.0-beta.3] — 2026-07-14

### Fixed

- **Peer dependencies — this is what broke `npm i` in host apps.** `firebase` was
  pinned to `^10.0.0 || ^11.0.0` while apps are on 12, producing an `ERESOLVE`
  conflict on install. Widened to include `^12.0.0`.
  `lucide-vue-next` had the same latent bug: `^0.400.0` on a **0.x** version pins the
  *minor*, so every lucide release after `0.400` would have thrown the identical error
  next. Relaxed to `>=0.400.0`. No `--legacy-peer-deps` needed any more.
- **vue-multiselect chips and the highlighted option stayed Vue-green.** The overrides
  were `.multiselect__tag` / `.multiselect__option--highlight` — the *same specificity*
  as the vendor rules, so they only won on source order. And source order was never
  ours to rely on: README §1 told hosts to import
  `vue-multiselect/dist/vue-multiselect.css` themselves, which lands **after** the
  layer's stylesheet and repaints everything green again. Overrides are now scoped
  under `.multiselect` (0,2,0), cover both `:after` and `::after`, and the bad README
  advice is gone.
- **The export button never appeared.** `PageTitle` renders it `v-if="exportUrl"`, but
  the URL now falls back to `table_data.exportUrl` (via `TableColumns`) instead of
  requiring every page to hand-wire `:export-url`.
- **Orderable list submitted nothing unless you dragged.** It now emits the full
  `[{id, index}, …]` on mount, so a user who accepts the order as-is and hits Save
  still sends it.
- Rating cells drop the redundant `3/5` label beside the stars.
- `BaseToggle` centres its switch in its grid cell (it drifted left in repeatable rows).

### Added

- **Toasts are themed** (`assets/css/_toast.css`) — brand accent bar, real dark mode.
  Scoped under `.Toastify` for the same reason as the select: `plugins/toastify.ts`
  imports the vendor CSS from JS, so it is injected last.
- **Inline cell editing.** `table_data.editableUrl` + a column's `editable` flag turn a
  cell into an editor on click; committing POSTs `{ id, column, value }`. The **editor
  is derived from the column's `type`** — the same field the filter modal already uses
  to choose its control — so a `select` edits through a dropdown of its own
  `allowed_values` and a `date` through a date picker, with no extra metadata.
  Optimistic, **reverted on failure**, and it surfaces the API's own message.
- **The create button is schema-driven**, like the export one: it renders from
  `table_data.createButtonTitle`. With `createUrl` it navigates; title-only just emits
  `addButtonClicked`, so modal-based creates keep working. New `#actions-end` slot for
  buttons after the built-ins.
- **`BasePhoneInput`** (form type `phone`, powered by `vue-tel-input`) — country picker,
  per-country formatting and validation. It submits **E.164** (`+963931234567`), not the
  typed string: what the user types is display-formatted and country-relative, so
  storing it means one phone number lands in the column in half a dozen shapes and can
  never be matched on login, deduped, or handed to an SMS gateway.
- **Tree: real column headers.** Headers and every node row share one
  `grid-template-columns` track list, so a value sits under its own header at any depth.
  Indentation is padding **inside the first cell** — a margin on the row would shear
  every other column out of alignment as the tree deepened. Rows are table-like
  (dividers, matching cell padding), and children are tinted by depth via a CSS variable
  so one rule works in both light and dark.
- **Phone country list is server-managed** — `onlyCountries` / `preferredCountries` /
  `ignoredCountries` on the `phone` field, typically driven from your own settings table.
- **`IL` is excluded from the phone country picker unconditionally, in both layers.**
  The backend strips it at serialisation (from `onlyCountries`, `preferredCountries`
  and even `defaultCountry`) and adds it to `ignoredCountries`; `BasePhoneInput`
  hard-codes the same list and re-filters whatever it receives. Two layers, because
  either alone is one forgotten line away from putting it back — and an allow-list built
  from a database table would reintroduce it the moment someone inserted a row. The
  component must filter `onlyCountries` too: vue-tel-input ignores `ignoredCountries`
  entirely when an allow-list is set.
- Proprietary `LICENSE`.

### Notes

- `1.1.0-beta.2` is **not** superseded in place — it was left pointing at its original
  commit rather than force-moved, so anything already installed from it keeps resolving
  to the code it was installed with.

---

## [1.1.0-beta.2] — 2026-07-13

### Added

- **`PageTitle` header buttons are now schema-driven.** Both render from `table_data`
  when no prop is passed:
  - **create** — shows whenever a title resolves (prop, else `createButtonTitle`). It
    **always** emits `addButtonClicked`, so a host opening a modal keeps working, and
    *additionally* navigates when the schema supplies a `createUrl`.
  - **export** — shows whenever a URL resolves (prop, else `exportUrl`).
- **`#actions-end` slot** on `PageTitle`, for buttons *after* the built-ins.
  `#actions` and the default slot still render before them.
- **Tree column headers.** The header row and every node row share one
  `grid-template-columns`, so a value stays under its header at any depth.
- **Tree depth shading** — rows tint progressively with depth via a `--dui-tree-tint`
  variable (dark ink on light panels, light ink on dark), so one rule covers both themes.
- **Themed toasts** (`assets/css/_toast.css`) — panel surfaces, real dark mode, brand
  progress bar, and a leading accent bar rather than a fully-tinted card.

### Fixed

- **vue-multiselect chips and the highlighted option stayed Vue-green.** The overrides
  tied with the vendor rules on specificity and so depended on source order — which the
  layer does not control, because the README was telling hosts to import
  `vue-multiselect.css` themselves (it lands *after* the layer's sheet and re-applies
  the green). Overrides are now scoped under `.multiselect`, cover both `:after` and
  `::after`, and the README advice is gone: **the layer already imports that CSS — do
  not import it again in your host.**
- **Toasts kept vue3-toastify's stock white card and green bars** — same root cause
  (`plugins/toastify.ts` imports its CSS from JS, so it lands last). Now themed under
  `.Toastify`.
- **Toggle cells** toast the API's own message on success, and on failure surface the
  API's reason (a 422 explaining *why* the toggle was refused) instead of a generic error.
- **Rating cells** no longer print `3/5` beside the stars — redundant, and it widened
  the column.
- **`BaseToggle`** centres its switch and label. It is a fixed-width control in a grid
  column sized by the text inputs beside it, so left-aligned it drifted away from its
  own label — visible in repeatable rows.
- **Paginator**: `me-3` on the rows-per-page control so it isn't flush against the pager
  buttons (a logical margin, so it flips correctly in RTL).

---

## [1.1.0-beta.1] — 2026-07-13

### Added

- **Cards view** — `DynamicCardGrid` + `DynamicCard`. **Not** a second schema and not a
  second endpoint: prop-for-prop identical to `BaseTable`, reading the same `table_data`
  and the same rows, so filtering, sorting, pagination, export and row actions keep
  working and a page switches views by swapping the tag. Columns declare a `card_slot`
  (`title` / `subtitle` / `image` / `badge` / `body` / `footer` / `hidden`); an
  un-slotted column still renders as a body field and the first is promoted to the
  title, so an **un-annotated table produces usable cards with no backend change**.
- **Tree view** — `DynamicTreeComponent` + `TreeNode`. Takes the **flat rows the index
  endpoint already returns** (each with a parent key) and nests them client-side, so
  there is no recursive Resource, no eager-load ladder and no CTE. Serve it
  **unpaginated**. Expand/collapse, search (a hit keeps its ancestor chain and
  auto-expands it), schema-driven node columns, node actions, and drag to re-order /
  re-parent. Orphans and cycles are promoted to roots rather than dropped, so bad data
  degrades instead of vanishing.
- **`DynamicCell`** — the `display_type` dispatch, extracted out of `DynamicTableRow`.
  Rows, cards and tree nodes now render the same component, so a badge/link/boolean
  looks identical in all three and a **new `display_type` is a one-file change**.
- **New form inputs**: `orderable_list` (drag-sortable; submits `[{id, index}]`),
  `rating`, `tags`, `range`, `signature`. Each is also exported standalone
  (`BaseOrderableList`, `BaseRating`, `BaseTagsInput`, `BaseRange`, `BaseSignaturePad`).
- **New cell renderers**: `rating` (3 of 5 → three gold stars, two gray) and `toggle`
  (a flippable switch that POSTs `{value}` to its link and **reverts on failure**).
  Neither touches `type`, so the columns keep their filters and sorting.
- `useDragOrder` composable, `buildTree` / `searchTree` utils, `StarRating`.

### Fixed

- **Rows-per-page never worked.** `BasePaginator` emitted `update:ItemsPerPage`, but
  `@update:items-per-page` compiles to the prop `onUpdate:itemsPerPage` — the capital
  `I` matched nothing, so the value was silently dropped. Renamed to
  `update:itemsPerPage`. **Breaking only if you listened to the old (broken) name.**
- **The export button could never appear.** `TableColumns` never copied `exportUrl` out
  of `table_data` (the TS type didn't even declare the key), so `PageTitle`'s
  `v-if="exportUrl"` was always false regardless of what the backend sent.
- `ShowField` booleans put label and value on one line instead of stacking.
- The native date/time picker glyph is a browser-painted dark icon that cannot be
  recoloured; it is inverted in dark mode, plus `color-scheme: dark` so the picker popup
  isn't a white panel.

### Notes

- Reordering is **never drag-only**. HTML5 drag-and-drop does not fire on touch, so the
  orderable list also carries move up/down buttons — usable on a phone and from a keyboard.
- Every bound is enforced **server-side as well as in the widget**; the widget only
  shapes what a user can *do*, while the request body is JSON a client can post anything
  into. See the backend changelog.

---

## [1.0.1] — 2026-07-13

### Fixed

- **`Symbol()` → `Symbol.for()` for the inject key.** A plain `Symbol`'s identity is
  per module-evaluation, and `core/context.ts` **is** evaluated twice in a stock Vite dev
  server: the bare `@ariyatech/dynamic-ui` specifier gets pre-bundled by the dep
  optimizer into a chunk carrying its own copy, while the package's own SFCs import
  `../../context` as source. The plugin provided under one symbol and `useDynamicUi()`
  injected the other, so **every** consumer threw `[dynamic-ui] services not provided` —
  in the browser only, since SSR loads the module once, which is why production builds
  looked clean. Consumers can now drop the
  `vite: { optimizeDeps: { exclude: ["@ariyatech/dynamic-ui"] } }` workaround.
- **`NotificationsBell` gained a `side` prop.** The panel only opened downward, so a bell
  in `DuiSidebar`'s `#footer-controls` — at the bottom of the column — opened past the
  bottom of the viewport. `side="top"` anchors it upward.
- **`DuiSidebar` `#footer-controls` no longer disappears when the rail collapses.** It
  was `v-if`'d out entirely, stranding whatever the host put there (usually the only
  notifications entry point). It now stays mounted and centred, and aligns to the profile
  trigger's avatar column when expanded.

### Added

- **`DuiSidebar` `#header-actions` slot**, rendered in *both* the mobile top bar and the
  desktop brand row, with a `{ context: "mobile" | "desktop" }` slot prop — so
  always-visible chrome (a shift toggle, a bell) no longer has to live behind the mobile
  drawer.

### Changed

- **Brand colours are no longer shipped in `@layer base`.** The layer now only *reads*
  `--dui-*` hooks and falls back to its gold. It owns `tailwindcss.cssPath` and Tailwind
  v3 flattens `@layer base` to plain CSS, so a host `:root` override was an
  order-dependent coin flip that **lost outright to `.dark`** — a branded app could
  silently revert to gold in dark mode. Reading hooks the layer never sets means a host
  value wins at any specificity in any order, and each dark rule chains
  `--dui-dark-*` → `--dui-*` → built-in.

  ```css
  :root {
    --dui-primary: 240 72 136;        /* RGB channels, so bg-primary/10 still works */
    --dui-primary-light: 243 109 160;
    --dui-primary-dark: 217 18 93;
    --dui-svg-primary: #f04888;       /* hex — inline SVG + the loading bar */
    --dui-color-primary: #f04888;
    --dui-color-primary-light: #f36da0;
  }
  ```

  The `:root:root` specificity hack some hosts adopted is no longer needed.

---

## [1.0.0]

Initial extraction: schema-driven forms, server-driven tables, show pages, the panel
shell (`DuiSidebar`, `DuiLangDropdown`, `DuiDarkModeToggle`), notifications + FCM push,
and the map components.
