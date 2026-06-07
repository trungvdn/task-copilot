# Architecture & Components Documentation: AI Task Agent for Confluence & Jira

> **Note**: This project was initialized from [Google AI Studio](https://ai.google.dev/)

This document provides a highly detailed, comprehensive architectural breakdown and component analysis of the **AI Task Agent for Confluence & Jira** application. It serves as an engineering manual describing how user requests are ingested, how the underlying LLM agent decomposes specifications, and how the state transitions undergo live sandbox simulation.

---

## 1. System Overview & Ingestion Flow

The application is a full-stack Scrum auxiliary ecosystem (React/TypeScript single-page application hosted over a Python FastAPI backend server) designed to bridge the gap between product documentation (Confluence) and execution boards (Jira). 

```
                                      ┌───────────────┐
                                      │  User Browser │
                                      └───────┬───────┘
                                              │ 
                       1. Paste Spec / Config │ 2. Request AI Breakdown
                                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            Python FastAPI Server                            │
│                                                                             │
│  ┌───────────────────────┐   ┌───────────────────────┐   ┌───────────────┐  │
│  │  Confluence Fetcher   │   │ Gemini Parse Gateway  │   │ Jira Sync API │  │
│  │  /api/atlassian/      │   │  /api/agent/breakdown │   │  (Upcoming)   │  │
│  │   fetch-page          │   ├───────────────────────┤   └───────────────┘  │
│  └───────────┬───────────┘   │  - Configures Persona │                      │
│              │               │  - Structured JSON    │                      │
│              ▼               │  - Self-healing Types │                      │
│    ┌──────────────────┐      └───────────┬───────────┘                      │
│    │ Atlassian Cloud  │                  │  3. Formats Output Schema        │
│    │  (Confluence API)│                  ▼                                  │
│    └──────────────────┘          ┌───────────────┐                          │
│                                  │ Google Gemini │                          │
│                                  │  (3.5-Flash)  │                          │
│                                  └───────────────┘                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

The data flow proceeds as follows:
1. **Targeting**: The user identifies a specific document using a raw Atlassian URL, a Page ID, or a Draft identifier.
2. **Retrieval**: The FastAPI proxy connects to the Atlassian Cloud REST API using the user's Basic Authentication (Base64 email + Atlassian API Token). It features a robust self-healing fallback mechanism that automatically falls back to `draft` version endpoints if the default published queries return not-found errors.
3. **Decomposition**: The raw spec is bound together with the selected Scrum Master custom Persona (Agile Philosophy, detail levels, subtask rules, assign formats) and transmitted to the Python backend.
4. **Structured Reasoning**: The server calls the modern `@google/genai` Python client executing on **Gemini 3.5 Flash** with precise system instructions and an explicit output schema.
5. **Sanitization**: The outcome is validated on the backend before return, asserting valid ticket structures (mapped to Epics, Stories, and Subtasks), point values, and correct department assignments.
6. **Delivery**: The resulting collection is loaded into the interactive React Kanban Backlog and can undergo continuous status changes and sprint day-by-day velocity simulation.

---

## 2. Front-End UI Architecture

The React front-end utilizes a tabbed interface splitting the workflow into three primary stages. It is completely styled via Tailwind CSS, using **Lucide React** for consistent, modern iconography, and React state preservation in standard `localStorage`.

### A. Root State Orchestration (`src/App.tsx`)
At the core of the client lies a centralized React state configuration. It handles:
- **`activeTab`**: Routes the user between `"workspace"` (discovery & config), `"backlog"` (interactive Scrum board), and `"simulation"` (live sprint execution).
- **`selectedPage`**: Holds the current specification context (pre-loaded with a comprehensive set of default specs or updated via active Atlassian fetching).
- **`issues`**: The list of generated Jira issues (persisted across browser reloads inside standard client-side `localStorage`).
- **`persona`**: Structuring rules passed to Gemini during ticket extraction.
- **`logs`**: Background telemetry and agent simulation log statements.

### B. Workspace Setup Components
- **Atlassian Configurator (`src/components/AtlassianConfig.tsx`)**
  Input fields for Host Base URL, Email, API Token, and Target Project Keys. Contains an inline asynchronous connection test button that performs a non-destructive `ping-test` call through the fetch proxy to verify host credentials before locking settings.
- **Persona Settings Panel (`src/components/PersonaSettings.tsx`)**
  Enables fine-tuning of the decomposition style. It updates the agent role configuration across four structural styles:
  1. *Agile Scrum Master*: Standard functional decomposition with acceptance criteria and Fibonacci points.
  2. *Lead System Architect*: Heavy structural detail concentrating on API schema design and backend database setups.
  3. *MVP Product Owner*: Tailored for high-impact release plans and lean MVP launches.
  4. *Platform Architect*: Emphasizes containerization, event queues, independently deployable microservices, and message formats.
- **Specification Selector (`src/components/SpecSelector.tsx`)**
  A split-screen workspace interface containing a sidebar listing preloaded specifications (e.g. *Secure Microservices Core Gateway Upgrade*, *Core Authentication Engine Sync*, *Real-time Analytics Dashboard Module*, *Advanced Payment Processor Integration*) and an interactive live editor. It is connected to the real-time Confluence fetcher so engineers can paste arbitrary live Confluence document paths to override sample specifications on the fly.

### C. The Task Board (`src/components/TaskBoard.tsx`)
A high-fidelity Kanban Board and detailed List visualization tailored for agile tracking.
- **Interactive Board Columns**: Divides tasks into standard Scrum status swims: `To Do` ➔ `In Progress` ➔ `In Review/QA` ➔ `Done`.
- **Filters**: Houses responsive text searches and instant workstream department filters (e.g., Product, Design, Frontend, Backend, QA, DevOps).
- **Visual Micro-indicators**: Highlights hierarchical details directly on the tickets:
  - Custom SVG/CSS priority badges (e.g., Highest, High, Medium, Low).
  - Department tags (e.g., Backend, Frontend, DevOps) for rapid visual sorting.
  - Interactive status-editing popovers and inline story point updates.
  - Comprehensive ticket details draw-outs showing Markdown acceptance criteria and interactive parent-epic dependencies.

### D. Agent Progress Sync & Simulator (`src/components/AgentProgressSync.tsx`)
Stands up a fully interactive, automated sprint telemetry console:
- **Simulation Playback Controls**: Incorporates play/pause, step-forward, and velocity modifiers mimicking a multi-member engineering squad driving a 10-day sprint cycle.
- **Automated Scrum Coordinator**: In sequential steps, it programmatically scans the dependency trees of pending tickets, guarantees parent Epics/tasks are completed before unlocking child/dependent items, moves free tickets into `In Progress`, progresses mature tasks to `QA`, and closes QA issues.
- **Interactive Burndown Graph**: Leverages responsive mathematical rendering to project an Ideal Burndown line versus the simulated Actual Burndown velocity.
- **Gemini Performance Analysis Reporter**: Connects with Gemini to read remaining tickets and the step-by-step sprint logs to generate an authoritative "Sprint Completion & Recommendation Report." The report provides bottleneck diagnostics, velocity insights, and technical advice formatted beautifully in clean markdown.

---

## 3. Server-Side Integration & APIs

The Python FastAPI backend (with fallback support for Node.js Express) handles all network serialization and manages API credentials securely.

### `/api/atlassian/fetch-page` (Confluence Proxy Gateway)
- **Role**: Safely bypasses CORS issues when fetching data from private Confluence environments.
- **Operation**:
  - Receives the target URL/ID and parses the input using regular expressions in Python.
  - Matches numeric sequences (`/pages/(\d+)` or `pageId=(\d+)`) to extract exact Confluence document nodes.
  - Supports draft URLs containing `draftId=(\d+)` coordinates.
  - Performs network requests using HTTP Basic Access Authentication in the Python `requests` library:
    ```python
    headers = {"Authorization": f"Basic {auth_string}"}
    ```
  - **Self-Healing Loop**: If fetching the published page returns a failure, it automatically switches endpoints and retries using `?status=draft` to fetch unfinished pages seamlessly.

### `/api/agent/breakdown` (Gemini Decomposition Controller)
- **Role**: The core pipeline matching the product specifications to structured Jira cards.
- **Operation**:
  - Pulls the spec content, title, and selected target Scrum persona guidelines.
  - Initializes the modern **`google-genai`** Python SDK client (`client = genai.Client(api_key=api_key)`) using the server's private `GEMINI_API_KEY`.
  - Injects a highly authoritative Agile system persona with explicit instructions for Fibonacci distribution, Epic hierarchy alignment, and structural flow.
  - Constraints output format via Gemini's `config.responseSchema` using `types.Schema(type=types.Type.ARRAY, items=...)` with a matching structured JSON schema mapping types, unique persistent tracking IDs, detailed Markdown user stories, and acceptance layouts.
  - **Sanitization Pipeline**: Translates raw JSON arrays into fully uniform ticket representations, defaulting unspecified items, mapping partial categories to valid Agile states, and guaranteeing robust type safety to exclude parsing faults on the client.

### `/api/agent/report` (Sprint Summary Engine)
- **Role**: Feeds historical sprint simulation step logs to Gemini and returns analysis reports.
- **Operation**:
  - Packs current issue lists, story point completions, day numbers, and live event logs.
  - Prompts Gemini to analyze the sprint velocity, identify resource bottlenecks, and suggest next-step improvements based on the Scrum philosophy.
  - Safely streams/returns clean markdown payloads.

---

## 4. Development & Environment Configuration

To transition from the cloud sandbox into a local production or development environment, configure the following settings:

### Web Host Configuration
All network endpoints are run through the single externally-exposed port `3000`. In development, you will typically run the Vite frontend and backend servers.

---

### Option A: Python (FastAPI) Backend (Primary)

The primary and recommended backend is in `server.py`, using **FastAPI** and the official **`google-genai`** Python SDK library.

1. **Requirements**: Make sure you have python (3.9+) installed, then install dependencies:
   ```bash
   pip install fastapi uvicorn requests google-genai python-dotenv
   ```
2. **Environment Variables**: Create a `.env` file at the root:
   ```env
   # .env
   GEMINI_API_KEY=your-gemini-api-key-here
   ```
3. **Frontend Compilation**: Build the React static frontend so Python can serve it from the `/raw` or `dist/` static mounts:
   ```bash
   npm install
   npm run build
   ```
4. **Execution Modes**:
   - **Standalone/Production Mode**: Solitarily serves pre-built React static files from `dist/`:
     ```bash
     python server.py
     ```
   - **Independent Dev Mode** (FastAPI runs backend API on `localhost:3000`, while Vite handles live hot module reloading):
     1. In one terminal, boot the FastAPI backend:
        ```bash
        PORT=3000 python server.py
        ```
     2. In a separate terminal, start Vite for hot-reloading client development:
        ```bash
        npm run dev
        ```

---

### Option B: Standard Node.js / Express Backend (Alternative)

For developers preferring a unified single-port JavaScript development ecosystem, you can utilize the NodeJS Express backend in `server.ts`.

1. **Repository Setup**: Clone and navigate into your extracted workspace.
   ```bash
   npm install
   ```
2. **Environment Variables**: Create a `.env` file at the root using the following keys:
   ```env
   # .env
   GEMINI_API_KEY=your-gemini-api-key-here
   NODE_ENV=development
   ```
3. **Execution**:
   ```bash
   # Start local Express + Vite dev server
   npm run dev
   ```
4. **Production Build**:
   ```bash
   # Compile both React bundle and backend Express TypeScript
   npm run build
   # Run production build
   npm run start
   ```

---

*This document is generated by the AI Coding Agent to aid engineers in onboarding, local adjustments, or production deployments. For further help, inspect the active source controllers inside `server.py`, `server.ts`, and `src/App.tsx`.*
