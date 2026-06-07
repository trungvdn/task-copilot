# -*- coding: utf-8 -*-
"""
Python Backend implementation for the AI Task Agent for Confluence & Jira.
Requires: fastapi, uvicorn, requests, google-genai, pydantic, python-dotenv
"""

import os
import base64
import random
import string
from typing import List, Optional, Any, Dict
import uvicorn
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import requests

# Load env variables from .env if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

app = FastAPI(title="AI Task Agent Backend (Python)")

# Enable CORS for local cross-origin development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- lazy initialization of Gemini Client ---
_gemini_client = None

def get_gemini_client():
    global _gemini_client
    if _gemini_client is None:
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise HTTPException(
                status_code=500,
                detail="GEMINI_API_KEY environment variable is not configured. Please set the environment variable to enable task generation."
            )
        try:
            from google import genai
            # Initialize using the modern python SDK
            _gemini_client = genai.Client(api_key=api_key)
        except ImportError:
            raise HTTPException(
                status_code=500,
                detail="The 'google-genai' python library is not installed. Run 'pip install google-genai'."
            )
    return _gemini_client


# --- Pydantic Schemas for Body Validation ---

class PersonaConfig(BaseModel):
    style: Optional[str] = "Agile Scrum Master"
    depth: Optional[str] = "high"
    includeSubtasks: Optional[bool] = True
    philosophy: Optional[str] = "Maximize deliverable quality, clean code structures, and detailed acceptance criteria in markdown."


class BreakdownRequest(BaseModel):
    content: str
    title: Optional[str] = "Feature Specification"
    persona: Optional[PersonaConfig] = None


class AtlassianConfig(BaseModel):
    baseUrl: str
    email: str
    apiToken: str
    projectKey: Optional[str] = None


class FetchPageRequest(BaseModel):
    config: AtlassianConfig
    pageId: str


class JiraIssueInput(BaseModel):
    id: str
    title: str
    description: str
    type: str
    priority: str
    points: int
    department: str
    dependencies: List[str] = []
    parentKey: Optional[str] = None


class CreateTasksRequest(BaseModel):
    config: AtlassianConfig
    issues: List[JiraIssueInput]


# --- Route Handlers ---

@app.post("/api/agent/breakdown")
async def break_down_spec(payload: BreakdownRequest):
    """
    Accepts Confluence page spec and returns a clean, structured JSON of Jira issues.
    Matches the original typescript prompt, persona tuning, schema constraints, and self-healing.
    """
    if not payload.content.strip():
        raise HTTPException(status_code=400, detail="Specification content is required.")
        
    client = get_gemini_client()
    persona = payload.persona or PersonaConfig()
    
    system_instruction = (
        "You are an elite Agile Project Manager and Technical Architect.\n"
        "Your job is to read feature plans or technical specifications, analyze their scope, and break them down into highly detailed, clean, and production-ready Jira tickets.\n\n"
        "ADHERE STRICTLY to These Agent Rules:\n"
        "- Establish a clear hierarchy: Create 1 or 2 Epics representing key modules, stories/tasks linked to those epics (using their corresponding target 'id' as parentKey), and sub-tasks for detailed stories.\n"
        "- Specify dependencies cleanly: For example, an API endpoint (Backend Task) must be done before a UX integration (Frontend Task) starts. Specify other task 'id' values in 'dependencies'.\n"
        "- Keep point estimates realistic: Use Fibonacci scale values (1, 2, 3, 5, 8, 13) depending on complexity.\n"
        "- Select departments accurately: Choose from 'Product', 'Design', 'Frontend', 'Backend', 'QA', or 'DevOps'.\n\n"
        f"Apply this requested Agent Persona Style configuration:\n"
        f"- Style philosophy & detail levels: {persona.style or 'Agile Scrum'} Style.\n"
        f"- Depth of detail: {persona.depth or 'high'} detail.\n"
        f"- Create sub-tasks for stories: {'Yes, break down stories into sub-tasks' if persona.includeSubtasks else 'No sub-tasks needed'}.\n"
        f"- Philosophy context: {persona.philosophy or 'Maximize deliverable quality, clean code structures, and detailed acceptance criteria in markdown.'}\n"
    )

    prompt = (
        f'Please analyze the following specification titled "{payload.title or "Feature Specification"}" and output the structured task backlog list.\n\n'
        "Confluence Specification:\n"
        '"""\n'
        f"{payload.content}\n"
        '"""'
    )

    try:
        from google.genai import types
        
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "id": types.Schema(
                                type=types.Type.STRING, 
                                description="Unique persistent tracking UI ID, like 'task-1', 'task-2' etc."
                            ),
                            "title": types.Schema(
                                type=types.Type.STRING,
                                description="Professional, actionable Jira summary title (e.g., '[Backend] Design Authentication Schema')."
                            ),
                            "description": types.Schema(
                                type=types.Type.STRING,
                                description="Extremely detailed description in Markdown layout. Include section headers for 'User Story', 'Technical Spec', and 'Acceptance Criteria'."
                            ),
                            "type": types.Schema(
                                type=types.Type.STRING,
                                description="Type of Jira ticket: 'Epic', 'Story', 'Task', 'Bug', 'Sub-task'"
                            ),
                            "priority": types.Schema(
                                type=types.Type.STRING,
                                description="Severity/Priority: 'Lowest', 'Low', 'Medium', 'High', 'Highest'"
                            ),
                            "points": types.Schema(
                                type=types.Type.INTEGER,
                                description="Scrum story point estimate: 1, 2, 3, 5, 8, or 13"
                            ),
                            "department": types.Schema(
                                type=types.Type.STRING,
                                description="Workstream department: 'Product', 'Design', 'Frontend', 'Backend', 'QA', 'DevOps'"
                            ),
                            "dependencies": types.Schema(
                                type=types.Type.ARRAY,
                                items=types.Schema(type=types.Type.STRING),
                                description="Other 'id' values from this list that this issue depends on."
                            ),
                            "parentKey": types.Schema(
                                type=types.Type.STRING,
                                description="The 'id' of the parent Epic/Story for hierarchy linkage."
                            )
                        },
                        required=["id", "title", "description", "type", "priority", "points", "department", "dependencies"]
                    )
                )
            )
        )

        import json
        json_text = response.text or "[]"
        raw_issues = json.loads(json_text.strip())

        allowed_types = ["Epic", "Story", "Task", "Bug", "Sub-task"]
        allowed_priorities = ["Lowest", "Low", "Medium", "High", "Highest"]
        allowed_departments = ["Product", "Design", "Frontend", "Backend", "QA", "DevOps"]

        processed_issues = []
        for issue in (raw_issues if isinstance(raw_issues, list) else []):
            raw_type = str(issue.get("type", "")).lower()
            
            # Map types
            type_val = "Story"
            for t in allowed_types:
                if t.lower() == raw_type:
                    type_val = t
                    break
            else:
                if "sub" in raw_type:
                    type_val = "Sub-task"
                elif "epic" in raw_type:
                    type_val = "Epic"
            
            # Map helper configurations
            raw_prio = str(issue.get("priority", "")).lower()
            priority_val = "Medium"
            for p in allowed_priorities:
                if p.lower() == raw_prio:
                    priority_val = p
                    break

            raw_dept = str(issue.get("department", "")).lower()
            dept_val = "Frontend"
            for d in allowed_departments:
                if d.lower() == raw_dept:
                    dept_val = d
                    break

            # Points handling
            raw_points = issue.get("points", 1)
            try:
                points_val = int(raw_points)
            except (ValueError, TypeError):
                points_val = 1

            # Generate static-safe back-reference or unique code if ID is missing
            issue_id = issue.get("id") or ("task-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=9)))

            processed_issues.append({
                "id": issue_id,
                "title": issue.get("title", "Untitled Ticket"),
                "description": issue.get("description", "No description provided."),
                "type": type_val,
                "priority": priority_val,
                "status": "To Do",
                "points": points_val,
                "department": dept_val,
                "dependencies": issue.get("dependencies") if isinstance(issue.get("dependencies"), list) else [],
                "parentKey": issue.get("parentKey")
            })

        return {"success": True, "issues": processed_issues}

    except Exception as e:
        import logging
        logging.exception("Gemini breakdown execution failed")
        raise HTTPException(status_code=500, detail=f"Failed to break down specification using AI: {str(e)}")


@app.post("/api/atlassian/fetch-page")
async def fetch_confluence_page(payload: FetchPageRequest):
    """
    Proxies Confluence Page fetching by routing with HTTP Basic Auth.
    Features self-healing with retry falling back to '?status=draft' status endpoint.
    """
    config = payload.config
    page_id_input = payload.pageId.strip()
    
    clean_url = config.baseUrl.rstrip("/")
    auth_bytes = f"{config.email}:{config.apiToken}".encode("utf-8")
    auth_string = base64.b64encode(auth_bytes).decode("utf-8")
    headers = {
        "Authorization": f"Basic {auth_string}",
        "Accept": "application/json"
    }

    is_test = page_id_input == "ping-test"
    is_draft = "draft" in page_id_input.lower()
    active_page_id = page_id_input

    if not is_test:
        import re
        draft_match = re.search(r"draftId=(\d+)", active_page_id)
        url_match = re.search(r"/pages/(\d+)", active_page_id) or re.search(r"pageId=(\d+)", active_page_id)
        
        if draft_match:
            active_page_id = draft_match.group(1)
            is_draft = True
        elif url_match:
            active_page_id = url_match.group(1)
        else:
            digits_match = re.search(r"\d+", active_page_id)
            if digits_match:
                active_page_id = digits_match.group(0)

        if not re.match(r"^\d+$", active_page_id):
            raise HTTPException(
                status_code=400,
                detail="Invalid Page ID. Please ensure your Page ID is a numeric string or a valid Confluence URL."
            )

    def build_target_url(status_query: str = None) -> str:
        if is_test:
            return f"{clean_url}/wiki/api/v2/pages?limit=1"
        url = f"{clean_url}/wiki/api/v2/pages/{active_page_id}?body-format=storage"
        if status_query:
            url += f"&status={status_query}"
        return url

    target_url = build_target_url("draft" if is_draft else None)

    try:
        res = requests.get(target_url, headers=headers, timeout=15)
        
        # Self-healing loop: retry as draft if main fetch fails and draft was not initially sought
        if not is_test and res.status_code != 200 and not is_draft:
            try:
                retry_url = build_target_url("draft")
                retry_res = requests.get(retry_url, headers=headers, timeout=15)
                if retry_res.status_code == 200:
                    res = retry_res
                    is_draft = True
            except Exception:
                pass # Fail back to original result on retry exception

        if res.status_code != 200:
            error_text = res.text
            err_msg = f"Atlassian API returned error status {res.status_code}"
            try:
                err_json = res.json()
                if "message" in err_json:
                    err_msg += f": {err_json['message']}"
            except Exception:
                pass
            return JSONResponse(
                status_code=res.status_code,
                content={"error": err_msg, "details": error_text}
            )

        data = res.json()
        
        if is_test:
            import datetime
            return {
                "success": True,
                "page": {
                    "id": "ping-test",
                    "title": "Connection Verifying Workspace",
                    "spaceKey": "TEST",
                    "content": "Successfully connected to your Atlassian Cloud Confluence service instance!",
                    "updatedAt": datetime.datetime.now().isoformat() + "Z"
                }
            }

        confluence_body = (
            data.get("body", {}).get("storage", {}).get("value") or 
            data.get("body", {}).get("view", {}).get("value") or 
            "No content found"
        )
        
        confluence_space = (
            data.get("spaceId") or 
            data.get("space", {}).get("key") or 
            data.get("space", {}).get("id") or 
            "GLOBAL"
        )

        import datetime
        updated_at = (
            data.get("version", {}).get("createdAt") or 
            data.get("lastUpdated") or 
            datetime.datetime.now().isoformat() + "Z"
        )

        return {
            "success": True,
            "page": {
                "id": data.get("id"),
                "title": data.get("title") or ("Untitled Draft" if is_draft else "Untitled Page"),
                "spaceKey": confluence_space,
                "content": confluence_body,
                "updatedAt": updated_at
            }
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch from Confluence: {str(e)}")


@app.post("/api/atlassian/create-tasks")
async def create_jira_tasks(payload: CreateTasksRequest):
    """
    Creates generated issues on Jira Cloud Workspace.
    First submits Epics, retrieves their resulting true key values,
    and references those when linking Stories, Tasks, and Sub-tasks.
    """
    config = payload.config
    issues = payload.issues

    if not config.baseUrl or not config.email or not config.apiToken or not config.projectKey:
        raise HTTPException(status_code=400, detail="Missing connection details or project configuration.")

    clean_url = config.baseUrl.rstrip("/")
    auth_bytes = f"{config.email}:{config.apiToken}".encode("utf-8")
    auth_string = base64.b64encode(auth_bytes).decode("utf-8")
    
    headers = {
        "Authorization": f"Basic {auth_string}",
        "Content-Type": "application/json",
        "Accept": "application/json"
    }

    results = []
    created_keys_map = {}

    epics = [i for i in issues if i.type == "Epic"]
    others = [i for i in issues if i.type != "Epic"]

    # Step 1: Create Epics first
    for epic in epics:
        issue_body = {
            "fields": {
                "project": {"key": config.projectKey},
                "summary": epic.title,
                "description": {
                    "type": "doc",
                    "version": 1,
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [{"type": "text", "text": epic.description}]
                        }
                    ]
                },
                "issuetype": {"name": "Epic"}
            }
        }

        try:
            res = requests.post(f"{clean_url}/rest/api/3/issue", headers=headers, json=issue_body, timeout=12)
            data = res.json()
            if res.status_code in [200, 201] and data.get("key"):
                created_key = data.get("key")
                created_keys_map[epic.id] = created_key
                results.append({
                    "id": epic.id,
                    "key": created_key,
                    "title": epic.title,
                    "success": True,
                    "message": f"Epic created successfully on Jira: {created_key}"
                })
            else:
                err_msg = ", ".join(data.get("errorMessages", [])) if isinstance(data.get("errorMessages"), list) else ""
                if data.get("errors") and isinstance(data.get("errors"), dict):
                    field_errors = "; ".join(f"{k}: {v}" for k, v in data.get("errors").items())
                    err_msg = f"{err_msg} ({field_errors})" if err_msg else field_errors
                
                if not err_msg:
                    err_msg = f"Failed to create Epic (Status {res.status_code})"
                
                results.append({
                    "id": epic.id,
                    "success": False,
                    "message": err_msg
                })
        except Exception as e:
            results.append({
                "id": epic.id,
                "success": False,
                "message": f"Network request failed for Epic: {str(e)}"
            })

    # Step 2: Create Stories, Tasks, Bugs, linked to parent Epic
    for task in others:
        jira_parent_key = ""
        # Match against our created map
        if task.parentKey and task.parentKey in created_keys_map:
            jira_parent_key = created_keys_map[task.parentKey]

        type_name = "Story"
        if task.type == "Bug":
            type_name = "Bug"
        elif task.type == "Sub-task":
            type_name = "Subtask"

        issue_body = {
            "fields": {
                "project": {"key": config.projectKey},
                "summary": task.title,
                "description": {
                    "type": "doc",
                    "version": 1,
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [{"type": "text", "text": task.description}]
                        }
                    ]
                },
                "issuetype": {"name": type_name}
            }
        }

        # Parent Epic Link
        if jira_parent_key:
            issue_body["fields"]["parent"] = {"key": jira_parent_key}

        try:
            res = requests.post(f"{clean_url}/rest/api/3/issue", headers=headers, json=issue_body, timeout=12)
            data = res.json()
            if res.status_code in [200, 201] and data.get("key"):
                created_key = data.get("key")
                created_keys_map[task.id] = created_key
                results.append({
                    "id": task.id,
                    "key": created_key,
                    "title": task.title,
                    "success": True,
                    "parentKey": jira_parent_key,
                    "message": f"Jira Issue {created_key} ({task.type}) created and linked successfully."
                })
            else:
                err_msg = ", ".join(data.get("errorMessages", [])) if isinstance(data.get("errorMessages"), list) else ""
                if data.get("errors") and isinstance(data.get("errors"), dict):
                    field_errors = "; ".join(f"{k}: {v}" for k, v in data.get("errors").items())
                    err_msg = f"{err_msg} ({field_errors})" if err_msg else field_errors
                
                if not err_msg:
                    err_msg = f"Failed to create issue (Status {res.status_code})"
                
                results.append({
                    "id": task.id,
                    "success": False,
                    "message": err_msg
                })
        except Exception as e:
            results.append({
                "id": task.id,
                "success": False,
                "message": f"Network request failed for Issue: {str(e)}"
            })

    return {"success": True, "results": results, "createdKeysMap": created_keys_map}


# Serve React index in production built output if present
dist_dir = os.path.join(os.getcwd(), "dist")
if os.path.exists(dist_dir):
    app.mount("/", StaticFiles(directory=dist_dir, html=True), name="static")
    
    @app.exception_handler(404)
    async def not_found_handler(request: Request, exc: Exception):
        index_file = os.path.join(dist_dir, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
        return JSONResponse(status_code=404, content={"message": "Not Found"})


if __name__ == "__main__":
    # Start server locally
    port = int(os.environ.get("PORT", 3000))
    print(f"Starting Python server on http://0.0.0.0:{port}")
    uvicorn.run(app, host="0.0.0.0", port=port)
