/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import dotenv from "dotenv";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialize Gemini client
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not configured. Please set the Gemini key in Settings > Secrets to enable task generation.");
    }
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return geminiClient;
}

// REST Api: Break down Confluence specification to Jira issues
app.post("/api/agent/breakdown", async (req, res) => {
  try {
    const { content, title, persona } = req.body;
    if (!content) {
      return res.status(400).json({ error: "Specification content is required." });
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are an elite Agile Project Manager and Technical Architect.
Your job is to read feature plans or technical specifications, analyze their scope, and break them down into highly detailed, clean, and production-ready Jira tickets.

ADHERE STRICTLY to These Agent Rules:
- Establish a clear hierarchy: Create 1 or 2 Epics representing key modules, stories/tasks linked to those epics (using their corresponding target 'id' as parentKey), and sub-tasks for detailed stories.
- Specify dependencies cleanly: For example, an API endpoint (Backend Task) must be done before a UX integration (Frontend Task) starts. Specify other task 'id' values in 'dependencies'.
- Keep point estimates realistic: Use Fibonacci scale values (1, 2, 3, 5, 8, 13) depending on complexity.
- Select departments accurately: Choose from 'Product', 'Design', 'Frontend', 'Backend', 'QA', or 'DevOps'.

Apply this requested Agent Persona Style configuration:
- Style philosophy & detail levels: ${persona?.style || "Agile Scrum"} Style.
- Depth of detail: ${persona?.depth || "high"} detail.
- Create sub-tasks for stories: ${persona?.includeSubtasks ? "Yes, break down stories into sub-tasks" : "No sub-tasks needed"}.
- Philosophy context: ${persona?.philosophy || "Maximize deliverable quality, clean code structures, and detailed acceptance criteria in markdown."}
`;

    const prompt = `Please analyze the following specification titled "${title || "Feature Specification"}" and output the structured task backlog list.

Confluence Specification:
"""
${content}
"""`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: {
                type: Type.STRING,
                description: "Unique persistent tracking UI ID, like 'task-1', 'task-2' etc."
              },
              title: {
                type: Type.STRING,
                description: "Professional, actionable Jira summary title (e.g., '[Backend] Design Authentication Schema')."
              },
              description: {
                type: Type.STRING,
                description: "Extremely detailed description in Markdown layout. Include section headers for 'User Story', 'Technical Spec', and 'Acceptance Criteria'."
              },
              type: {
                type: Type.STRING,
                description: "Type of Jira ticket: 'Epic', 'Story', 'Task', 'Bug', 'Sub-task'"
              },
              priority: {
                type: Type.STRING,
                description: "Severity/Priority: 'Lowest', 'Low', 'Medium', 'High', 'Highest'"
              },
              points: {
                type: Type.INTEGER,
                description: "Scrum story point estimate: 1, 2, 3, 5, 8, or 13"
              },
              department: {
                type: Type.STRING,
                description: "Workstream department: 'Product', 'Design', 'Frontend', 'Backend', 'QA', 'DevOps'"
              },
              dependencies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Other 'id' values from this list that this issue depends on."
              },
              parentKey: {
                type: Type.STRING,
                description: "The 'id' of the parent Epic/Story for hierarchy linkage."
              }
            },
            required: ["id", "title", "description", "type", "priority", "points", "department", "dependencies"]
          }
        }
      }
    });

    const jsonText = response.text || "[]";
    const rawIssues = JSON.parse(jsonText.trim());

    const allowedTypes = ["Epic", "Story", "Task", "Bug", "Sub-task"];
    const allowedPriorities = ["Lowest", "Low", "Medium", "High", "Highest"];
    const allowedDepartments = ["Product", "Design", "Frontend", "Backend", "QA", "DevOps"];

    const issues = (Array.isArray(rawIssues) ? rawIssues : []).map((issue: any) => {
      let typeVal = allowedTypes.find(a => a.toLowerCase() === String(issue.type || "").toLowerCase());
      if (!typeVal) {
        if (String(issue.type || "").toLowerCase().includes("sub")) {
          typeVal = "Sub-task";
        } else if (String(issue.type || "").toLowerCase().includes("epic")) {
          typeVal = "Epic";
        } else {
          typeVal = "Story";
        }
      }

      const priorityVal = allowedPriorities.find(a => a.toLowerCase() === String(issue.priority || "").toLowerCase()) || "Medium";
      const deptVal = allowedDepartments.find(a => a.toLowerCase() === String(issue.department || "").toLowerCase()) || "Frontend";

      return {
        id: issue.id || `task-${Math.random().toString(36).substr(2, 9)}`,
        title: issue.title || "Untitled Ticket",
        description: issue.description || "No description provided.",
        type: typeVal,
        priority: priorityVal,
        status: issue.status || "To Do",
        points: typeof issue.points === "number" ? issue.points : (Number(issue.points) || 1),
        department: deptVal,
        dependencies: Array.isArray(issue.dependencies) ? issue.dependencies : [],
        parentKey: issue.parentKey || undefined
      };
    });

    return res.json({ success: true, issues });
  } catch (error: any) {
    console.error("Gemini breakdown error:", error);
    return res.status(500).json({ error: error.message || "Failed to break down specification using AI." });
  }
});

// Proxy Confluence fetch page (bypasses CORS in preview)
app.post("/api/atlassian/fetch-page", async (req, res) => {
  try {
    const { config, pageId } = req.body;
    if (!config || !config.baseUrl || !config.email || !config.apiToken || !pageId) {
      return res.status(400).json({ error: "Missing connection configuration or Page ID." });
    }

    // Prepare credentials for Basic Auth
    const authString = Buffer.from(`${config.email}:${config.apiToken}`).toString("base64");
    const cleanUrl = config.baseUrl.replace(/\/$/, "");

    let activePageId = pageId.trim();
    const isTest = activePageId === "ping-test";
    let isDraft = activePageId.toLowerCase().includes("draft");

    if (!isTest) {
      // Try to extract numeric ID or draft ID from Confluence web URL if pasted
      const draftMatch = activePageId.match(/draftId=(\d+)/);
      const urlMatch = activePageId.match(/\/pages\/(\d+)/) || activePageId.match(/pageId=(\d+)/);
      if (draftMatch) {
        activePageId = draftMatch[1];
        isDraft = true;
      } else if (urlMatch) {
        activePageId = urlMatch[1];
      } else {
        // Fallback: extract the first sequence of numbers found
        const digitsMatch = activePageId.match(/\d+/);
        if (digitsMatch) {
          activePageId = digitsMatch[0];
        }
      }

      // If we still don't have a valid digit ID, error out cleanly
      if (!/^\d+$/.test(activePageId)) {
        return res.status(400).json({
          error: "Invalid Page ID. Please ensure your Page ID is a numeric string or a valid Confluence URL."
        });
      }
    }

    const buildTargetUrl = (status?: string) => {
      if (isTest) {
        return `${cleanUrl}/wiki/api/v2/pages?limit=1`;
      }
      let url = `${cleanUrl}/wiki/api/v2/pages/${activePageId}?body-format=storage`;
      if (status) {
        url += `&status=${status}`;
      }
      return url;
    };

    // If testing connection, use the list-pages route with limit=1 to safely verify credentials
    let targetUrl = buildTargetUrl(isDraft ? "draft" : undefined);

    let apiRes = await fetch(targetUrl, {
      method: "GET",
      headers: {
        "Authorization": `Basic ${authString}`,
        "Accept": "application/json"
      }
    });

    // Self-healing fallback: If fetching default (current) status fails, and we didn't specify draft yet, retry as draft status!
    if (!isTest && !apiRes.ok && !isDraft) {
      const retryUrl = buildTargetUrl("draft");
      try {
        const retryRes = await fetch(retryUrl, {
          method: "GET",
          headers: {
            "Authorization": `Basic ${authString}`,
            "Accept": "application/json"
          }
        });
        if (retryRes.ok) {
          apiRes = retryRes;
          isDraft = true;
        }
      } catch (_) {
        // Fall back to original error if retry request crashes
      }
    }

    if (!apiRes.ok) {
      const errorText = await apiRes.text();
      let errorMsg = `Atlassian API returned error status ${apiRes.status}`;
      try {
        const errorJson = JSON.parse(errorText);
        if (errorJson.message) {
          errorMsg += `: ${errorJson.message}`;
        }
      } catch (_) {}
      
      return res.status(apiRes.status).json({
        error: errorMsg,
        details: errorText
      });
    }

    const data: any = await apiRes.json();

    if (isTest) {
      return res.json({
        success: true,
        page: {
          id: "ping-test",
          title: "Connection Verifying Workspace",
          spaceKey: "TEST",
          content: "Successfully connected to your Atlassian Cloud Confluence service instance!",
          updatedAt: new Date().toISOString()
        }
      });
    }

    return res.json({
      success: true,
      page: {
        id: data.id,
        title: data.title || (isDraft ? "Untitled Draft" : "Untitled Page"),
        spaceKey: data.spaceId || data.space?.key || data.space?.id || "GLOBAL",
        content: data.body?.storage?.value || data.body?.view?.value || "No content found",
        updatedAt: data.version?.createdAt || data.lastUpdated || new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error("Atlassian fetch error:", error);
    return res.status(500).json({ error: error.message || "Failed to fetch from Confluence." });
  }
});

// Proxy Create Task on Jira
app.post("/api/atlassian/create-tasks", async (req, res) => {
  try {
    const { config, issues } = req.body;
    if (!config || !config.baseUrl || !config.email || !config.apiToken || !config.projectKey) {
      return res.status(400).json({ error: "Missing connection details or project configuration." });
    }
    if (!issues || !Array.isArray(issues)) {
      return res.status(400).json({ error: "Issues are missing or invalid." });
    }

    const authString = Buffer.from(`${config.email}:${config.apiToken}`).toString("base64");
    const cleanUrl = config.baseUrl.replace(/\/$/, "");
    const results: any[] = [];
    
    // Step 1: Create Epics first to link stories/tasks
    const epics = issues.filter(i => i.type === "Epic");
    const others = issues.filter(i => i.type !== "Epic");

    // Helper map of Temp ID to actual Jira Ticket Key
    const createdKeysMap: { [key: string]: string } = {};

    for (const epic of epics) {
      const issueBody = {
        fields: {
          project: { key: config.projectKey },
          summary: epic.title,
          description: {
            type: "doc",
            version: 1,
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: epic.description }]
              }
            ]
          },
          issuetype: { name: "Epic" }
        }
      };

      try {
        const createRes = await fetch(`${cleanUrl}/rest/api/3/issue`, {
          method: "POST",
          headers: {
            "Authorization": `Basic ${authString}`,
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify(issueBody)
        });

        const data: any = await createRes.json();
        if (createRes.ok && data.key) {
          createdKeysMap[epic.id] = data.key;
          results.push({
            id: epic.id,
            key: data.key,
            title: epic.title,
            success: true,
            message: `Epic created successfully on Jira: ${data.key}`
          });
        } else {
          let errorMsg = data.errorMessages?.join(", ") || "";
          if (data.errors && typeof data.errors === "object") {
            const fieldErrors = Object.entries(data.errors)
              .map(([field, msg]) => `${field}: ${msg}`)
              .join("; ");
            if (fieldErrors) {
              errorMsg = errorMsg ? `${errorMsg} (${fieldErrors})` : fieldErrors;
            }
          }
          if (!errorMsg) {
            errorMsg = `Failed to create Epic (Status ${createRes.status})`;
          }

          results.push({
            id: epic.id,
            success: false,
            message: errorMsg
          });
        }
      } catch (err: any) {
        results.push({
          id: epic.id,
          success: false,
          message: err.message || "Network request failed for Epic creation"
        });
      }
    }

    // Step 2: Create Stories, Tasks, Bugs, linking to Epics
    for (const task of others) {
      // Find parent key if links to a temp Epic ID
      let jiraParentKey = "";
      if (task.parentKey && createdKeysMap[task.parentKey]) {
        jiraParentKey = createdKeysMap[task.parentKey];
      }

      // Prepare standard Jira schema. Note Jira story description uses Atlassian Document Format (ADF) for v3 API
      const typeName = task.type === "Bug" ? "Bug" : task.type === "Sub-task" ? "Subtask" : "Story";
      
      const issueBody: any = {
        fields: {
          project: { key: config.projectKey },
          summary: task.title,
          description: {
            type: "doc",
            version: 1,
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: task.description }]
              }
            ]
          },
          issuetype: { name: typeName }
        }
      };

      // Handle Parent/Epic linking (for custom standard epic links, but we can also set the parent field in Jira)
      if (jiraParentKey) {
        if (task.type === "Sub-task") {
          issueBody.fields.parent = { key: jiraParentKey };
        } else {
          // Epic-Story link for newer Jira UI
          issueBody.fields.parent = { key: jiraParentKey };
        }
      }

      try {
        const createRes = await fetch(`${cleanUrl}/rest/api/3/issue`, {
          method: "POST",
          headers: {
            "Authorization": `Basic ${authString}`,
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify(issueBody)
        });

        const data: any = await createRes.json();
        if (createRes.ok && data.key) {
          createdKeysMap[task.id] = data.key;
          results.push({
            id: task.id,
            key: data.key,
            title: task.title,
            success: true,
            parentKey: jiraParentKey,
            message: `Jira Issue ${data.key} (${task.type}) created and linked successfully.`
          });
        } else {
          let errorMsg = data.errorMessages?.join(", ") || "";
          if (data.errors && typeof data.errors === "object") {
            const fieldErrors = Object.entries(data.errors)
              .map(([field, msg]) => `${field}: ${msg}`)
              .join("; ");
            if (fieldErrors) {
              errorMsg = errorMsg ? `${errorMsg} (${fieldErrors})` : fieldErrors;
            }
          }
          if (!errorMsg) {
            errorMsg = `Failed to create task (Status ${createRes.status})`;
          }

          results.push({
            id: task.id,
            success: false,
            message: errorMsg
          });
        }
      } catch (err: any) {
        results.push({
          id: task.id,
          success: false,
          message: err.message || "Network request failed for task creation"
        });
      }
    }

    return res.json({ success: true, results, createdKeysMap });
  } catch (error: any) {
    console.error("Jira task creation error:", error);
    return res.status(500).json({ error: error.message || "Failed to push tasks to Jira." });
  }
});

// App integration & asset handler
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI task manager agent running on http://localhost:${PORT}`);
  });
}

startServer();
