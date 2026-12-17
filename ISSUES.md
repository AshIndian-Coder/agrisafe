# Open Issues — AgriSafe

Working list of problems found by reading the code, not by guesswork.
Each entry states what breaks, where it lives, and the smallest honest fix.

Status: `OPEN` · `FIXED` · `DEFERRED` · `BY DESIGN`

---

## ISSUE-01 — Untested packages can leave the nodal centre (no PASS gate)

**Severity:** High · **Status:** FIXED

**Fix:** `PackageTestingGuard.requirePassed` rejects anything whose
`testingStatus` is not `PASSED` (`TEST_NOT_PASSED`, with the current status in the
message). It is enforced at every exit: supplier collection (`verifyPackage`),
supplier dispatch to plant (`dispatchToManufacturer`), relay dispatch
(`dispatchNextLeg`), plant receipt (`ManufacturerService.receivePackage`) and
batch merge of package inputs (`ManufacturerService.createManufacturerLot`).
Covered by `PackageTestingGuardTest` (5 cases: PASSED allowed; NOT_TESTED,
FAILED, ON_HOLD and null blocked). The live smoke now records a test before the
supplier collects the package.

The product promise is "every hop is re-tested". The *queue* honours that, but the
*movement* does not: a package with `testingStatus = NOT_TESTED` can be collected by
the supplier, relayed to the next centre, and accepted at the manufacturer plant.

**Evidence (only `quarantined` / `recalled` are checked, never `testingStatus`):**

| Where | File | Lines |
|---|---|---|
| Supplier collects package from nodal centre | `backend/src/main/java/com/agro/trace/packages/service/PackageService.java` | `verifyPackage` 137-220 |
| Supplier dispatches next leg / relay hop | same file | `dispatchNextLeg` 313-386 |
| Supplier dispatches straight to plant | same file | `dispatchToManufacturer` 233-302 |
| Manufacturer accepts package at plant | `backend/src/main/java/com/agro/trace/manufacturing/service/ManufacturerService.java` | `receivePackage` 386-460 |

**Fix:** one shared guard, e.g. `PackageService.requirePassedTesting(pkg)` throwing
`BusinessException("TEST_NOT_PASSED", ...)`, called from all four entry points.
`PASSED` passes; `FAILED`/`HOLD` are already quarantined and must stay blocked.

---

## ISSUE-02 — The main lot is never tested; only its packages are

**Severity:** Medium (expectation gap) · **Status:** BY DESIGN — confirm with product owner

`LotService.receiveAtNodal` (`lots/service/LotService.java:282-332`) moves the lot to
`AT_NODAL_CENTER` and issues a fresh lot QR. No test record can exist for a lot:
the test trail is keyed on `objectType = PACKAGE` / `objectId = packageId`
(`testing/service/TestingService.java:91`, and `getTestHistory` at 339-344).

So the *lot* arriving at the first nodal centre is never "sent for testing" — it is
split into packages, and **each package** enters the testing queue.

**Decision needed:** either (a) keep it and document it ("the lot is tested through
its packages"), or (b) add a lot-level composite test verdict.

---

## ISSUE-03 — No test work-order: the queue is derived, and nobody is told

**Severity:** Medium · **Status:** FIXED

**Fix:** a real `test_requests` work-order (`V18`). A PENDING row is opened when a
package is created at a nodal centre or arrives at a relay hop
(`TestRequestService.request`), and completed when the bench records a verdict.
The testing queue now reads the open work-orders, and the bench is notified by
email (`TestRequestService.notifyBench`) without ever blocking the package record.

`TestingService.getTestingQueue` (`testing/service/TestingService.java:357-367`)
computes the queue from package state:

```java
packageRepository.findByStatusAndQuarantinedFalseAndRecalledFalseOrderByCreatedAtAsc(
        LotStatus.AT_NODAL_CENTER, Pageable.unpaged())
    .filter(p -> p.getTestingStatus() == null
            || "NOT_TESTED".equals(p.getTestingStatus())
            || "ON_HOLD".equals(p.getTestingStatus()))
```

Consequences:
- There is **no `test_request` row** — nothing records "this package is waiting for a
  bench" outside the derived view, so the nodal desk cannot show a live "awaiting test"
  count from its own state.
- **No notification to the testing agent.** Neither `LotService.receiveAtNodal` nor
  `PackageService.receiveRelay` calls `notificationProvider` — the only email in the
  testing flow is the farmer return notice (`TestingService:296`).
- No auto-assignment / load balancing of packages to testers.

**Fix:** write a `test_request` row on arrival (or at minimum a trace event
`TEST_REQUESTED` + a notification to the testing desk).

---

## ISSUE-04 — Testing queue is global, not centre-scoped

**Severity:** Medium · **Status:** FIXED

**Fix:** `TestingService.getTestingQueue(testerUuid)` reads the signed-in tester's
`base_center_id` and only returns work-orders of that centre; an unassigned tester
still sees all centres. The queue comes from `test_requests`, so an off-centre
package can no longer appear on a tester's desk.

`getTestingQueue` filters only by package status — **not by nodal centre**. The
repository method (`packages/repository/PackageRepository.java:25`) takes no centre
argument, and the tester has no centre filter applied.

Now that nodal centres have their own logins (e.g. `nashik.agrisafe@gmail.com` →
`NC-MH-005`), a tester at Nashik sees Mumbai's packages and vice versa. The package
response carries `nodalCenterId`, so the data to filter exists — it is just not used.

**Fix:** filter by the signed-in tester's `base_center_id` when set; fall back to all
centres (with a centre label) for testers not assigned to one.

---

## ISSUE-05 — A FAILED package silently disappears from the tester's desk

**Severity:** Low · **Status:** FIXED

**Fix:** `GET /nodal-centers/blocked-packages` lists packages that are
quarantined or hold a FAILED/ON_HOLD verdict, scoped to the agent's centre, and
the packed-lots page renders a "Blocked at this centre" section with the status
and reason. Nothing that stops moving disappears from view.

The queue excludes quarantined packages (correct — it is blocked), but the nodal desk
has no "blocked / failed here" list, so a failed package is only discoverable through
the government flags view. The nodal agent who received it sees no reason why the
package stopped.

**Fix:** add a "blocked at this centre" section to the nodal packed-lots desk
(`PackageService.getPackedLots`, `packages/service/PackageService.java:476+`).

---

## ISSUE-06 — Test records claim the measurement was SIMULATED

**Severity:** Medium (truthfulness) · **Status:** OPEN

`TestingService.submitTest` writes `record.setMeasurementSource("SIMULATED")`
(`testing/service/TestingService.java:98`) even though the value is a real bench
reading typed by a testing agent. The field is returned to clients via
`TestResultResponse.measurementSource`, so a consumer-visible trail can say the
measurement was simulated.

**Fix:** set `"MANUAL"` for agent-submitted readings, keep `"DEVICE"` reserved for a
future integrated lab instrument. Never claim a source we cannot prove.

---

## ISSUE-07 — Chain anchoring is an admin choice (on / off)

**Severity:** None by itself · **Status:** BY DESIGN

`BLOCKCHAIN_ENABLED` in `backend/.env` is the admin switch between on-chain anchoring
and database-only records (with SMTP verification and the normal ownership-transfer
flow). Both modes are equally correct; `false` is the current setting.

The only rule: the UI must never claim an anchor that does not exist. When the switch
is off, chain rows are hidden entirely (no "mock"/"not anchored" badges); when it is
on, only a real transaction hash is presented as an anchor.

**Admin console:** the switch is now a runtime setting
(`system_settings.blockchain.anchoring.enabled`) changed from `/admin/settings`.
`BlockchainAnchorService` reads it per event, so turning anchoring off stops chain
writes immediately and leaves the database + email verification flow untouched.
Whether the server has chain wiring is a startup property and is shown truthfully
in the console (`chainWired`).

---

## ISSUE-08 — Stale backend processes on :8080 serve old code (standing issue)

**Severity:** Medium (operational) · **Status:** OPEN

Repeatedly, a long-running `mvn spring-boot:run` keeps serving the previous build, so
a frontend fix appears not to work. Every verification run must kill the listener on
8080 first, and close 8080 / 5173 (and any 9222 debug browser) afterwards.

**Fix:** expose a build-info endpoint (`/actuator/info` or `/api/v1/meta/build`) and
surface it in the frontend footer, so "am I on the fresh backend?" is answerable at a
glance instead of guessed.

---

## ISSUE-09 — Tester hand-off QR was invisible, and a second submission re-used a consumed QR

**Severity:** High · **Status:** FIXED

After the first measurement the backend consumes the scanned package QR and rotates
a fresh one (`TestingService.submitTest` 64-75), but the tester UI never showed the
new QR, so the next custodian (supplier → manufacturer) had nothing to scan. Worse,
`verified` stayed set: a second submission sent the already-consumed QR id, which
`QrService.consumeQr` reports as a replay incident (flag against the tester).

**Fix:** `frontend/src/pages/testing/TestingTestPage.tsx` clears the scan after a
successful submit (also when a later measurement fails after the first one consumed
the QR) and shows a "Hand-off QR · next custodian" card with the fresh credential.

## ISSUE-10 — The static customer item QR could be consumed by a supply-chain flow

**Severity:** Medium · **Status:** FIXED

`bundle_items` share one item QR (`BUNDLE_ITEM`). Nothing stopped a handover endpoint
from consuming it, after which customer scans would hit a consumed credential.

**Fix:** `QrService.requireNotStaticConsumerQr` rejects consuming any `BUNDLE_ITEM`
credential (`QR_STATIC_CONSUMER`), and the credential is now issued at stage
`CONSUMER_STATIC`. Customer verification is read-only, so scans stay unlimited.

## ISSUE-11 — Partial sub-lot use lost the unused remainder

**Severity:** High · **Status:** FIXED

`ManufacturerService.createManufacturerLot` consumed whole inputs, so a machine load
that took 400 kg of a 500 kg package silently lost 100 kg.

**Fix:** `ManufacturerLotCreateRequest.inputQuantities` (input id → quantity).
`ManufacturerService` records the used quantity on the input row, splits a partially
used package: the unused remainder becomes a new package with a fresh QR at the plant
(trace event `PACKAGE_SPLIT`), and rejects partial use of a raw lot with a clear
`PARTIAL_LOT_UNSUPPORTED` message. The manufacturer create page now offers a quantity
field per resolved input. `getLineage` reports the consumed quantity.

## ISSUE-12 — Customer item scan lacked the batch, all origins and expiry warning

**Severity:** Medium · **Status:** FIXED

The public verification only exposed one farm and no batch id, and showed no
warning when the best-before date had passed.

**Fix:** `ProductVerificationResponse` now carries `batchId` and `originPlaces`
(every farm merged into the batch, deduplicated). The consumer page shows a
"Quality assured batch" sticker when tests passed, a "Production batch" row, all
origins, and a best-before-passed notice.

## ISSUE-13 — A new QR label was issued at every handover (physical QR changed)

**Severity:** High · **Status:** FIXED

The model is one printed QR per object: its appearance never changes, only the
secret behind it rotates. The code instead consumed the credential and generated a
fresh `qrId` at every hop (`consumeQr` + `generateQr` pairs in lots, packages,
bundles, manufacturing and testing), so the label on the sack/can/bundle had to be
reprinted and the consumer item QR could be burned.

**Fix:**
- `QrService.generateQr` returns the object's existing **ACTIVE** credential
  (moving only its stage forward) instead of minting a new one. Callers keep the
  same `qrId`, so the printed image is permanent.
- `QrService.consumeQr` / `verifyAndConsumeRotatingQr` no longer set `CONSUMED`:
  they verify the rotating code, write the scan evidence, then **rotate the secret**
  (`dynamicSecret`, `secretRotatedAt`) and keep the credential ACTIVE.
- A code that fails verification is compared against the QR's accepted-code history:
  a match is reported as a replay (`QR_CODE_REPLAYED`), otherwise as an invalid code.
- Static consumer item QRs are rejected before any of this (`QR_STATIC_CONSUMER`).

## Verified-correct behaviour (for contrast — do not "fix" these)

- **Relay re-test is automatic.** `PackageService.receiveRelay` (393-447) resets
  `testingStatus = "NOT_TESTED"` on arrival at the next nodal centre (line 429), so the
  package re-enters the testing queue at every hop.
- **Tester handover rotates the secret, not the label** (`TestingService:64-75` +
  the stable-QR model above).
- **Deviation rule** (>15% drift or PASS→FAIL) quarantines, flags CRITICAL and files
  an auto-complaint (`TestingService:131-193`).
- **First-node FAIL** discards the lot, stops the trail and emails the farmer a
  professional return notice (`TestingService:195-303`).
- **Destination inheritance:** packages inherit the lot's destination and assigned
  supplier (`PackageService:106-108`); per-package override supported.
