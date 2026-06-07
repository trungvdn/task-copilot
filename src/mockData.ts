/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfluencePage, JiraIssue, JiraIssueType, JiraPriority, JiraStatus, Department } from "./types";

export const MOCK_CONFLUENCE_PAGES: ConfluencePage[] = [
  {
    id: "page-101",
    title: "SF-08: Secure Microservices Core Gateway Upgrade",
    spaceKey: "SEC",
    updatedAt: "2026-06-05T14:20:00Z",
    content: `# Functional Specification: Secure Microservices Core Gateway Upgrade

## 1. Context & Business Value
Our legacy central gateway handles 8.2M API calls/day. With our expansion into the Asian market, we require a high-throughput, security-hardened reverse proxy layer featuring edge JWT validation, IP blocklisting, and rate limiting to support up to 25K requests/sec. This specification replaces SF-02 and establishes standard rules for subsequent deployments.

## 2. Technical Architecture & Endpoints
We will deploy an Envoy proxy or highly-optimized Rust-based actix-web gateway in front of all application services.
- **Protocol**: HTTP/2 with TLS 1.3 enforced.
- **Data format**: JSON strictly matching RFC-8259 schemas.
- **Critical Endpoints to Expose**:
  - \`POST /v2/auth/token\` - Exposes access tokens. Intended for federated clients.
  - \`GET /v2/gateway/health\` - Returning memory/CPU usage, redis replication lags, and active sockets count.
  - \`GET /v2/gateway/routes\` - Admin-only dynamically refreshed route mapping dictionary.

## 3. Core Capabilities
### Capability A: JWT validation at proxy edge
- **Requirement**: Extract Bearer tokens from authorization headers and validate signatures using custom RSA keys fetched from the centralized Auth0 server.
- **Latency constraint**: JWT evaluation must not add more than 3ms overhead to standard routing.
- **Fallback**: Gracefully return \`401 Unauthorized\` with RFC-7807 compliant error responses.

### Capability B: Redis-driven Dynamic Rate Limiting
- **Requirement**: Rate limit calls based on API client IDs. Maintain a sliding-window counter inside high-availability Redis clusters.
- **Config**: Tier-1 clients get 10K RPM, Tier-2 clients get 1K RPM, Anonymous requests get capped at 60 requests/minute.
- **Failure pattern**: When limits are exceeded, set status \`429 Too Many Requests\` and pass header \`Retry-After: <delta-seconds>\`.

### Capability C: Web Dashboards (UI)
- **Requirement**: Build a secure single-page React app with Tailwind CSS displaying real-time metrics, active blocks, and throughput curves.
- **Visual Style**: Clean dark slate panels with high-contrast indicator dots.

## 4. Acceptance Criteria
1. Gateway successfully intercepts all traffic and forwards authenticated requests to downstream services.
2. Under peak load simulator tests (20K users/min), gateway latency remains stable under 4.5ms.
3. Attempting to pass expired, malformed, or unsigned JWT credentials reliably triggers an HTTP 401 error.
4. Active request counts, active blocklists, and redis ping metrics load smoothly in the web console within 400ms.`
  },
  {
    id: "page-102",
    title: "MED-42: Medical Care Reminders & Patient Portal Portal",
    spaceKey: "HLTH",
    updatedAt: "2026-06-06T09:12:35Z",
    content: `# Product Specification: Patient Medication Reminders & Daily Compliance Logs

## 1. Product Brief & Goal
Patients with chronic illnesses require high-accuracy medication scheduling. This feature provides push notifications, automated reminders, and interactive diagnostic compliance calendars to increase daily adherence rates from 62% to 95%.

## 2. Core Epics & Requirements
- **Epic 1: Patient Dose Scheduler Engine**: Users add medications, set dosages (e.g., "Take 2 pills twice daily at 8AM and 8PM"), and configure dynamic snoozing.
- **Epic 2: Live Notification & Sync**: Send native cross-platform push notifications using Firebase Cloud Messaging. If a user does not mark compliance within 30 minutes, send a backup SMS or email alert.
- **Epic 3: Doctor Compliance Dashboard**: Secure portal where registered physicians can review patients' historical drug logs, export weekly compliance matrices as Excel/PDF tables, and edit prescribing doses.

## 3. Data Schema & Models
### Patient Schedule:
- \`schedule_id\`: UUID
- \`patient_id\`: UUID
- \`drug_name\`: String (encrypted)
- \`dosage\`: String
- \`status\`: Active/Paused
- \`timestamps\`: Array of local time strings (e.g. \`["08:00", "20:00"]\`)

## 4. Compliance & Privacy Boundaries
- **HIPAA Compliance is fully mandatory.**
- No drug names or patient identifiers are allowed in raw logging lines or raw push notification payload text. Use masked titles like "Medication due: Time for your morning treatment!".
- All database records detailing drug logs MUST be encrypted at rest utilizing AES-256 GCM.

## 5. Acceptance Criteria
1. Patients receive a local notification on their devices exactly at the prescribed medication time (+/- 10s jitter).
2. Users can log adherence with a single click from the notification action button.
3. Physician reports render accurately in less than 2 seconds, displaying compliance averages, missed cycles, and timeline graphs.`
  },
  {
    id: "page-103",
    title: "CO-19: Smart Checkout & One-Step Cart Checkout Automation",
    spaceKey: "CART",
    updatedAt: "2026-06-07T02:05:12Z",
    content: `# Agile Spec: One-Step Checkout Optimization

## 1. Problem Statement
Our multi-step shopping checkout flow currently suffers a 42.6% abandonment rate on mobile. By consolidating delivery details, shipping methods, payment summaries, and coupon applications into a single, high-performance web dashboard list, we expect to recover $1.8M in lost monthly revenue.

## 2. Core Interfaces & Actions
- **User Interface**: Split-screen modular layout consisting of address auto-complete block (Left), shipping speed options list (Middle), and secure Stripe checkout widget (Right).
- **Core Action Flows**:
  1. Customer inputs partial address -> validate and auto-complete instantly via Google Address Validation plugin.
  2. Select delivery speed (Express, Standard, Overnight) -> dynamically updates shipping fee lines without reloading the page.
  3. Enter coupon code -> async validation of discount eligibility against live promo service.
  4. Submit order -> triggers backend inventory reserve locks and processes the authorization via Stripe.

## 3. Performance & Design Targets
- Modern, clean, warm-colored dashboard.
- Interface must load in under 600ms on 4G cellular connections.
- Form fields must support dynamic error validation overlays (e.g. invalid zip code, expired card).

## 4. Verification Framework
- Checkout success rates must be instrumented using Mixpanel track calls.
- Run continuous automated synthetic Selenium test flows every 1 hour to test checkout reliability.`
  }
];

export const INITIAL_MOCK_TASKS: JiraIssue[] = [
  {
    id: "task-0",
    title: "SEC-1 Epic: Microservices Secure Gateway Infrastructure Core",
    description: "Centrally organizes and oversees all gateway security and high-throughput proxy upgrades as specified in SF-08.",
    type: JiraIssueType.EPIC,
    priority: JiraPriority.HIGHEST,
    status: JiraStatus.IN_PROGRESS,
    points: 13,
    department: Department.PRODUCT,
    dependencies: []
  },
  {
    id: "task-1",
    title: "[Backend] Design REST Authentication Token Schema and JWT Middleware",
    description: "Write JWT parsing mechanisms, signature validations, and local verification caches inside the gateway interceptor.",
    type: JiraIssueType.STORY,
    priority: JiraPriority.HIGH,
    status: JiraStatus.DONE,
    points: 5,
    department: Department.BACKEND,
    parentKey: "task-0",
    dependencies: []
  },
  {
    id: "task-2",
    title: "[Backend] Set Up sliding-window Redis rate limiter connection and script",
    description: "Establish Redis connection pool. Write Lua scripts tracking customer limits and returning remaining volume counts.",
    type: JiraIssueType.STORY,
    priority: JiraPriority.HIGH,
    status: JiraStatus.IN_PROGRESS,
    points: 5,
    department: Department.BACKEND,
    parentKey: "task-0",
    dependencies: ["task-1"]
  },
  {
    id: "task-3",
    title: "[Frontend] Build gateway real-time telemetry dashboard in React",
    description: "Design secure administrator layout tracking redis lags, socket quantities, and rate failures with motion animations.",
    type: JiraIssueType.STORY,
    priority: JiraPriority.MEDIUM,
    status: JiraStatus.TO_DO,
    points: 8,
    department: Department.FRONTEND,
    parentKey: "task-0",
    dependencies: ["task-2"]
  },
  {
    id: "task-4",
    title: "[Design] Wireframe UI/UX layouts for active block lists and system indicators",
    description: "Create visual layout components for logs, alert statuses, active rate limit bans, and clean dashboard graphs.",
    type: JiraIssueType.STORY,
    priority: JiraPriority.LOW,
    status: JiraStatus.DONE,
    points: 3,
    department: Department.DESIGN,
    parentKey: "task-0",
    dependencies: []
  },
  {
    id: "task-5",
    title: "[QA] Perform end-to-end performance latency loading tests on API paths",
    description: "Build mock API runner loading proxy up to 25K requests per sec. Verify response metrics comply with < 4.5ms SLAs.",
    type: JiraIssueType.TASK,
    priority: JiraPriority.HIGH,
    status: JiraStatus.TO_DO,
    points: 3,
    department: Department.QA,
    parentKey: "task-0",
    dependencies: ["task-2"]
  }
];
