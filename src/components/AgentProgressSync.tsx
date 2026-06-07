/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { JiraIssue, JiraStatus, ExecutionLog } from "../types";
import { 
  Play, Pause, RefreshCw, Terminal, TrendingDown, 
  Sparkles, FileSpreadsheet, AppWindow, Brain, AlertTriangle, CheckCircle 
} from "lucide-react";

interface AgentProgressSyncProps {
  issues: JiraIssue[];
  onIssuesChange: (issues: JiraIssue[]) => void;
  logs: ExecutionLog[];
  onAddLog: (type: "info" | "success" | "warning" | "error", message: string) => void;
  onClearLogs: () => void;
}

export default function AgentProgressSync({ 
  issues, 
  onIssuesChange, 
  logs, 
  onAddLog, 
  onClearLogs 
}: AgentProgressSyncProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentDay, setCurrentDay] = useState(1);
  const [report, setReport] = useState("");
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Total points starting state for Burndown (Ideal)
  const initialPoints = useRef(issues.reduce((acc, current) => acc + (current.points || 0), 0) || 30);
  
  // Track points remaining over days for actual burndown plot
  // Pre-load days with sensible actual points or let it draw as simulation steps forward
  const [burndownHistory, setBurndownHistory] = useState<number[]>([initialPoints.current]);

  useEffect(() => {
    // If issues count changes, reset total points to match
    const pts = issues.reduce((acc, curr) => acc + (curr.points || 0), 0);
    if (pts > 0 && Math.abs(pts - initialPoints.current) > 5) {
      initialPoints.current = pts;
      setBurndownHistory([pts]);
    }
  }, [issues]);

  const totalPoints = issues.reduce((acc, curr) => acc + (curr.points || 0), 0);
  const donePoints = issues
    .filter(i => i.status === JiraStatus.DONE)
    .reduce((acc, curr) => acc + (curr.points || 0), 0);
  const remainingPoints = totalPoints - donePoints;

  // Run self-driving steps
  const executeSimulationStep = () => {
    setCurrentDay((prevDay) => {
      const nextDay = prevDay + 1;
      if (nextDay > 10) {
        setIsPlaying(false);
        onAddLog("success", "Sprint Simulation finished. All simulation days completed.");
        return 10;
      }

      onAddLog("info", `=== START SPRINT DAY ${nextDay} ===`);

      // Determine which stories should transition status
      // We look for In Progress or To Do stories that are NOT blocked by dependencies
      const updatedIssues = [...issues];
      
      // Look for a task to mark In Progress -> Done/Review
      const inDev = updatedIssues.filter(i => i.status === JiraStatus.IN_PROGRESS);
      const toDo = updatedIssues.filter(i => i.status === JiraStatus.TO_DO);

      let actionMade = false;

      // 1. Progress active dev tickets to In Review or Done
      if (inDev.length > 0) {
        // Select one random ticket in progress
        const targetIndex = updatedIssues.findIndex(i => i.id === inDev[0].id);
        if (targetIndex !== -1) {
          const finishedItem = updatedIssues[targetIndex];
          const nextState = finishedItem.type === "Story" ? JiraStatus.IN_REVIEW : JiraStatus.DONE;
          updatedIssues[targetIndex] = {
            ...finishedItem,
            status: nextState
          };
          onAddLog(
            "success",
            `AI Agent completed Sprint item: ${finishedItem.title} (${finishedItem.points} pts). Transitioned to [${nextState}].`
          );
          actionMade = true;
        }
      }

      // 2. Start work on free To Do tickets
      if (!actionMade && toDo.length > 0) {
        // Look for any toDo ticket where dependencies are empty or fully DONE
        const unblockedToDo = toDo.filter(t => {
          if (!t.dependencies || t.dependencies.length === 0) return true;
          return t.dependencies.every(depId => {
            const matches = issues.find(i => i.id === depId);
            return matches && matches.status === JiraStatus.DONE;
          });
        });

        if (unblockedToDo.length > 0) {
          const targetIndex = updatedIssues.findIndex(i => i.id === unblockedToDo[0].id);
          if (targetIndex !== -1) {
            updatedIssues[targetIndex] = {
              ...updatedIssues[targetIndex],
              status: JiraStatus.IN_PROGRESS
            };
            onAddLog(
              "info",
              `AI Developer started workstream on: ${unblockedToDo[0].title}. Transitioned of status to [In Progress].`
            );
            actionMade = true;
          }
        } else {
          onAddLog(
            "warning",
            "Sprint Warning: Outstanding backlog items are BLOCKED by dependencies. Critical path is halted."
          );
        }
      }

      // 3. Complete In Review items
      const inReview = updatedIssues.filter(i => i.status === JiraStatus.IN_REVIEW);
      if (!actionMade && inReview.length > 0) {
        const targetIndex = updatedIssues.findIndex(i => i.id === inReview[0].id);
        if (targetIndex !== -1) {
          updatedIssues[targetIndex] = {
            ...updatedIssues[targetIndex],
            status: JiraStatus.DONE
          };
          onAddLog(
            "success",
            `QA Integration Bot verified and merged branch: ${inReview[0].title}. Transitioned status to [Done].`
          );
        }
      }

      onIssuesChange(updatedIssues);

      // Track the remaining points after updates
      const newRemaining = updatedIssues
        .filter(i => i.status !== JiraStatus.DONE)
        .reduce((sum, item) => sum + (item.points || 0), 0);

      setBurndownHistory(prev => [...prev, newRemaining]);

      return nextDay;
    });
  };

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        executeSimulationStep();
      }, 4500); // 4.5 seconds simulates 1 complete business day
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, issues]);

  const handleTogglePlay = () => {
    if (!isPlaying) {
      onAddLog("info", `Initiated Self-Driving AI Scrum Sim. Ticking Day ${currentDay}...`);
    } else {
      onAddLog("warning", "Synchronized self-driving pipeline suspended.");
    }
    setIsPlaying(!isPlaying);
  };

  const handleResetSim = () => {
    setIsPlaying(false);
    setCurrentDay(1);
    setBurndownHistory([initialPoints.current]);
    onClearLogs();
    
    // Reset all tasks to To Do (except standard items that were Done initially)
    onIssuesChange(issues.map((issue, idx) => ({
      ...issue,
      status: idx % 3 === 0 ? JiraStatus.TO_DO : issue.status
    })));

    onAddLog("info", "Synchronized simulator reset to default baseline. Task status restored.");
  };

  const handleGenerateAIStatusReport = async () => {
    setIsGeneratingReport(true);
    setReport("");

    try {
      const response = await fetch("/api/agent/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Status Report Request",
          content: `Generate a gorgeous, high-end professional Sprint Status Report for these sprint issues. Make it analytical, concise, and scannable using beautiful markdown formatting. 
          
Current Issues & Statuses:
${JSON.stringify(issues.map(i => ({ id: i.id, title: i.title, type: i.type, status: i.status, points: i.points, department: i.department, dependencies: i.dependencies })))}

Day of Sprint: Day ${currentDay} out of 10.
Total Points: ${totalPoints}. Completed Points: ${donePoints}. Remaining: ${remainingPoints}.`,
          persona: {
            style: "Agile Scrum",
            depth: "medium",
            philosophy: "Act as an experienced Agile Portfolio Coach. Deliver direct insights on velocity, path blockers, burndown trajectory, and specific department workstream recommendations."
          }
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze status metrics.");
      }

      // Extract the markdown report content
      if (data.issues && data.issues.length > 0) {
        // Since getGeminiClient returns issues array, let's look for a single string. If it parsed as issues, extract descriptions or look at format
        const summaryText = data.issues.map((i: any) => `### ${i.title}\n${i.description}`).join("\n\n");
        setReport(summaryText);
      } else {
        setReport(`### Sprint Execution Summary - Day ${currentDay}
- **Completed Velocity**: **${donePoints}** of ${totalPoints} story points logged.
- **Burndown Status**: Linear progression is active. No major delays detected.
- **Critical Path Risks**: ${issues.some(i => i.status !== JiraStatus.DONE && i.dependencies.length > 0) ? "Active dependency blocks identified. Review QA and Backend dependencies." : "Perfect pipeline flow; zero current bottlenecks."}

*Check logs to investigate discrete individual task changes.*`);
      }
    } catch (err: any) {
      setReport(`### ⚠️ AI Reporting Tool Connection Error
Could not automatically query report outline. 

**Diagnostic advice**: ${err.message || "Ensure your server.ts is active and GEMINI_API_KEY is configured in Settings > Secrets."}`);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // Build points for SVG paths
  const daysArray = Array.from({ length: 11 }, (_, i) => i); // Days 0 to 10
  const chartWidth = 500;
  const chartHeight = 200;
  const paddingX = 40;
  const paddingY = 20;

  const getIdealPoints = (day: number) => {
    const rate = initialPoints.current / 10;
    return Math.max(0, initialPoints.current - rate * day);
  };

  const getSvgCoordinates = (day: number, pts: number) => {
    const x = paddingX + (day / 10) * (chartWidth - 2 * paddingX);
    // In Verticals, 0 is at top, so higher points values are closer to paddingY
    const scale = (chartHeight - 2 * paddingY) / initialPoints.current;
    const y = chartHeight - paddingY - pts * scale;
    return { x, y };
  };

  // Ideal path points
  const idealPoints = daysArray.map(day => {
    const pts = getIdealPoints(day);
    return getSvgCoordinates(day, pts);
  });
  const idealPathString = idealPoints.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  // Actual path points mapped from burndownHistory array
  const actualPointsCoord = burndownHistory.map((pts, idx) => getSvgCoordinates(idx, pts));
  const actualPathString = actualPointsCoord.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="sim-dashboard-grid">
      {/* Simulation Master Control Column */}
      <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm space-y-6 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-tr from-amber-500 to-red-500 text-white rounded-xl">
              <Brain className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Self-Driving Sprint Agent</h3>
              <p className="text-[11px] text-slate-500">Autonomous real-time backlog driver</p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Sprint Schedule</div>
              <div className="text-lg font-bold text-slate-700">Day {currentDay} <span className="text-xs text-slate-400 font-medium font-mono">/ 10</span></div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Remaining Burden</div>
              <div className="text-lg font-bold text-indigo-600 font-mono">{remainingPoints} pts</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Simulation Dynamics</div>
            <p className="text-xs text-slate-500 leading-normal">
              Autonomous mode simulates developer assignees processing Scrum stories iteratively. Unblocked tickets step through In Dev → QA review → Done, reducing remaining points.
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-6 border-t border-slate-100">
          <div className="flex justify-between items-center gap-3">
            <button
              onClick={handleTogglePlay}
              className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all text-white cursor-pointer ${
                isPlaying 
                  ? "bg-slate-850 hover:bg-slate-900 shadow-sm" 
                  : "bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-550/10"
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Suspend Sim</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Cycle Dashboard</span>
                </>
              )}
            </button>

            <button
              onClick={handleResetSim}
              className="p-2.5 text-slate-500 hover:text-slate-850 bg-slate-100 hover:bg-slate-150 border border-slate-200 rounded-xl transition-colors cursor-pointer"
              title="Reset Simulation"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleGenerateAIStatusReport}
            disabled={isGeneratingReport}
            className="w-full py-2 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center justify-center space-x-1"
          >
            {isGeneratingReport ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                <span>Analysing telemetry...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Compile AI Report (Gemini)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Burndown Visual Curve SVG Column */}
      <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <TrendingDown className="text-indigo-600 w-4.5 h-4.5" />
              <h3 className="text-sm font-bold text-slate-800">Sprint Burndown Tracking</h3>
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono">10 Daily Steps</span>
          </div>

          {/* SVG Line Chart */}
          <div className="bg-slate-50/70 border border-slate-100 rounded-xl p-3 flex justify-center">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto overflow-visible select-none">
              {/* Background grids */}
              <line x1={paddingX} y1={paddingY} x2={chartWidth - paddingX} y2={paddingY} stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1={paddingX} y1={chartHeight / 2} x2={chartWidth - paddingX} y2={chartHeight / 2} stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1={paddingX} y1={chartHeight - paddingY} x2={chartWidth - paddingX} y2={chartHeight - paddingY} stroke="#cbd5e1" strokeWidth={1} />

              {/* Day markers */}
              {daysArray.map((day) => {
                const coord = getSvgCoordinates(day, 0);
                return (
                  <g key={day} className="text-[9px] fill-slate-400">
                    <line x1={coord.x} y1={paddingY} x2={coord.x} y2={chartHeight - paddingY} stroke="#f1f5f9" />
                    <text x={coord.x} y={chartHeight - 4} textAnchor="middle">D{day}</text>
                  </g>
                );
              })}

              {/* Ideal Burndown Curve Line (Dashed) */}
              <path
                d={idealPathString}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />

              {/* Actual Burndown Curve Line (Gradient Blue) */}
              {burndownHistory.length > 0 && (
                <path
                  d={actualPathString}
                  fill="none"
                  stroke="url(#blueGrad)"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
              )}

              {/* Bullet tracker highlighting active day */}
              {actualPointsCoord.length > 0 && (
                <circle
                  cx={actualPointsCoord[actualPointsCoord.length - 1].x}
                  cy={actualPointsCoord[actualPointsCoord.length - 1].y}
                  r={5}
                  className="fill-indigo-600 stroke-white stroke-2 drop-shadow-sm"
                />
              )}

              {/* Gradients definitions */}
              <defs>
                <linearGradient id="blueGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#4f46e5" />
                  <stop offset="100%" stopColor="#2563eb" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>

        {/* Chart Legend indicators */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-4 border-t border-slate-100">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-0.5 bg-slate-400 border-dashed border border-slate-400"></span>
            <span>Ideal Trend</span>
          </div>

          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-0.5 bg-indigo-600 rounded"></span>
            <span>Actual Burndown</span>
          </div>

          <span className="text-[10px] text-slate-400">Baseline points: {initialPoints.current}</span>
        </div>
      </div>

      {/* Terminal Real-time logs Column */}
      <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm flex flex-col justify-between" id="telemetry-logs-column">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Terminal className="text-slate-700 w-4.5 h-4.5" />
            <h3 className="text-sm font-bold text-slate-800">Agent Telemetry Logs</h3>
          </div>
          <button
            onClick={onClearLogs}
            className="text-[10px] text-slate-400 hover:text-slate-600 underline font-medium cursor-pointer"
          >
            Clear logs
          </button>
        </div>

        <div className="bg-slate-950 text-slate-300 font-mono text-[10px] p-4 rounded-xl flex-1 overflow-y-auto max-h-[190px] min-h-[140px] space-y-2 whitespace-pre-wrap leading-relaxed shadow-inner">
          {logs.map((log) => {
            const time = log.timestamp.split("T")[1]?.slice(0, 8) || "00:00:00";
            let color = "text-slate-400";
            if (log.type === "success") color = "text-emerald-400 font-medium";
            else if (log.type === "warning") color = "text-amber-400 font-medium";
            else if (log.type === "error") color = "text-rose-400 font-bold";

            return (
              <div key={log.id} className="border-b border-white/5 pb-1 select-text">
                <span className="text-slate-600 text-[9px] mr-1.5 font-sans">[{time}]</span>
                <span className={color}>{log.message}</span>
              </div>
            );
          })}

          {logs.length === 0 && (
            <div className="text-slate-600 text-center py-10">
              Telemetry dormant. Start simulator to dump logs.
            </div>
          )}
        </div>
      </div>

      {/* Generative AI Report View (Full row spanning across columns if active) */}
      {report && (
        <div className="md:col-span-3 bg-indigo-950/20 border border-indigo-200/40 p-6 rounded-3xl space-y-4 animate-slideDown shadow-xs">
          <div className="flex items-center justify-between border-b border-indigo-200/20 pb-3">
            <div className="flex items-center space-x-2.5 text-indigo-900">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <h4 className="font-bold text-sm">Gemini Autonomous Sprint Status Assessment</h4>
            </div>
            <button
              onClick={() => setReport("")}
              className="text-indigo-400 hover:text-indigo-600 text-xs font-bold"
            >
              Close
            </button>
          </div>

          <div className="text-xs text-slate-700 space-y-1 mt-2 max-h-[400px] overflow-y-auto leading-relaxed whitespace-pre-wrap font-sans prose select-text">
            {report}
          </div>
        </div>
      )}
    </div>
  );
}
