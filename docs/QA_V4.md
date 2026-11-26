# QA V4 · 20/11/2026

## Automated checks

- TypeScript check: existing checked core; not a claim of full UI TypeScript coverage.
- ESLint includes src/tests/scripts and the new game JavaScript.
- Node: 23 tests, including independent catalog expansion, legacy classification, migration preserving edits/removal, all map structures, phase guards, auction accounting, rent multipliers, upgrade/mortgage/score, quests/perks, trade conservation, debt liquidation and bankruptcy, save validation and postcard reward settlement.
- Within the simulation test: 36 full bot games (12 seeds × 3 maps, 4 players) reach a terminal result; every step validates nonnegative integer money and legal ownership. JSON save/resume midgame remains valid.
- Python feed tests: 5 existing tests.
- Production build generates the modular site and standalone game HTML. The standalone bundle is also opened in browser successfully.

## Browser checks performed with the cloud Chromium UI

- Existing local V3 data kept; new game added once without losing notes, imported apps or public repositories.
- Two distinct illustrated sections visible. Default repository count 3, See more shows all 16 repositories in that test browser's local collection; game cards stay in their section.
- Existing new-project form retains CRUD; changed labels synchronized in the CI e2e script. Full CI e2e suite has not been executed locally in this update.
- Game launches within Lab; fixed iframe height propagation through modal-content.
- Start/resume, dice, festival choice, bot taking turns and purchasing/upgrading observed.
- Matcha default plus Coral selection with 4 human players/12 rounds; old-save replacement confirmation works.
- On 320px and 390px iframe widths: responsive board and action controls; fixed player-row overflow. Parent mobile Lab measured no horizontal page overflow (305px content inside 320px outer viewport with scrollbar).
- Coral free transport reaches property; buy, upgrade, sell level and consensual human trade observed with balances/ownership updated correctly.
- Standalone single-file game lobby loads with no separate script/style assets.

## Limits

Browser testing uses Chromium and viewport-sized frames, not physical iPhone Safari. Sound/haptics depend on browser support and user gesture; Safari audio and device haptic behavior need device verification. New property game is local pass-and-play/bots; no online multiplayer is claimed. Local saves are per browser and can be cleared by the browser.
