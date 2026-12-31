# webapp-template

A SvelteKit starter with Supabase auth, Tailwind 4 UI, dark mode.

## What's included

- SvelteKit 2 / Svelte 5 with `adapter-node`
- Supabase SSR auth (OAuth login/logout, session handling in `src/hooks.server.ts`)
- A `profiles` table with a role, created automatically on sign up (schema lives in the `database` repo)
- Tailwind 4 with a fixed dark mode and a Neovim-style theme (`src/app.css`)
- Account page (`/account`) with credit balance, ledger and account deletion
- SEO `<Head>` component, security headers (`src/routes/+layout.server.ts`) and a CSP (`vite.config.ts`)
- Legal documents stored as markdown and rendered on the server by comrak, with raw HTML escaped (`src/lib/server/documents.server.ts`)

## Getting started

1. Use this repository as a template and install dependencies:

   ```bash
   bun install
   ```

2. Create a Supabase project, apply the migrations from the `database` repo and enable an OAuth provider
   (`Navigation.svelte` uses Discord by default, change the `provider` there to use another one).
   Add `http://localhost:5173/auth/callback/` to the allowed redirect URLs.

3. Copy `.env.example` to `.env` and fill in your Supabase URL and anon key, and `API_URL`, the API that type-checks revisions on upload.

4. Start the dev server:

   ```bash
   bun dev
   ```

## Making it yours

- `src/lib/utils.ts`: `SITE_NAME` and `SITE_DESCRIPTION`
- `src/routes/Logo.svelte`, `static/favicon.svg`: branding
- `src/routes/Footer.svelte`: footer links
- `src/lib/server/supabase.server.ts`: add paths that require login to `PROTECTED_PATHS`
- `vite.config.ts`: allow any extra domains your app talks to in the CSP
- `static/robots.txt`: add your sitemap

After changing the database, regenerate the types with `bun gentypes` (needs the Supabase CLI).

## Feedback

`/reports/features` and `/reports/bugs` list the feature requests and bug reports the viewer may see, straight from `feedback.list_reports` under row level security and filtered there by script, any of several targets and statuses (open and in progress unless the viewer picks others), a search and whether they involve the viewer (`?involves=`), and `/reports` redirects to the first: their own, those on their scripts (even after a tester moved them off the script), those assigned to them, and all of them for tester+. The first three are the ones that involve the viewer, and every list shows only those until a tester+ picks otherwise; a link to reports that may not involve its reader, like the counts on a script's feedback tab, needs `involves=all`. `/reports/[id]` (the overview tab) shows one with its attachments (diagnostics, the script settings of a run, game state, log, the agent's log) and lets the assignee, the author of a script report or a moderator change its status, the author of a script report or a moderator assign a tester, tester+ move it to another kind or target (a script report that was really an SDK or client problem), and the reporter or a moderator delete it. Once a report leaves its script, its author only reads it and replies. A status saves as soon as it is picked. `/reports/bugs/new` files website bug reports and `/reports/features/new` feature requests for a script (`?script=`, linked from the script page), the SDK, the client or the website, both through `feedback.submit_report`; bugs in scripts, the SDK and the client come from the loader through the API, with the run's log, the agent's log, game state and settings. A script's feedback tab gives authors the score distribution (`feedback.score_summary`) and the counts of open bug reports and feature requests about the script.

`/reports/[id]/conversation` is the report's thread: the description first, then the replies and status changes (`feedback.list_messages`), refreshed every 10 seconds while the tab is visible. Anyone who can open the report replies through `feedback.post_message`. The database decides whom each new report, reply and status change concerns and keeps one unread mark per person and report (see the database notes). The root layout counts them for the top bar's badge, under `app:messages` like the inbox, and the badge opens `/reports/unread`, which goes straight to the report when it is the only unread one and involves the viewer, and otherwise says how many the filter hides, since the badge counts them all; the loader's badge opens the same page. Opening the overview clears only the mark of a new report; opening the conversation clears it up to the newest message shown. Both do it from the browser after the page loads, so hovering a link never marks anything read. The unread page also marks every report it shows as read at once (`feedback.read_reports`), up to the newest message it loaded.

## Extra-session fees

Every script running at once on an account past the oldest pays `payments.config.extra_session_fee` microcredits per 30 days on top of its price (see the database notes). `extraSessionFee()` in `src/lib/server/payments.server.ts` reads it with a minute's cache for the credits page, the script page's price line and the FAQ entry; the balance history (`creditHistory`, on the account and admin pages) shows each session as one line from the totals the database keeps on `payments.sessions`, merged by time with the ledger rows that aren't session charges, so it never reads the per-minute rows, and shows the fee and bonus parts of each line; the account page lists the running sessions with a Stop button (`payments.stop_session`; the loader stops the script at its next heartbeat) and the last ten ended ones. Amounts are stored in microcredits (1,000,000 = 1 CREDIT = €1, `MICROCREDITS_PER_CREDIT`) and displayed as CREDIT (`formatCreditAmount`) with up to six decimals, account balances with all six (`full`). The unit is written "CREDIT" in user-facing text, like a currency code and never plural (`formatCredits`); the shop (`/credits`) writes euros as "EUR" to match (`formatEur(…, code)`). Prices are shown stacked per month, per hour and per minute (`Price.svelte`), the monthly and hourly ones rounded to at most two decimals (`formatRateAmount`, as is the shop's average monthly cost and the editor's 30-day figure), with the extra-session fee linked to the FAQ beneath on the script page. Prices are microcredits per hour. The script editor (`ScriptWizard.svelte`) asks for the hourly price as typed CREDIT, prefilled with `0,` in the viewer's locale (`formatPriceInput`), and reads it with either decimal separator into microcredits (`parsePrice`: above 0, at most six decimals and `MAX_PRICE`, 0.1344 CREDIT). As the author types, it shows what buyers pay per day and per 30 days of nonstop use and the author's share from `payments.config.platform_fee_bps` (`authorShare()`, cached with `extraSessionFee()`).

## Referrals

`/referrals` explains the program to everyone, with the amounts read from `payments.config` through the same minute's cache as the fee (`referralRules()`), and gives a signed-in viewer their link (`/referrals?ref=<code>`), their invitees from `payments.list_referrals` and their own invite from `payments.own_referral`. Invitees are shown by the referral's own id, never their account. Opening a link while signed out keeps the code in an httpOnly cookie for 7 days, and the auth callback claims it with `payments.claim_referral` after the next sign-in and deletes it; a signed-in viewer accepts with a button instead. The database decides who may join and pays every reward (see the database notes); the gift is granted by the API at the first loader sign-in.

## Admin summaries

`/admin/payments` and `/admin/referrals` read their totals from `payments.payment_summary` and `payments.referral_summary`, whose row without a month or referrer is the total over all the others (see the database notes), so the page never adds up people who appear in several rows. Rows of deleted accounts show the account's id instead of a name.

`/admin` also finds the user behind an invoice, by Bitcart's invoice id or by our payment id (Bitcart's `order_id`). New invoices carry the user's id in Bitcart's metadata, so its admin finds them with `metadata.user_id:<uuid>`. Anyone holding an invoice's id can read its metadata without signing in, so never put a name or email there.

`/admin/ratings` lists every script, hidden ones included, with its average from `feedback.script_scores`.

## Messages

Administrators send one user a message, with optional bonus CREDIT, from `/admin/messages` (`info.send_message`; see the database notes). `/messages` is the user's inbox, the same one the loader shows through the API. Opening it marks read only the messages up to the newest activity it loaded, and invalidates `app:messages`, which the root layout's unread count depends on, so the pulsing badge in the top bar clears.

A message sent with Conversation takes replies: the user answers under it in the inbox, and administrators open the thread at `/admin/messages/[id]` to answer, close or reopen it. Only the administrator who sent it is told of a reply: the root layout counts their conversations with an unread reply for the top bar's badge and the admin messages tab, and opening the thread clears it up to the newest reply shown, from the browser after the page loads.

## Revision manifests

A `manifest.json` among a revision's files (browser upload or `POST /api/scripts/[id]/revisions`) is taken out before upload and stored unencrypted in `scripts.versions.manifest`, never as a module, so the loader can read a script's settings form, whether it is queueable, its queue goals and whether its injector pin may move forward (`auto_forward`) without starting a billed session. `manifestProblem` in `#lib/revisions` mirrors the database's `scripts.valid_manifest` so an author sees the problem before anything is created; change both together. The store's queueable badge and filter read `protected.queueable`, which the database copies from the live revision.

## Revision checks

Both upload paths (`storeRevision` in `#lib/revisions`) call the API's `POST /scripts/:id/revisions/:revision/check` after the files are stored and before `publish_version`, which refuses a revision that hasn't passed. The browser sends the author's access token straight to `API_URL` (allowed in the CSP's `connect-src`); `POST /api/scripts/[id]/revisions` forwards the deploy token it was called with and answers 422 with the `injector` it checked against and the `problems` when the check fails. A failed check discards the revision like any other failure. Publishing pins the revision to that client release. The API re-checks only the revision sessions run, so the revision history shows, for that one and a pending one, its pin and then the newest release (`latest.json`) with the problems of the check against each; older revisions show as published. While the live revision isn't pinned to the newest release, its row offers "check and update" (the `checkLatest` action), which has the API run the upload checks on it against that release with the author's or moderator's access token: a pass moves the pin there even when the manifest turns `auto_forward` off and refreshes the public script cache, since it can mend a broken script; a failure leaves the pin and shows the problems. When a live revision has no supported pin (its release was retired), the script is broken: the public script cache leaves it out (`protected.broken`), and its page tells the author and moderators that a new revision has to go live.

## Script code

The author, testers and moderator+ read any revision of a script they can see, premium included, on its `code` tab, so testers can verify a script isn't malicious; scripters get it too, except on other authors' premium scripts. `scripts.can_read_code` is the rule (see the database notes); the tab's guard only decides what is offered. `?revision=` picks the revision (the loader links the exact one it is about to run), `?file=` the file and `?changes` compares with the newest earlier revision that went live, skipping pending and discarded ones. A reviewer must see everything the loader would run, so characters that print nothing (bidirectional overrides, zero-width spaces) are written out as `⟨U+202E⟩` and flagged, and long lines wrap instead of scrolling out of sight. The manifest is listed as `manifest.json (settings)`, a name no uploaded file can have, so a stored file called `manifest.json` can't hide behind it.

The same people download a revision of its decrypted files and its `manifest.json` (`GET /api/scripts/[id]/revisions/[revision]/files`), which answers 404 to anyone else. The files are read under their own row level security, and only the revision key needs `service_role`, read in `#lib/server/encryption.server`. Discarded revisions get the link only while all their files are still stored.

## Webhooks

`/account/webhooks` lets contributor+ accounts manage up to 5 webhooks for client releases and the checks of their live scripts. Everything is written through `webhooks.save_endpoint`, which owns the validation; the form checks only what it needs to show a useful message. Tokens and header values are write-only: the page shows that a token is set and the header names, an empty field keeps the stored value, and "remove the token" sends an empty one. The API sends the deliveries; the page lists each webhook's last 10 and queues tests with `webhooks.send_test`. The payload, headers and signature are documented in the API README.

## Changelogs and Discord posts

A revision may carry a changelog (the upload form's box or the deploy endpoint's `changelog` field, at most 2000 characters), shown on the script page while that revision is live and in its revision history row. The scripts and premium deploy workflows send the subjects of the commits that touched the script's folder.

`#lib/server/discord.server` posts to two Discord forum posts, set as `DISCORD_NEW_SCRIPTS_WEBHOOK_URL` and `DISCORD_SCRIPT_UPDATES_WEBHOOK_URL` (each the forum webhook's URL with `?thread_id=<post id>`; unset posts nothing):

- **New script**: the first time a script is public as the public script cache defines it (official, published, beta or stable, a live revision that isn't broken, an author in good standing). The visibility and edit actions and every revision publish check for it. `protected.announced_at` is claimed before posting, so a script is posted once even when it is hidden and shown again, and released when Discord refuses, so the next change retries.
- **Script update**: a revision going live on a script already posted, with its changelog.

Both revision publish paths run `publish_version` on the server for this: the browser upload calls the page's `publishRevision` action once the API check passes, and the deploy endpoint publishes itself. Calling `publish_version` any other way posts nothing. A failed post is logged and never fails the publish.

## Crypto checkout

Credits are bought in EUR through Bitcart (`src/lib/server/bitcart.server.ts`); the payment page (`/credits/[id]`) lists the invoice's methods except lightning and shows each amount in the method's `symbol`, since a token's `currency` is its chain ("eth" for DAI). DAI comes first and is selected on load (`DEFAULT_SYMBOL`), because a stablecoin doesn't move in value between invoice and payment. Which coins are offered is the store's wallets in the Bitcart admin. The timer ends 10 minutes before the invoice really expires (`LATE_PAYMENT_SECONDS`), so a payment sent at the last moment still counts; the store's invoice expiration in Bitcart (30 minutes) has to stay well above that.

Bitcart matches ETH and token payments only by the sender, so for those methods (`wallet.sender_address_required`) the page hides the pay-to address until the customer sets theirs: the `sender` action checks the payment is theirs and pending, then registers the address once with `PATCH /invoices/{id}/details`. The "pay with browser wallet" button uses an EIP-1193 wallet (`window.ethereum`: MetaMask, Rabby and the like): it connects, registers the account as the sender if none is set (or refuses a different account), switches to the invoice's chain and sends the transaction the load built server-side, a plain transfer of `due` for ETH or an ERC-20 `transfer` for DAI. Bitcart's `divisibility` is the precision it rounds amounts to (8), not the coin's decimals, so the load counts both in 18 decimals and offers no button for any other token.

## Script pages

A script with the `quests` category belongs to `/quests` and every other script to `/scripts` (`src/lib/sections.ts`), whatever other categories it has. Both sections are the same routes under `[section=section]`, and each list leaves the other's scripts out. A script opened under the wrong section redirects to its own, so links that don't know the category (Discord posts, credit history) can always use `/scripts/<url>`. That redirect is a 303 because the author can change the category, and a cached permanent one would then loop.

`/scripts/[url]` is what every visitor sees. Its author name links to `/scripts?author=<author id>` (with `community=1` for a community script, so a tester lands where that author's scripts are), which preselects that author in the list's author filter. The list loads every script the viewer can see and filters them on the server, so the author dropdown names every author in that section whatever else is picked; the filter takes ids because usernames aren't unique, and an id with no visible script is ignored. Picking several authors or categories shows scripts that match any of them. The author and moderators also get the editor tabs under `(editor)/`, whose layout answers 404 to anyone else so a tab never confirms a hidden script exists. The `code` tab sits outside `(editor)/` because testers get it too. Each tab loads only its own data and owns its form actions, which still rely on row level security rather than the guard. A share recipient removes their own access from the public page, so `revokeGrant` lives in `script.server.ts` and both the page and the sharing tab export it.

## Keyboard navigation

Every `+page.svelte` is found at build time (`src/lib/routes.ts`) and nested by URL into one tree, so a new page
is reachable the moment its file exists. The root layout builds the tree for the current viewer (member-only,
contributor-only and admin-only pages are left out, the viewer's scripts are added under `/scripts` or `/quests`, with the
editor tabs (`SCRIPT_TABS`) under the ones they author) and the
sidebar, the key sequences and the cheat sheet all render from it. A folder with pages below it but no page of its
own still gets a node, so its `+page.server.ts` has to redirect (`/install` picks the visitor's OS). Siblings are sorted by name, except `/scripts/new`, which always
comes first under `/scripts`, and the FAQ entries, which follow their order in `src/lib/faqs.ts`.

Pages are reached with sequences: `g`, then one key per level, e.g. `g s` for `/scripts` and `g i f` for
`/information/faq`. Each key is the first letter of the page's folder name that no sibling took, so keys are
unique within a level and sequences never collide. A node with children opens and keeps the panel up for the
next key; a leaf closes it. The sidebar shows each row's key, sub-page menus show the full sequence.

Keys the layout owns and no page may use: `g` (go), `h` (cheat sheet), `Backspace` (parent page, or close a
dialog) and `Esc`. A page registers its own keys with `useKeys` from `src/lib/keys.svelte.ts` for as long as
it is mounted; in development a key that is reserved or already in use logs an error. Lists use `j`/`k` or
the arrows and `Enter`. All keys work without modifiers.

## Scripts

| Command      | Description                   |
| ------------ | ----------------------------- |
| `bun dev`    | Start the dev server          |
| `bun build`  | Build for production          |
| `bun start`  | Run the production build      |
| `bun check`  | Type check with svelte-check  |
| `bun lint`   | Prettier + ESLint             |
| `bun format` | Format the code with Prettier |

## Discord

Every push to `main` posts its commits, with each one's author, to this project's post in the Discord forum (`.github/workflows/notify.yml`). It needs the `DISCORD_WEBHOOK_URL` repository secret: the forum webhook's URL with `?thread_id=<post id>`.
