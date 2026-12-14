# Hospital Web

Vietnamese Next.js App Router frontend for hospital authentication, a shared Account page, and outpatient staff workflows. Use Node.js 24 LTS and npm 11 (lockfile v3). The container uses Node.js 24.24.0. [Node.js release schedule](https://nodejs.org/en/about/previous-releases)

## Run on the host

From `hospital-web/`, copy `.env.local.example` to `.env.local` and set `USER_JWT_ISSUER` to the root stack's `JWT_ISSUER`. Set the actual loopback Gateway and User JWKS ports if overridden. Run `npm ci` and `npm run dev`. Open [http://127.0.0.1:3001](http://127.0.0.1:3001). For a host production build, run `npm run build` then `npm start`. Use `npm.cmd` in PowerShell when script execution is disabled.

## Run with Compose

Prepare the [root backend configuration](../README.md#getting-started), then run from the root.

```powershell
docker compose config --quiet
docker compose up -d --build --wait hospital-web
curl.exe -fsS http://127.0.0.1:3001/health
```

Compose derives the issuer from the root `.env` and uses internal service names as shown in `.env.compose.example`. Override browser origin, published port or upstreams with the root [environment example](../.env.example). The health endpoint validates web configuration and serves as a process probe. Gateway and the backend services supply their own readiness checks.

## Authentication and workspace permissions

User registration creates an active `USER` account with basic access. Selecting staff registration creates an inactive `USER` account for administrator review. The form displays the actual `isActivated` result. User owns activation and role changes. Inactive accounts receive activation guidance at login.

| Workspace                       | Backend evidence                                                                                                                        | Phase access                                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Reception and Room Coordination | User `STAFF` authorizes Reception. Hospital `GET /workspace-grants` confirms whether the caller has an active room operator assignment. | Reception enabled for staff. Room Coordination appears as a section only with the room grant.     |
| Doctor                          | User `DOCTOR` and a successful Hospital `GET /room-encounters/assigned` with the caller's bearer.                                       | Enabled when Hospital confirms the linked profile. An eligible doctor may have an empty worklist. |
| Ancillary Services              | User `STAFF` and at least one active Hospital `GET /ancillary/service-grants` result.                                                   | Enabled with a grant. `canVerify` applies per service, and Hospital requires a distinct verifier. |
| Cashier                         | User `STAFF` and `cashier: true` from Hospital `GET /workspace-grants`.                                                                 | Enabled with an active cashier assignment.                                                        |
| Pharmacy                        | User `STAFF` and `pharmacy: true` from Hospital `GET /workspace-grants`.                                                                | Enabled with an active pharmacy assignment.                                                       |
| Patient Portal                  | User `PATIENT` and a successful Hospital `GET /patient-portal/profile` under `/api/v1/hospital` with the caller's bearer.               | View the linked chart and paginated visit summaries. An unlinked patient goes to Account.         |
| Administration                  | Explicit User `ADMIN` role with active account checks in User and Hospital.                                                             | Review accounts, activate staff, manage operational access and link existing doctor profiles.     |

Staff land on their first confirmed specialized workspace, with Cashier first, followed by Pharmacy and Ancillary Services. Reception is the staff fallback. The switcher lists all confirmed workspaces. Doctor and Administration use their respective landing pages. Accounts without a verified workspace go to shared Account. The same server policy controls workspace guards, navigation, and sections. An unavailable Hospital lookup hides the affected grants and displays a support reference while keeping independently confirmed access. See [API and session integration](docs/api-auth.md) for cookie and refresh behavior and backend deactivation limits.

## Patient Portal

The read-only Patient Portal is available at `/workspaces/patient`. It shows the linked patient profile and visit history. Open a visit from the list to see its room statuses and the signed overall conclusion when available. See the [Patient Portal API](../springboot-hospital-api/docs/API18-PATIENT-PORTAL.md) for access rules and clinical state semantics.

## Outpatient intake and payment

- `/workspaces/reception#intake` issues and calls reception tickets, identifies or creates a patient through the called ticket, registers available rooms, and hands off the hospital MRN to the cashier.
- `/workspaces/cashier#payments` starts with the scoped exact MRN lookup. Review the Hospital quote and confirm cash or a zero balance. The same cashier, visit, quote and method produce the same idempotency key. After an uncertain response, check the transaction or resend the original request without collecting again.
- `/workspaces/reception#rooms` uses the room-coordination grant and verifies each active catalog room through its scoped current-ticket API. It displays Hospital's queue order, supports a specific passed ticket's recovery, and uses the existing eligible doctor lookup and managed encounter actions. Select the room ticket's skip action and confirm with a reason when the patient chooses to skip before care begins.

The isolated FE 2 browser demo selects the priority reception lane and the `SERVICE` (non-BHYT) payment category. The effective synthetic `SERVICE` rate is 44,000 VND per room, so Hospital quotes 88,000 VND for two rooms. The browser checks the quote from Hospital. The application has no fixed demo tariff.

## Managed room care and ancillary services

- `/workspaces/doctor#assignments` opens the caller's paid room assignments. The worklist shows the Hospital patient display name and ticket state. The room chart contains patient-reported history, assessment, diagnoses, the room conclusion, ancillary orders and room prescriptions. Load the current assignments to check whether a paused room can resume.
- `/workspaces/cashier#payments` uses the same exact MRN lookup for examination payment and ancillary finance. Open the ancillary finance review to compare proposed patient pay, the available balance and actual receipts, then record the selected authorization or advance.
- `/workspaces/ancillary#services` opens the caller's authorized services. The worklist distinguishes claim, actual work start, performance, result drafting and independent verification. Hospital supplies caller-relative performer and room departure flags.
- Review and sign the overall conclusion in the doctor workspace. Hospital selects the responsible room from the recorded outcomes. The signed conclusion displays the clinical outcome and prompts the cashier handoff.

Use the Hospital revision that includes `patientName` on managed assignments and `operator` metadata on the service worklist. The existing Gateway paths and authorization rules apply. See the [room care](../springboot-hospital-api/docs/API11-MANAGED-ROOM-CARE.md), [ancillary services](../springboot-hospital-api/docs/API12-MANAGED-ANCILLARY-SERVICES.md) and [prescribing and finalization](../springboot-hospital-api/docs/API13-MANAGED-PRESCRIPTIONS-AND-FINALIZATION.md) contracts.

## Final settlement and pharmacy

- `/workspaces/cashier#payments` uses the existing exact MRN lookup. Select settlement review to see the original room allocations, ancillary charges and deposits, and the resulting balance. Follow the clinical blockers or supply a reason for an eligible administrative closure. When Hospital requires movement confirmation, confirm after the actual collection or refund. A stale review reloads the breakdown and clears the movement confirmation.
- `/workspaces/pharmacy#prescriptions` finds settled visits by exact MRN. Select a current signed prescription to review all quantities and prices. Confirm after collecting the quoted payment. Each purchase covers one complete prescription. Staff can read a posted receipt or end the visit at the pharmacy without a purchase.
- If a confirmation response is uncertain, use readback or resend the original request from the open workspace under the same staff session. The open workspace retains the request ID, review token, and confirmation fields for that retry. After reopening Cashier, select **Lượt đã quyết toán** and search by exact MRN to open the recorded result. Pharmacy lookup also lists eligible settled visits with dispensed prescriptions.

See the [cashier settlement](../springboot-hospital-api/docs/API15-CASHIER-SETTLEMENT.md) and [pharmacy purchase](../springboot-hospital-api/docs/API16-PHARMACY-PURCHASE.md) contracts.

## Frontend page routes

At `/workspaces/admin#accounts`, choose the inactive account list to find a new staff registration. Review the current role and activation separately from Hospital permissions. Apply each change after reviewing the account and scope. The screen reloads both services after a write, including an uncertain response. General Reception access follows the existing STAFF role. Scoped grants, and eligible existing doctor profiles, are managed through the [Hospital administration API](../springboot-hospital-api/docs/API17-ADMIN-OPERATIONAL-ACCESS.md). Account review and activation use the [User administration API](../springboot-user-api/README.md#account-review-and-staff-registration).

| Current path              | Previous path             | Purpose                                        |
| ------------------------- | ------------------------- | ---------------------------------------------- |
| `/register`               | `/dang-ky`                | Account registration                           |
| `/login`                  | `/dang-nhap`              | Sign in and receive logout feedback            |
| `/account`                | `/tai-khoan`              | Shared account and session details             |
| `/access-denied`          | `/khong-co-quyen`         | Protected access-denied page                   |
| `/work`                   | `/lam-viec`               | Redirect to an authorized workspace or Account |
| `/workspaces/[workspace]` | `/khong-gian/[workspace]` | Open a workspace by its ID                     |

The previous URLs appear here for migration reference. The workspace path requires a workspace ID. Gateway and backend API paths retain their published contracts.

## Development standards

Start with [AGENTS.md](AGENTS.md), then see [architecture](docs/architecture.md), [TypeScript and Next.js](docs/code-style.md), [API and session integration](docs/api-auth.md), [UI conventions](docs/ui.md) and [review gates](docs/review.md).

The integration contracts are in the [Gateway handoff](../springboot-gateway-api/README.md), [route map](../springboot-gateway-api/src/main/resources/public-routes.txt), [User API guide](../springboot-user-api/README.md) and [Hospital screen handoff](../springboot-hospital-api/docs/API-INDEX.md#outpatient-screen-entry-points).
