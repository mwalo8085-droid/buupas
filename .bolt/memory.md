# Project memory

## Product intent & audience

- Next.js booking/room-scheduling system with tests (54 total, 34 generated pages) and a production build; current focus is reliability: clean install, passing tests, successful build.

## Brand personality & voice

- Not yet inferred; no design/copy context surfaced.

## Visual design & UX direction

- No UI/design specifics surfaced yet; work so far has been backend/tooling fixes.

## Decisions, constraints & rationale

- Monorepo/workspace installs require an explicit `packages` field in workspace config; it was missing and broke `npm install` — fixed.
- Database layer has been migrated to async Postgres (`one`/helpers return promises); all callers and tests must use async/await. Legacy synchronous mock patterns are a known bug source.
- `countAvailableRooms` issues two `one` queries (room row + booked-rooms sum); mocks must account for both calls in sequence, including inside booking transactions.
- Production build spawns too many parallel workers for the sandbox memory and gets OOM-killed at page generation; worker count is capped in `next.config` to make builds complete.

## Open questions & assumptions

- Assumed the capped worker count is acceptable for build performance; revisit if build times matter.
- Whether the test suite fully covers transactional booking edge cases after the async migration is unverified.
- No `.bolt/prompt` present; no explicit global user instructions recorded.