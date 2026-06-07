/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { ConfluencePage, JiraIssue, AgentPersona, ConnectionConfig, ExecutionLog, JiraStatus } from "./types";
import { MOCK_CONFLUENCE_PAGES, INITIAL_MOCK_TASKS } from "./mockData";
import AtlassianConfig from "./components/AtlassianConfig";
import PersonaSettings from "./components/PersonaSettings";
import SpecSelector from "./components/SpecSelector";
import TaskBoard from "./components/TaskBoard";
import AgentProgressSync from "./components/AgentProgressSync";
import { 
  Bot, Settings, Keyboard, PlayCircle, BarChart3, AlertCircle, 
  HelpCircle, Sparkles, CheckCircle2, CloudLightning, FileJson, Layers3,
  AlertTriangle
} from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"workspace" | "backlog" | "simulation">("workspace");

  // State: Selected Page / Specification
  const [selectedPage, setSelectedPage] = useState<ConfluencePage>(MOCK_CONFLUENCE_PAGES[0]);

  // State: Generated Jira Backlog issues
  const [issues, setIssues] = useState<JiraIssue[]>(INITIAL_MOCK_TASKS);

  // State: Agent Persona Settings
  const [persona, setPersona] = useState<AgentPersona>({
    style: "Agile Scrum",
    philosophy: "Standard Scrum with strict focus on value delivery, explicit acceptance criteria, user story style summaries, and dynamic department boundaries.",
    depth: "medium",
    includeSubtasks: true,
    autoAssign: true
  });

  // State: Atlassian connection settings
  const [config, setConfig] = useState<ConnectionConfig>({
    baseUrl: "",
    email: "",
    apiToken: "",
    projectKey: "SEC"
  });

  // State: Telemetry / Agent simulator logs
  const [logs, setLogs] = useState<ExecutionLog[]>([
    {
      id: "log-initial-0",
      timestamp: new Date().toISOString(),
      type: "success",
      message: "AI Scrum Master Agent Initialized in Sandbox mode."
    },
    {
      id: "log-initial-1",
      timestamp: new Date().toISOString(),
      type: "info",
      message: "Workspace preloaded with sample Confluence Specs and Jira Backlog cards. Explore tabs to review."
    }
  ]);

  // State: Jira publishing logs and status
  const [pushLogs, setPushLogs] = useState<string[]>([]);
  const [isPushing, setIsPushing] = useState(false);

  // State: Decomposing progress indicator
  const [isDecomposing, setIsDecomposing] = useState(false);
  const [decomposingStatus, setDecomposingStatus] = useState("");
  const [decompositionError, setDecompositionError] = useState("");

  // Load Atlassian settings from LocalStorage if available
  useEffect(() => {
    const savedConfig = localStorage.getItem("atlassian_agent_config");
    if (savedConfig) {
      try {
        setConfig(JSON.parse(savedConfig));
      } catch (err) {
        console.error("Failed to parse saved Atlassian config");
      }
    }

    const savedIssues = localStorage.getItem("jira_agent_issues");
    if (savedIssues) {
      try {
        setIssues(JSON.parse(savedIssues));
      } catch (err) {
        console.error("Failed to parse saved Jira issues");
      }
    }
  }, []);

  const handleConfigChange = (newConfig: ConnectionConfig) => {
    setConfig(newConfig);
    localStorage.setItem("atlassian_agent_config", JSON.stringify(newConfig));
  };

  const handleIssuesChange = (newIssues: JiraIssue[]) => {
    setIssues(newIssues);
    localStorage.setItem("jira_agent_issues", JSON.stringify(newIssues));
  };

  const addLog = (type: ExecutionLog["type"], message: string) => {
    const newLog: ExecutionLog = {
      id: "log-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5),
      timestamp: new Date().toISOString(),
      type,
      message
    };
    setLogs(prev => [newLog, ...prev]);
  };

  const clearLogs = () => {
    setLogs([]);
  };

  // Agent Decompose Action
  const handleAIModelDecompose = async () => {
    setIsDecomposing(true);
    setDecomposingStatus("Reading Confluence spec boundaries...");
    setDecompositionError("");
    addLog("info", `Initiated AI Scrum Agent Decomposition on "${selectedPage.title}" using model gemini-3.5-flash...`);

    try {
      setDecomposingStatus("AI analyzing document endpoints & architecture...");
      const response = await fetch("/api/agent/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: selectedPage.content,
          title: selectedPage.title,
          persona
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "The AI decomposition model returned an error status.");
      }

      if (!data.issues || data.issues.length === 0) {
        throw new Error("AI returned an empty backlog structure. Please verify spec content depth.");
      }

      setDecomposingStatus("Validating dependency trees...");
      
      // Successfully generated
      handleIssuesChange(data.issues);
      addLog("success", `Successfully decomposed spec into ${data.issues.length} structured backlog issues on board!`);
      setActiveTab("backlog"); // Focus board to show results!
    } catch (err: any) {
      setDecompositionError(err.message || "Failed to decompose specifications with AI.");
      addLog("error", `Decomposition failed: ${err.message || "Unknown error"}`);
    } finally {
      setIsDecomposing(false);
      setDecomposingStatus("");
    }
  };

  // Push issues to real Jira Cloud
  const handlePushBacklogToJira = async () => {
    if (!config.baseUrl || !config.email || !config.apiToken || !config.projectKey) {
      setPushLogs([
        "Connecting error: Connection keys are missing.",
        "Please fill in your primary email, API key, and Target project inside the Atlassian Connection settings to deploy real tickets."
      ]);
      return;
    }

    setIsPushing(true);
    setPushLogs(["Establishing authorization session with Atlassian REST Client...", `Syncing targets under project ${config.projectKey}...`]);
    addLog("info", `Establishing Jira Dispatch Sync Pipeline for project: ${config.projectKey}...`);

    try {
      const response = await fetch("/api/atlassian/create-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          issues
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to execute Jira push pipeline.");
      }

      const logLines = data.results.map((r: any) => 
        r.success ? `Successfully created ${r.key}: "${r.title}"` : `Failed to create: "${r.title}" - ${r.message}`
      );

      setPushLogs([
        "Jira Synchronization Session Successful!",
        `Dispatched total: ${data.results.length} tickets.`,
        ...logLines
      ]);

      // Update local issues keys if any succeeded
      const updatedIssues = issues.map(issue => {
        const remoteResult = data.results.find((r: any) => r.id === issue.id && r.success);
        if (remoteResult) {
          return {
            ...issue,
            key: remoteResult.key
          };
        }
        return issue;
      });
      handleIssuesChange(updatedIssues);
      addLog("success", `Jira Backlog Dispatch Complete. Map linkages refreshed.`);
    } catch (err: any) {
      setPushLogs([
        "Sync Process Aborted.",
        `Diagnostic Message: ${err.message || "Host timeout"}`
      ]);
      addLog("error", `Jira Sync Aborted: ${err.message}`);
    } finally {
      setIsPushing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#172B4D] font-sans flex flex-col md:flex-row selection:bg-blue-50 selection:text-[#0052CC]" id="applet-viewport">
      {/* Sidebar - Desktop & Responsive Top Nav - Mobile */}
      <aside className="w-full md:w-64 bg-[#0747A6] text-white flex flex-col shrink-0 border-b md:border-b-0 border-white/10" id="main-sidebar">
        <div className="p-5 flex flex-row md:flex-col md:h-full justify-between items-center md:items-stretch gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-white/20 rounded flex items-center justify-center font-bold font-display text-sm">AI</div>
            <div>
              <h1 className="font-bold text-sm tracking-tight leading-none font-display">SpecRunner</h1>
              <span className="text-[9px] text-white/60 font-mono mt-0.5 inline-block">v1.2-MINIMAL</span>
            </div>
          </div>

          <nav className="flex flex-row md:flex-col gap-1 overflow-x-auto shrink-0 py-1">
            <button
              onClick={() => setActiveTab("workspace")}
              className={`px-3 py-1.5 md:px-4 md:py-2 text-xs font-semibold rounded flex items-center space-x-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "workspace" ? "bg-white/15 text-white shadow-xs font-bold" : "text-white/75 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span>Spec & Settings</span>
            </button>
            <button
              onClick={() => setActiveTab("backlog")}
              className={`px-3 py-1.5 md:px-4 md:py-2 text-xs font-semibold rounded flex items-center space-x-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "backlog" ? "bg-white/15 text-white shadow-xs font-bold" : "text-white/75 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span>Backlog Board</span>
            </button>
            <button
              onClick={() => setActiveTab("simulation")}
              className={`px-3 py-1.5 md:px-4 md:py-2 text-xs font-semibold rounded flex items-center space-x-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "simulation" ? "bg-white/15 text-white shadow-xs font-bold" : "text-white/75 hover:bg-white/5 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Active Simulator</span>
            </button>
          </nav>

          <div className="hidden md:block mt-auto pt-6 border-t border-white/10">
            <div className="text-[10px] text-white/40 uppercase font-bold tracking-widest mb-3">Connected Nodes</div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 bg-blue-400 rounded flex items-center justify-center text-[10px] font-bold text-slate-950">C</div>
              <span className="text-xs text-white/80">Confluence Cloud</span>
              {config.baseUrl ? <span className="w-1.5 h-1.5 bg-green-400 rounded-full ml-auto"></span> : <span className="w-1.5 h-1.5 bg-amber-400 rounded-full ml-auto"></span>}
            </div>
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 bg-blue-600 rounded flex items-center justify-center text-[10px] font-bold">J</div>
              <span className="text-xs text-white/80">Jira Cloud (PROD)</span>
              {config.baseUrl && config.projectKey ? <span className="w-1.5 h-1.5 bg-green-400 rounded-full ml-auto"></span> : <span className="w-1.5 h-1.5 bg-amber-400 rounded-full ml-auto"></span>}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace Frame */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#F4F5F7]" id="main-content-layout">
        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 text-xs md:text-sm">
            <span className="text-gray-400 font-medium">Workspace</span>
            <span className="text-gray-300">/</span>
            <span className="font-semibold text-slate-800 capitalize">{activeTab}</span>
            {selectedPage && (
              <>
                <span className="text-gray-300">/</span>
                <span className="text-slate-500 font-medium truncate max-w-[200px]" title={selectedPage.title}>{selectedPage.title}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={handlePushBacklogToJira}
              disabled={isPushing}
              className="px-4 py-1.5 bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-medium rounded transition-all cursor-pointer disabled:opacity-50"
            >
              {isPushing ? "Syncing..." : "Manual Sync"}
            </button>
            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600 border border-slate-200">
              {config.email ? config.email.slice(0, 2).toUpperCase() : "AI"}
            </div>
          </div>
        </header>

        {/* Content body viewport */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6" id="workspace-viewport">
          {activeTab === "workspace" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
              {/* Split specifications & selections panel on left column span */}
              <div className="lg:col-span-2 space-y-6">
                <SpecSelector 
                  config={config} 
                  selectedPage={selectedPage} 
                  onPageSelected={setSelectedPage} 
                />
                
                {/* Central Trigger Action Card */}
                <div className="bg-white border border-gray-200 p-6 rounded-lg shadow-xs text-center space-y-4">
                  <div className="max-w-md mx-auto space-y-2">
                    <h3 className="font-bold text-sm text-slate-800">Launch AI Agent Deconstruction</h3>
                    <p className="text-xs text-slate-500">
                      The agent evaluates confluence requirements title <b>"{selectedPage.title}"</b> under the selected {persona.style} Scrum settings, and compiles an operational dependency-mapped issue catalog.
                    </p>
                  </div>

                  <div className="flex justify-center flex-col items-center max-w-sm mx-auto gap-3">
                    <button
                      onClick={handleAIModelDecompose}
                      disabled={isDecomposing}
                      className="px-6 py-2.5 bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-xs rounded transition-all flex items-center justify-center space-x-2 w-full cursor-pointer disabled:opacity-50"
                    >
                      {isDecomposing ? (
                        <>
                          <CloudLightning className="w-4 h-4 animate-spin text-white" />
                          <span>Processing with Gemini...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          <span>Breakdown Spec into Backlog Tickets</span>
                        </>
                      )}
                    </button>

                    {isDecomposing && (
                      <div className="space-y-1.5 w-full text-center">
                        <p className="text-[10.5px] text-[#0052CC] font-medium animate-pulse">{decomposingStatus}</p>
                        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div className="bg-[#0052CC] h-full rounded-full animate-pulse" style={{width: '65%'}}></div>
                        </div>
                      </div>
                    )}

                    {decompositionError && (
                      <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded flex items-start space-x-2 text-left w-full">
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        <span>{decompositionError}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Config & Settings on right side panel */}
              <div className="space-y-6">
                <PersonaSettings 
                  persona={persona} 
                  onPersonaChange={setPersona} 
                />
                <AtlassianConfig 
                  config={config} 
                  onConfigChange={handleConfigChange} 
                />
              </div>
            </div>
          )}

          {activeTab === "backlog" && (
            <div className="animate-fadeIn">
              <TaskBoard 
                issues={issues} 
                config={config} 
                onIssuesChange={handleIssuesChange}
                onPushToJira={handlePushBacklogToJira}
                isPushing={isPushing}
                pushLogs={pushLogs}
              />
            </div>
          )}

          {activeTab === "simulation" && (
            <div className="animate-fadeIn">
              <AgentProgressSync 
                issues={issues} 
                onIssuesChange={handleIssuesChange}
                logs={logs}
                onAddLog={addLog}
                onClearLogs={clearLogs}
              />
            </div>
          )}
        </main>

        {/* Humblest footer info credits block */}
        <footer className="bg-slate-900 text-white flex flex-col md:flex-row items-center px-6 py-4 font-mono text-[11px] gap-6" id="applet-footer">
          <div className="flex items-center gap-2">
            <span className="text-green-400">●</span>
            <span className="text-gray-400">AGENT_STATUS:</span>
            <span>Running in Sandbox Mode | Operational</span>
          </div>
          <div className="md:ml-auto text-gray-400 flex flex-wrap gap-x-4 gap-y-1 justify-center">
            <span>Simulation Frame: 10 Days</span>
            <span>•</span>
            <span>Jira REST Synchronized</span>
            <span>•</span>
            <span>Local Persistent State</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
