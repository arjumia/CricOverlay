# CricOverlay — GitHub + Netlify Free

This package is a Netlify-targeted backend conversion of the supplied **CricOverlay-Admin-No-Popup (1).zip**, not of the later Hardening or Quality Payment archives. Original home, admin, scoring, and overlay layouts and artwork are retained. New frontend clients call `/.netlify/functions/app` directly. The legacy `/api/app.php` rewrite is retained for cached older clients. No PHP server, Supabase, MySQL, or paid domain is required for this setup.

## 1. GitHub

1. Extract the ZIP. Upload the contents of its root to a new **private** GitHub repository named `cricoverlay` (including `public`, `server`, `netlify`, `tests`, `netlify.toml`, `package.json`). Do not upload the ZIP itself or nest the project inside another directory.
2. Commit to `main`. Never commit production passwords, exported data or environment files.

## 2. Netlify

1. Sign in at https://app.netlify.com/ with GitHub and choose **Add new project / Import an existing project**. Choose the repository and `main`.
2. Use the repository root as base directory (blank), `npm test` as build command, and `public` as publish directory. The functions directory is `netlify/functions`, configured in `netlify.toml`. Node 22 is selected automatically by the config. Use a Git-based build; a drag-and-drop static publish is not sufficient for functions.
3. In Project configuration → Environment variables add these two variables, available to Functions in the production context:
   - `CRIC_ADMIN_EMAIL`: your own admin email (e.g. admin@example.com, replace with actual email).
   - `CRIC_ADMIN_PASSWORD`: your own strong, unique initial password, 12–72 bytes. Do not use the test password or share it in chat or source code.
4. Deploy/redeploy. Netlify installs `@netlify/blobs` via npm; the site-level store is initialized automatically by the function. Do not create a separate database unless you later choose to migrate.
5. Open `https://YOUR-SITE.netlify.app/admin.html` and sign in with those environment values. The first successful admin sign-in securely hashes the password into the site's data store. Change the password from Settings, and keep the environment email reserved. After initialization, remove the initial `CRIC_ADMIN_PASSWORD` variable, redeploy, and verify the new password. Losing the password requires a recovery procedure; automated reset is not implemented.
6. Scorers can sign up and log in immediately. In Admin → Users, select the user’s overlay theme, enter activation days and click Activate / Extend. Each selected theme has an independent expiry. Copy its link under Themes. Stop Overlay or expiry blocks viewing and copying while the scorer can still log in. Purchase records are separate from timed activation.

## 3. Streaming software

OBS: Sources → + → Browser. vMix: Add Input → Web Browser. PRISM and CameraFi: use the web/browser overlay feature if available in the installed app/device version. Set 1920×1080 landscape, enable transparent background as supported, paste the full HTTPS overlay link. Test first with an ordinary browser on a different device and then in each encoder. The viewer polls every ~2 seconds during a score and ~5 seconds when no score is available. Stop unused overlay sources after each match to limit usage.

## 4. Data, limits and payment

- Accounts, sessions, catalog, theme grants, purchases, access dates, admin summaries and published live scores are stored in a private site-level Netlify Blob. Conditional writes with strong reads are used for concurrency; the complete site state has an application cap of 8 MB. This is not a normalized SQL database and is meant for a small local-cricket pilot. The backend is not a transactional multi-scorer scoring system.
- Full tournament, squad and ball history remains in the original frontend browser localStorage. Do not clear the scorer browser profile. On a different browser only published live score and admin summaries are shared; the entire match cannot be resumed from another device with this package. Old PHP data/accounts are NOT migrated. Make a backup and create fresh accounts. Export/restore private state manually using Netlify Blobs UI if needed; do not commit it to GitHub. Test recovery before relying on it.
- Theme payment verification remains manual; no bKash / SSLCommerz API and no recurring gateway. Manual complimentary grants record zero revenue. DLS is not added. The older original cricket-rule and UI limitations are not fixed by this hosting conversion.
- Netlify's credit-based Free plan has 300 credits per month with a hard cap. Web requests, compute, bandwidth, and production deploys consume credits. At a 2-second interval one active viewer makes approximately 1,800 requests per hour plus other traffic. Monitor account usage; the site can pause when credits run out. Existing legacy accounts may have different limits. No unlimited-live guarantee.

## 5. Verification

`npm test` runs automated tests with multiple assertions using an in-memory mock of Netlify Blobs' getWithMetadata and conditional setJSON behavior. Checks account and role separation, theme catalog, purchase approval, activation, independent GET score, restart with same store, admin summaries, ticket, video, theme, revocation, session invalidation, admin password change, duplicate signup concurrency and login rate limiting. JS syntax checked using Node. A local Node server test harness is included (`node tests/local-server.mjs`); it uses throwaway in-memory state and fixed fake credentials for local testing only. Never deploy it.

**Not verified:** actual Netlify npm install/bundling, runtime Blobs behavior, public deployment, end-to-end UI in a browser (the container's browser navigation was blocked), real OBS/vMix/PRISM/CameraFi. The environment cannot reach the npm registry, so no package lock was created. The Netlify build must install the dependency and run tests before publishing. This is a deployment candidate, not an audited production-ready release. Do not use a real broadcast without the manual smoke test after deployment.

## 6. Signup JSON error fix (v1.0.1)

If the browser says `Unexpected token '<'`, it received HTML instead of JSON. This can happen if the function is missing, a redirect points at an HTML page, or a platform error returns HTML. This update removes the frontend dependency on the legacy PHP-shaped redirect and adds readable error messages.

- Replace the repository contents with this ZIP's root contents, preserving the same Netlify site and environment variables. Commit all changes, including `netlify/functions/app.mjs`, `server/core.mjs`, `package.json`, `netlify.toml`, `public` and `tests`. Do not upload only `public` or use a static drag-and-drop deployment.
- In Netlify check the latest production deploy succeeded and the `app` function is listed. Use base directory blank, build command `npm test`, publish directory `public`, functions directory `netlify/functions`. If needed use Deploys → Trigger deploy → Clear cache and deploy site (wording may vary).
- Open `https://YOUR-SITE.netlify.app/.netlify/functions/app?health=1`. Expected HTTP 200 JSON: `{"ok":true,"service":"CricOverlay API","storage":"reachable","adminConfigured":true}`. This checks a storage read and admin email presence, not storage writes or admin password validity. A 404 or HTML response means the function is not reachable; check deployment logs and function configuration. A JSON 503 with adminConfigured false means set CRIC_ADMIN_EMAIL in the Functions environment and redeploy. A storage error means inspect the function logs. Never share credentials.
- Set `CRIC_ADMIN_EMAIL` and `CRIC_ADMIN_PASSWORD` (initial admin password, at least 12 characters and at most 72 bytes) in Netlify Functions environment. Keep the same email and existing site. Do not reset or delete the Blob store. The initial password is not needed after admin creation.
- After successful deploy, hard refresh Ctrl+F5 and create a fresh test user, log in, then verify the user in admin. Test a separate overlay viewer before a match.

Local tests: Node tests pass, including mocked HTML 200/404/502, malformed JSON, network failure, health status and signup/login/permission flows. The local HTTP harness also supports the direct endpoint. Actual Netlify deployment, real Blobs and encoder testing remain unverified.

Public scorer signup works before administrator setup. For initial admin setup choose an email not already registered to a scorer. The setup health check can return 503 until the administrator email is configured, even while signup works.

### Scoring controls update
- Requested controls reordered; obsolete graphic controls removed. Start innings, change toss, broadcast link, scoring extras and run entry remain operational setup controls. Retire Batter retires the striker without counting a wicket; undo is available. Change Bowler is restricted to over boundaries. AUTO toggles automatic delivery graphics, not score synchronization.
- PHO-TEAM uses the first eleven registered squad players and their existing photos; 2 TEAM XI uses the first eleven names of each squad (no separate XI selection exists). WINFIRE shows match status, not a win probability. Ball speed is manually entered; wagon uses manually entered directional run totals. Points table, player positions, powerplay and weather use manual data.
- Upload Ads: MP4/WebM up to 64 MB; Upload Photo: PNG/JPEG/WebP up to 2 MB. Drag/drop or file picker. Active theme and login required. Media is uploaded in chunks to Netlify Blobs; media access is scoped to an active overlay and current published media key. Ads play muted to support browser autoplay, fitted into the browser source viewport. Logo appears at top right. Uploads are not automatically deleted from Blob storage; manage storage as needed.
- Replay: first click grants screen/window capture permission. After 10 seconds, click again to stop an overlapping recorder at the click and publish the trailing 10 seconds (seek to the calculated start offset). Playback is muted at 0.5x (about 20 seconds), with a 25-second control timeout allowing for loading; click REPLAY again to cancel. Requires a compatible desktop browser, a seekable recorded video and a shared live match-video source. Capture ends when leaving the scoring page. Video and logo selection reset when opening a match. Network and recording timing can introduce delay or small timing differences.
- Existing theme renderers are retained; the separate standalone graphics HTML pack is not integrated into the theme renderer by this change. Deployment and OBS/vMix/Prism playback need live verification.

### Graphic button behavior update
Manual stat cards remain on until clicked again or replaced by another card. Partnership, last wicket, target and need run replace the main score; SCORE returns to the main score. Manual graphics take priority over automatic delivery cues. Decision pending stays until toggled off or another graphic is selected; other manual event animations time out after 4.5 seconds. Active controls are red. Existing media playback does not send an end-of-video acknowledgment to the control panel; SHOW ADS remains selected until toggled or reset. No external HTML graphics were integrated in this update.

## Team VS Team integration
Original supplied SVG graphic is rendered in the existing broadcast page for every theme. Team names and tournament come from match setup; portraits use saved C-flag roster photos, missing photos are blank in live mode; saved toss is shown or pending. Button toggles the card and main scoreboard.

### Photo Playing XI
PHO-TEAM 1 / PHO-TEAM 2 use the supplied animated SVG card via the existing broadcast link. The first 11 named squad entries (in saved order) are used; no separate match-specific XI selector exists. Missing photos use the supplied neutral silhouette, missing roster slots remain blank. New matches receive a tournament-wide number; older matches derive their number from saved order. Match type and tournament location supply stage and venue. Both cards toggle and replace the scorebar, and saved live squad edits trigger publication.

### Both teams Playing XI
The existing 2 TEAM XI button now publishes bothXI data and uses the supplied text XI SVG in public/graphics/both-xi/index.html. It replaces the main score until toggled off, works before innings, and shares the existing broadcast URL. It maps the selected teams, tournament name/location, match stage and scheduled overs, and first eleven non-empty squad names per team. Missing names stay blank. Live mode ignores standalone demo storage and accepts parent messages. No separate match-specific XI selector was added. Automated tests cover mapping and message bridge; live Netlify/encoder rendering was not tested.

### Match summary
MATCH SUMMARY uses the supplied animated SVG, live batting/bowling figures, archived first innings, chase target and result. Toggle replaces the main scoreboard. Empty player rows remain blank in live mode.

### Batting summary integration
BATT SUMMARY 1 and 2 use the supplied animated SVG in a single broadcast iframe. The selected innings is independent of the current innings. The second button is enabled after the chase starts. Player rows come from actual scoring history and active selections, with extras derived from total minus batter runs. Boundaries are reconstructed from retained scoring snapshots; old matches with missing history may have incomplete boundary counts. New wickets retain the selected dismissal type (legacy wickets show OUT when no type was saved). Live OBS/vMix deployment has not been tested.

### Bowling summary integration
BOWL SUMMARY 1 and 2 share the supplied animated SVG, using the fielding team of the selected innings. The second button is enabled after the chase starts. Live bowling figures and innings totals refresh from scoring state; completed maiden overs are reconstructed from saved over-boundary snapshots (older incomplete history may undercount maidens). Footer runs/wickets are innings totals, including extras and run-outs. Both cards replace the main score while active. Live frame ignores standalone local storage and demo players. Netlify and encoder end-to-end testing remains outstanding.

### Player-name confirmation
Manual retire/change and automatic replacement pickers use the selected player name as the submit button, with no statistics panel. Cancel remains available. A final wicket without a replacement retains CONFIRM WICKET. Existing scoring and undo logic is preserved. 40 automated tests passed; browser and live broadcast not tested.

### Player selection SAVE/CANCEL
Selected player name is displayed directly below the dropdown as non-interactive text. SAVE and CANCEL remain visible; SAVE is disabled until valid selection (or final wicket). No player stats panel. Existing submit and cancel scoring logic retained.

### Player selection update
The manual retire and wicket replacement pickers share the selected-player name preview and separate SAVE/CANCEL controls. Manual and over-complete bowler pickers additionally display the selected bowler's current-innings overs, runs conceded, wickets and economy before saving. New bowlers display zero figures. Existing final-wicket handling remains unchanged. Tested with 42 automated tests (including simulated picker interactions); browser and live encoder testing not performed.

### Undo / Auto
UNDO stays enabled; empty history is a safe no-op. Undo restores the latest saved snapshot within the current innings, including manual batter swaps and player changes, and clears automatic cues. AUTO defaults on, red means enabled, and controls automatic broadcast graphics only; manual graphics and scoring remain available. A recorded no-ball queues a FREE HIT cue for the next delivery (display cue only, not new dismissal-rule enforcement). Undo does not cross the innings boundary. Live encoder testing not performed.

### AUTO and broadcast text
AUTO starts ON for a new match; manual ON/OFF remains available. SHOW publishes static text; TEXT SCROLL publishes a continuous right-to-left ticker, with the active mode toggling off when clicked again with unchanged text. Unicode Bengali is preserved; English retains the existing uppercase broadcast convention. Kalpurush is loaded from fonts.maateen.me, with Bengali/system fallback if unavailable. No font binary is bundled. Ticker runs above the score or at the bottom when the score is hidden. Browser/encoder visual testing not performed.

### News ticker update
Full-width square-ended lower-third with a fixed UPDATE NEWS: label and independently clipped static or scrolling message. News replaces the main score and clears the previous manual graphic; selecting SCORE or another graphic exits news. AUTO remains on by default. Kalpurush uses the existing remote font stylesheet.

### News modes and bottom clearance
SHOW displays centered text across the full bar without the UPDATE NEWS: label. TEXT SCROLL retains the fixed label and right-to-left animation. Both modes retain square corners, replace the score, and sit 15 pixels above the bottom at 1920×1080 (1.388889vh at other resolutions). No other scoring controls changed.

### Top run scorer and top wicket taker
Both buttons now use the existing LAST WICKET stat-card renderer and persistent replacement toggle. Group-stage leaders aggregate all recorded innings in the current stage record, excluding non-group match types; other match types use only the current match. The live match replaces its saved copy, and current innings replace duplicate archived innings. Players are keyed by team and name. Only positive runs/wickets qualify. Ties: fewer balls faced for runs; fewer runs conceded then fewer balls bowled for wickets; then alphabetical name/team. No positive data displays the existing no-data message. The existing data model has stage records, not separate group A/B identifiers inside one stage. Browser/encoder visual testing is not performed.

### Compact leader graphics
TOP RUN SCORER and TOP WICKET TAKER use a dedicated green/orange 560px maximum-width card (29.17% of 1920px programme width), content-driven height, centered with a small bottom gap. Name/team and runs/balls or wickets/overs are separate lines. Batting footer: SIX, FOUR, STRIKE RATE. Bowling footer: RUNS, MAIDEN, ECONOMY. Group and knockout selection and replacement toggle are unchanged. Boundary and maiden totals use recorded fields or existing innings history; incomplete legacy history may undercount them. Automated tests cover aggregation and rendering; live encoder display has not been verified.

### Smaller leader cards
Both leader cards now use a 480px maximum width (25% of a 1920px programme), a 20px base font at 1920px, tighter spacing, and content-driven height. Palette, placement, statistics and toggle behaviour are unchanged.

### Last wicket graphic
Integrated the supplied 560 × 140 SVG at its original position. Manual LAST WICKET toggles the replacement card; unavailable before a committed dismissal. AUTO (default on) uses the same graphic after the wicket cue. Current innings only; undo updates or clears the card. Legacy boundary counts are inferred from scoring snapshots when explicit counts are unavailable. Live iframe uses parent messages rather than shared local storage.

### Target graphic
The supplied target HTML is integrated as a live iframe. TARGET becomes available after innings one ends, including the innings break. It uses archived first-innings score, current chase score and legal balls. The manual card replaces the main score and toggles off on repeat click. Completed matches show the result.

### Need Run graphic
The NEED RUN button uses the supplied SVG design in `public/graphics/need-run/index.html`. Enabled after the second innings starts, it replaces the score while active and receives the same live chase data as TARGET. Legal balls remaining and required run rate update with scoring and undo. Match result is displayed when the chase ends. Live mode ignores standalone local storage and BroadcastChannel data. AUTO remains on by default.

### Partnership graphic integration
The supplied 850×175 SVG is embedded in the broadcast page. PARTNERSHIP toggles the replacement card, with live totals and batter contributions derived from the contiguous current pair's scoring snapshots (strike swaps do not reset the stand; wicket and retirement do). Total balls are legal deliveries. Incomplete legacy history may undercount a stand. Live mode ignores standalone stored data. Browser/encoder visual testing has not been performed.

### Worm chart integration
WORM CHART (internal LINE) now uses the supplied green/orange SVG as a replacement graphic across renderers. The first batting team is the solid orange series; the chase team is dashed white. Completed-over totals and the current partial over use legal-ball positions; wicket markers use recorded cumulative runs and legal-ball position. Illegal deliveries do not advance the horizontal axis. Archived first innings stays visible in the chase. Undo rebuilds the chart from the restored scoring state. Incomplete legacy histories are labeled PARTIAL HISTORY; missing historical points are not reconstructed from guesses. The line between available points is illustrative, not a record of missing deliveries. Live iframe ignores standalone storage. Existing MANHATTAN CHART is unchanged. Automated tests cover the payload, renderer and iframe bridge; live encoder testing remains outstanding.

### Manhattan chart integration
MANHATTAN CHART uses the supplied SVG via a live iframe, with per-over totals including extras and partial overs, first innings retained, and wicket labels on each team bar. Wicket marker height uses per-over rather than cumulative runs. Incomplete historical data is flagged PARTIAL HISTORY; missing over totals are not fabricated. Live OBS/vMix verification not performed.

### Automatic graphics and wicket animation
AUTO defaults ON for each new match, with the operator preference retained in session storage for that match across innings and page reloads. Important automatic cues are queued rather than overwritten by a rapid next delivery; routine delivery cues may be skipped while another cue is on air. WICKET uses the supplied 4450 ms animation, followed by LAST DISMISSAL and any milestone. Manual graphics retain priority; OFF and UNDO clear the queue. Existing milestone thresholds are unchanged. Live encoder testing not performed.

### Automatic scoring actions
AUTO defaults on and persists across innings. Confirmed boundaries, wickets and free hits use the shared full-screen animation (4.45 seconds). The last-wicket card follows a confirmed dismissal; batting and five-wicket milestones use the compact milestone graphic, while team milestones retain their existing graphic. Saving a new bowler queues the selected bowler's current innings stats after pending events; BOWLER STATS is also available manually. Manual graphics retain priority. Existing incomplete history can undercount maidens and boundaries. Live OBS/vMix rendering has not been verified.

### Animation integration
All seven uploaded animations share identical CSS and use one live renderer. OUT, NOT OUT and HAT-TRICK BALL are manual. FREE HIT supports both modes. Pending wicket dialog includes manual decisions; only committed score is broadcast during draft. Confirm/cancel clears decision graphics; confirming immediately may interrupt a manual decision animation. Milestone uses supplied 3/5/10 wickets and 6-second duration; batting threshold remains every 50. Supplied milestone and bowler card positions restored. No live encoder test.

### Tournament boundaries and scoreboard information
TOUR BOUNDARIES is a manual replacement card matching the last-wicket card's 560×140 geometry, colors and slide/fade. It sums recorded fours and sixes across all tournament stages, deduplicating matches and innings. Click again to restore the score. CRR, RR (required run rate), EXTRAS, TOSS, TOUR NAME and WINFIRE pin information in the main scoreboard message area; clicking again resumes rotation. Automatic delivery graphics remain enabled while an information message is pinned. RR is available in the chase only. Reference and Theme 2 rotate every 4.5 seconds; CPL retains its scrolling ticker timing. Reference/CPL retain their existing pre-innings visibility behavior. No predictive win probability is calculated. Live encoder verification is still required.

### Tournament name and WINFIRE
TOUR NAME now uses the existing static TEXT SHOW lower third, without editing the custom text field. Click again or SCORE to return. WINFIRE is a manual, transparent, full-screen six-second fireworks celebration; click again to cancel. Its token and expiry prevent repeat playback on score updates and restore the scoreboard even if the clearing update is delayed. Existing automatic match-result information remains in the scoreboard rotation. No audio is added.

### Utility cards update
- POINTS TABLE uses completed two-innings group/league matches, 2 points for a win and 1 for a tie, aggregate net run rate with full quota for all-out innings. Knockout view uses the first group stage. No abandoned-match/DLS support. Centered 1220px maximum width at 1920px output; aligned columns.
- WEATHER uses Open-Meteo geocoding and current weather at the tournament location (Bangladesh result preferred); shows resolved place and an unavailable state if lookup fails. Centered 560px maximum width. External API not live-tested.
- Ads attempt sound first, fall back to muted if autoplay is blocked; controller resets using local video duration plus 3 seconds for loading, not encoder acknowledgement. Photo controls unchanged.
- Saved team colors now apply to all three main scoreboard renderers; original default designs remain until custom colors are saved. Live encoder tests not performed.

### Utility card layout
Weather is bottom-centered (560px wide, 65px bottom inset at 1920×1080). Points table matches the match summary 1320×820 centered canvas, with tournament name, venue and group stage, then POINTS TABLE. Existing scoring and toggle behavior is unchanged. Large tables use an internal scroll region.

### Audit fixes
- Free hit persists across illegal deliveries and clears on a legal ball; only Run Out is supported by the scorer on free hits. Historical innings wicket limit is captured at innings start; old innings without that metadata use the standard ten-wicket limit unless explicitly marked all out.
- Group standings exclude knockout matches. Weather refreshes every five minutes while selected. Bowler graphic tokens allow repeat animations. Backlogged transient graphics can be dropped to prioritize dismissals and milestones.
- Replay recorder overlap increased to one-second intervals; rapid cancellation/retrigger or browser capture stalls may still require waiting for a complete window. Ads and replay receive actual playback completion through BroadcastChannel when controller and overlay share browser storage context; other encoders use existing timer fallback.
- Undo snapshots store delivery counts rather than duplicated ball arrays; exact legacy prefixes are compacted on match open. Pending local sync stores change IDs rather than duplicate full tournaments. Existing browser quota, 3 MB request and 8 MB site-state caps remain; large installations require a storage architecture migration. DLS/abandoned match rules remain unsupported. Live encoder, weather network and browser capture were not integration-tested.

### Scoring controls revision
TEAM COLOR and SCORE controls removed; P1–P3 disabled. Uploaded striker/non-striker cards use live player data. Shared event animation scaled to 55%; score strip taller, boundary green, wicket red. BALL SPEED is a manual measured-speed dropdown; The WAGON checkbox enables direct display of the stadium graphic. After scoring a boundary, tap a shot direction and then click Save. Wicket tick plus run button uses the existing confirmation workflow (nonzero completed runs with wicket require Run Out). The overlay fits the browser source viewport. Match the source dimensions to your stream canvas. Live encoder compatibility and visual playback not verified.

### Immediate wicket and score correction
Wicket + run commits immediately. For run out, choose striker/non-striker first. Replacement batter selection automatically submits; UNDO WICKET reverses the committed delivery. MORE RUNS accepts 0–99 via input or slider. EDIT corrects totals and active player figures, with UNDO. It does not reconstruct missing historical deliveries or boundary counts; historical charts can be incomplete after corrections. Team matchup portraits no longer have circular backplates. Wagon uses the shot directions recorded after each boundary.

### Numeric score forms
MORE RUNS uses a typed numeric field and visible up/down controls instead of a range slider. EDIT MATCH SCORE uses the same controls for all numeric fields; overs step by legal deliveries (0.5 to 1.0). Existing validation and save behavior are unchanged.

### Edit score reference layout
The EDIT MATCH SCORE dialog now follows the supplied blue gradient reference, with a 436px maximum width, compact field rows, and equal-width red CANCEL and green SAVE buttons. Numeric step controls appear inside fields on hover/focus (always on touch devices). Player selection and existing score validation are unchanged. MORE RUNS and other dialogs retain their previous styling.

### Wagon and field positions
Enable WAGON, click WAGON, select a recorded four or six and a direction, then CONFIRM. Repeat to mark additional boundaries or use HIDE GRAPHIC to return to the score alone. New deliveries retain batter and boundary metadata; older plain 4/6 records are selectable without a batter name. The perspective SVG draws ground fours and airborne sixes; this is not a WebGL simulation. PLAYER POSITION selects a fielding squad member and marks a point on the circular field. Confirm to show the compact left-side graphic, with the main scoreboard remaining visible. Marks are stored in the current innings. These graphics share the existing manual graphic slot. Live encoder/browser visual verification is not performed.

### Field presentation update
Player Position has no visible title; placement and size are unchanged. Wagon uses a projected oval turf with mowing stripes, boundary rope, inner circle, pitch, crease and wickets. It remains SVG, not photorealistic 3D. FOUR ends at the rope and SIX follows an airborne arc beyond it. The main scoreboard hides during FOUR, SIX, WICKET, FREE HIT and HAT-TRICK animations, then follows the normal score/card state. OUT and NOT OUT retain their previous behaviour.

### Decision graphics
D-PENDING, OUT and NOT OUT hide the main scoreboard in all three renderers. Pending remains visible until toggled or replaced; existing decision timing is unchanged. CPL renders pending independently of the hidden score frame.

## Bowling speed placement
Speed replaces bowling figures and overs within all three scoreboard renderers; disabling it restores figures. CPL prioritizes the bowling panel while speed is active.

### Stadium wagon and per-delivery speed
- Rear gallery tiers, aisles and crowd in the wagon SVG.
- Clear measured speed and its checkbox after a successful delivery, before automatic graphic gating.
- 124 automated tests passed; live encoder playback not tested.

### Wagon field direction labels
Removed the inner dashed ring and changed FOUR paths to cyan; SIX arcs remain orange. Added right-handed reference side and zone labels and aligned the picker directions. Boundary rope and pitch creases retained.

### Wagon color update
Solid white labels, green perimeter apron; live background remains transparent.

### MCG-inspired wagon
Updated stadium bowl, roof and light towers; scoring and shot geometry unchanged. Stylised SVG, not an exact architectural replica.

### Drone wagon update
Full oval boundary and 360-degree gallery in a high aerial SVG view. Other scoring and graphics unchanged.

### Broadcast card readability
Small SVG labels and fitted player/stat values are increased by approximately 10–15%, with regular weights changed to 600. Existing width fitting remains in place. Compact HTML card secondary labels and chart labels are also strengthened. Dense chart ticks, large titles, score strip, stadium geometry and event animation layouts are retained. Automated tests pass; live encoder visual testing has not been performed.

### Latest scoring controls
- Actual delivery circles only; white normal, red wicket, blue four, black six.
- Wagon button toggles the field; new recorded boundaries prompt for direction and save only on confirmation.
- Selected ball speed remains armed until switched off, and appears after a recorded delivery.
- Automatic cards and timed event animations use six-second slots; manual stat cards toggle, decision pending persists until changed.
- Toss uses static text overlay; tour boundaries card and scoring preview ticker revised.

### Edge layout update
Full browser viewport scoreboard, bottom aligned across themes, filtered blank delivery labels, larger team names, centered scoring dialogs and versioned assets. Browser visual check was blocked by the environment.

### Delivery background update
Removed the solid purple delivery patch from the reference renderer and retouched the baked-in circles in its background image. Dynamic circle colors and scoring logic are unchanged.

### Tour boundaries alignment
Left-aligned header, tournament name and statistics columns, with two vertical text separators. Scoring preview ticker remains unchanged.

### Compact graphics and delivery cues
- Routine compact stats appear in the left slot above the scoreboard. Team, batter and bowler milestones use the center slot.
- Ball Speed keeps the selected simulated range armed. Each committed delivery starts a fresh three-second readout. Untick Ball Speed to clear the readout and range.
- Automatic delivery animations are reserved for batter fours, sixes and wickets. The scoreboard still updates on ordinary balls and extras. Free Hit is a scoreboard message and can also be triggered manually.
