/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { JiraIssue, JiraIssueType, JiraPriority, JiraStatus, Department, ConnectionConfig } from "../types";
import { 
  Briefcase, Plus, Edit, Trash2, ShieldAlert, CheckCircle2, 
  Layers, ChevronDown, Check, Clock, AlertCircle, Sparkles, Send, RefreshCw
} from "lucide-react";

interface TaskBoardProps {
  issues: JiraIssue[];
  config: ConnectionConfig;
  onIssuesChange: (issues: JiraIssue[]) => void;
  onPushToJira: () => void;
  isPushing: boolean;
  pushLogs: string[];
}

export default function TaskBoard({ issues, config, onIssuesChange, onPushToJira, isPushing, pushLogs }: TaskBoardProps) {
  const [editingIssue, setEditingIssue] = useState<JiraIssue | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Issue State
  const [newIssue, setNewIssue] = useState<Partial<JiraIssue>>({
    title: "",
    description: "",
    type: JiraIssueType.STORY,
    priority: JiraPriority.MEDIUM,
    status: JiraStatus.TO_DO,
    points: 3,
    department: Department.FRONTEND,
    dependencies: []
  });

  // Calculate metrics
  const totalIssues = issues.length;
  const totalPoints = issues.reduce((acc, issue) => acc + (issue.points || 0), 0);
  const completedPoints = issues
    .filter(i => i.status === JiraStatus.DONE)
    .reduce((acc, current) => acc + (current.points || 0), 0);

  const deptCounts = issues.reduce((acc, curr) => {
    acc[curr.department] = (acc[curr.department] || 0) + 1;
    return acc;
  }, {} as Record<Department, number>);

  const handleStatusChange = (id: string, newStatus: JiraStatus) => {
    onIssuesChange(issues.map(issue => 
      issue.id === id ? { ...issue, status: newStatus } : issue
    ));
  };

  const handleDeleteIssue = (id: string) => {
    onIssuesChange(issues.filter(issue => issue.id !== id));
  };

  const handleSaveEdit = (edited: JiraIssue) => {
    onIssuesChange(issues.map(issue => 
      issue.id === edited.id ? edited : issue
    ));
    setEditingIssue(null);
  };

  const handleCreateIssue = () => {
    if (!newIssue.title) return;
    const created: JiraIssue = {
      id: "manual-" + Date.now(),
      title: newIssue.title,
      description: newIssue.description || "No descriptions specified.",
      type: newIssue.type || JiraIssueType.STORY,
      priority: newIssue.priority || JiraPriority.MEDIUM,
      status: newIssue.status || JiraStatus.TO_DO,
      points: Number(newIssue.points) || 3,
      department: newIssue.department || Department.FRONTEND,
      dependencies: newIssue.dependencies || []
    };
    onIssuesChange([...issues, created]);
    setShowAddModal(false);
    // Reset form
    setNewIssue({
      title: "",
      description: "",
      type: JiraIssueType.STORY,
      priority: JiraPriority.MEDIUM,
      status: JiraStatus.TO_DO,
      points: 3,
      department: Department.FRONTEND,
      dependencies: []
    });
  };

  // Check if issue is blocked by other tasks
  const isIssueBlocked = (issue: JiraIssue) => {
    if (issue.status === JiraStatus.DONE) return false;
    if (!issue.dependencies || issue.dependencies.length === 0) return false;
    
    // Check if any referenced task in dependencies is not DONE
    return issue.dependencies.some(depId => {
      const dependant = issues.find(i => i.id === depId);
      return dependant && dependant.status !== JiraStatus.DONE;
    });
  };

  const columns: { id: JiraStatus; label: string; color: string; bg: string }[] = [
    { id: JiraStatus.TO_DO, label: "To Do Backend", color: "text-slate-600 border-slate-200", bg: "bg-slate-50/70" },
    { id: JiraStatus.IN_PROGRESS, label: "In Development", color: "text-blue-600 border-blue-100", bg: "bg-blue-50/20" },
    { id: JiraStatus.IN_REVIEW, label: "Review & QA", color: "text-amber-600 border-amber-100", bg: "bg-amber-50/20" },
    { id: JiraStatus.DONE, label: "Completed & Ready", color: "text-emerald-600 border-emerald-100", bg: "bg-emerald-50/20" }
  ];

  const getPriorityColor = (p: JiraPriority) => {
    switch (p) {
      case JiraPriority.HIGHEST: return "bg-rose-100 text-rose-800 border-rose-200";
      case JiraPriority.HIGH: return "bg-orange-100 text-orange-850 border-orange-200";
      case JiraPriority.MEDIUM: return "bg-blue-100 text-blue-800 border-blue-200";
      case JiraPriority.LOW: return "bg-slate-100 text-slate-700 border-slate-200";
      default: return "bg-slate-50 text-slate-500 border-slate-100";
    }
  };

  const getDepartmentBadgeRole = (d: Department) => {
    switch (d) {
      case Department.BACKEND: return "bg-purple-100 text-purple-800 border-purple-200";
      case Department.FRONTEND: return "bg-indigo-100 text-indigo-800 border-indigo-200";
      case Department.DESIGN: return "bg-pink-100 text-pink-800 border-pink-200";
      case Department.QA: return "bg-teal-100 text-teal-800 border-teal-200";
      case Department.DEVOPS: return "bg-cyan-100 text-cyan-800 border-cyan-250";
      default: return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getIssueTypeIcon = (t: JiraIssueType) => {
    switch (t) {
      case JiraIssueType.EPIC: return "🟣";
      case JiraIssueType.BUG: return "🔴";
      case JiraIssueType.SUB_TASK: return "🟢";
      default: return "🔵";
    }
  };

  return (
    <div className="space-y-6" id="backlog-board-panel">
      {/* Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 p-4 rounded-lg flex items-center space-x-3 shadow-xs">
          <div className="p-2.5 bg-blue-50 text-[#0052CC] rounded">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Backlog Items</div>
            <div className="text-lg font-bold text-slate-800">{totalIssues} <span className="text-[11px] text-slate-400 font-semibold font-mono">tickets</span></div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 rounded-lg flex items-center space-x-3 shadow-xs">
          <div className="p-2.5 bg-amber-50 text-amber-600 rounded">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Total Velocity Points</div>
            <div className="text-lg font-bold text-slate-800">{totalPoints} <span className="text-[10px] text-slate-400 font-semibold font-mono">pts</span></div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 rounded-lg flex items-center space-x-3 shadow-xs">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Completed Velocity</div>
            <div className="text-lg font-bold text-slate-800">{completedPoints} <span className="text-[10px] text-slate-400 font-semibold font-mono">/ {totalPoints}</span></div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-4 rounded-lg flex flex-col justify-center shadow-xs">
          <span className="text-[9.5px] uppercase font-bold text-slate-400 mb-2">Workstream Mix</span>
          <div className="flex h-2.5 rounded-full overflow-hidden bg-slate-100">
            {Object.entries(deptCounts).map(([dept, count]) => {
              const width = totalIssues ? (count / totalIssues) * 100 : 0;
              let bg = "bg-slate-400";
              if (dept === Department.BACKEND) bg = "bg-purple-500";
              else if (dept === Department.FRONTEND) bg = "bg-indigo-500";
              else if (dept === Department.DESIGN) bg = "bg-pink-500";
              else if (dept === Department.QA) bg = "bg-teal-500";
              else if (dept === Department.DEVOPS) bg = "bg-cyan-500";

              return (
                <div
                  key={dept}
                  style={{ width: `${width}%` }}
                  className={`${bg} h-full tooltip`}
                  title={`${dept}: ${count} tickets`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Control Actions & Push to Jira Card */}
      <div className="bg-white border border-gray-200 p-5 rounded-lg shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800 font-display">Deployment Action & Task Validation</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {config.baseUrl ? `Ready to push tickets directly into project '${config.projectKey}' on Jira Cloud.` : "In Sandbox Simulator Mode. Configure Atlassian connection settings to link to live cloud."}
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => setShowAddModal(true)}
            className="px-3.5 py-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-gray-200 rounded cursor-pointer transition-all flex items-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            <span>Manually Create Task</span>
          </button>

          <button
            onClick={onPushToJira}
            disabled={isPushing || issues.length === 0}
            className="px-4 py-1.5 text-xs font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white rounded cursor-pointer disabled:opacity-50 transition-all flex items-center space-x-1.5 shadow-xs"
          >
            {isPushing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Publishing to Jira...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Push Backlog to Live Jira</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Push Log Trace */}
      {pushLogs.length > 0 && (
        <div className="bg-slate-900 border border-slate-950 p-4 rounded font-mono text-[10px] text-slate-300 space-y-1.5 max-h-[160px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-850 pb-1.5 mb-2">
            <span className="text-slate-400 font-bold uppercase text-[9px]">Real-Time Jira Dispatch logs</span>
            <span className="text-[9px] text-blue-400">Jira API Client Interceptor</span>
          </div>
          {pushLogs.map((log, index) => (
            <div key={index} className="leading-relaxed whitespace-pre-wrap">
              {log.includes("successfully") ? (
                <span className="text-emerald-400 font-medium">✓ {log}</span>
              ) : log.includes("Error") || log.includes("failed") ? (
                <span className="text-rose-400 font-medium">✗ {log}</span>
              ) : (
                <span className="text-slate-400">ℹ {log}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Kanban Board Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4" id="kanban-deck-grid">
        {columns.map((column) => {
          const colIssues = issues.filter(i => i.status === column.id);

          return (
            <div key={column.id} className={`${column.bg} border border-gray-100 rounded-lg p-3.5 flex flex-col min-h-[460px]`}>
              <div className="flex items-center justify-between pb-2.5 border-b border-gray-200 mb-3.5 uppercase tracking-wider text-[10px] font-bold text-slate-500">
                <span className="flex items-center space-x-2">
                  <span className={`${column.id === JiraStatus.DONE ? "text-emerald-500" : "text-slate-400"}`}>●</span>
                  <span>{column.label}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200/80 font-mono text-[10px] text-slate-600">
                  {colIssues.length}
                </span>
              </div>

              {/* Column Task list Cards */}
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[500px]">
                {colIssues.map((issue) => {
                  const blocked = isIssueBlocked(issue);

                  return (
                    <div
                      key={issue.id}
                      className={`p-4 rounded-xl border bg-white shadow-xs transition-all relative group flex flex-col justify-between cursor-grab hover:shadow-md hover:border-slate-300 ${
                        blocked ? "border-rose-100 bg-rose-50/10" : "border-slate-150"
                      }`}
                    >
                      <div>
                        {/* Upper Header Row */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-sans font-semibold text-slate-400">
                            {getIssueTypeIcon(issue.type)} {issue.type} {issue.key ? `• ${issue.key}` : ""}
                          </span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded border font-semibold ${getPriorityColor(issue.priority)}`}>
                            {issue.priority}
                          </span>
                        </div>

                        {/* Title & Description */}
                        <h4 className="text-xs font-bold text-slate-800 leading-snug line-clamp-2">
                          {issue.title}
                        </h4>
                        <p className="text-[10.5px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {issue.description.replace(/[#*`_]/g, "")}
                        </p>
                      </div>

                      {/* Footer Row */}
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5">
                        <div className="flex flex-wrap gap-1">
                          <span className={`text-[9px] px-2 py-0.5 rounded-full border uppercase ${getDepartmentBadgeRole(issue.department)}`}>
                            {issue.department}
                          </span>

                          {issue.dependencies.length > 0 && (
                            <span className="inline-flex items-center space-x-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200" title={`Depends on: ${issue.dependencies.join(", ")}`}>
                              <Clock className="w-2.5 h-2.5" />
                              <span>{issue.dependencies.length} dependency</span>
                            </span>
                          )}
                        </div>

                        {/* Story Points */}
                        <span className="w-6 h-6 rounded-full bg-slate-100 text-[10.5px] font-bold font-mono text-slate-700 flex items-center justify-center border border-slate-200">
                          {issue.points || 1}
                        </span>
                      </div>

                      {/* Floating status transition controls */}
                      <div className="absolute top-1.5 right-1.5 hidden group-hover:flex items-center space-x-1 shrink-0 bg-white p-1 rounded-lg border border-slate-150 shadow-sm">
                        {column.id !== JiraStatus.DONE && (
                          <button
                            title="Move Forward"
                            onClick={() => {
                              const nextStatus = 
                                column.id === JiraStatus.TO_DO ? JiraStatus.IN_PROGRESS :
                                column.id === JiraStatus.IN_PROGRESS ? JiraStatus.IN_REVIEW : JiraStatus.DONE;
                              handleStatusChange(issue.id, nextStatus);
                            }}
                            className="p-1 hover:bg-slate-50 rounded text-slate-500 hover:text-slate-800"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          title="Edit Task Details"
                          onClick={() => setEditingIssue(issue)}
                          className="p-1 hover:bg-slate-50 rounded text-slate-500 hover:text-indigo-600"
                        >
                          <Edit className="w-3 h-3" />
                        </button>
                        <button
                          title="Delete Ticket"
                          onClick={() => handleDeleteIssue(issue.id)}
                          className="p-1 hover:bg-slate-50 rounded text-slate-500 hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Display warning block indicator if blocked */}
                      {blocked && (
                        <div className="absolute inset-0 bg-rose-50/15 border border-dashed border-rose-300 rounded-xl flex items-center justify-center text-xs font-semibold text-rose-800 space-x-1">
                          <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                          <span className="bg-white/90 px-1.5 py-0.5 rounded shadow-xs">Blocked by dependencies</span>
                        </div>
                      )}
                    </div>
                  );
                })}

                {colIssues.length === 0 && (
                  <div className="text-center py-8 text-slate-400 text-xs border border-dashed border-slate-200/50 rounded-xl bg-slate-50/10">
                    Empty column
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Issue Modal dialog */}
      {editingIssue && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fadeIn" id="edit-task-modal">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-xl border border-slate-100 flex flex-col max-h-[85vh]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 flex items-center space-x-2">
                <span>Edit Base Backlog Field Details</span>
                <span className="text-xs font-mono text-slate-500">[{editingIssue.id}]</span>
              </h3>
              <button onClick={() => setEditingIssue(null)} className="text-slate-400 hover:text-slate-650 font-bold shrink-0">✕</button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Ticket Summary</label>
                <input
                  type="text"
                  value={editingIssue.title}
                  onChange={(e) => setEditingIssue({ ...editingIssue, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-250 rounded-xl text-slate-800 text-xs focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Issue Type</label>
                  <select
                    value={editingIssue.type}
                    onChange={(e) => setEditingIssue({ ...editingIssue, type: e.target.value as JiraIssueType })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(JiraIssueType).map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Severity Priority</label>
                  <select
                    value={editingIssue.priority}
                    onChange={(e) => setEditingIssue({ ...editingIssue, priority: e.target.value as JiraPriority })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(JiraPriority).map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Fibonacci Points</label>
                  <select
                    value={editingIssue.points}
                    onChange={(e) => setEditingIssue({ ...editingIssue, points: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {[1, 2, 3, 5, 8, 13].map(v => <option key={v} value={v}>{v} pts</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Workstream Department</label>
                  <select
                    value={editingIssue.department}
                    onChange={(e) => setEditingIssue({ ...editingIssue, department: e.target.value as Department })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(Department).map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Current Execution Status</label>
                  <select
                    value={editingIssue.status}
                    onChange={(e) => setEditingIssue({ ...editingIssue, status: e.target.value as JiraStatus })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(JiraStatus).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Detailed Markdown Task Description</label>
                <textarea
                  value={editingIssue.description}
                  rows={4}
                  onChange={(e) => setEditingIssue({ ...editingIssue, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs font-mono bg-slate-50 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase">Dependencies (Prerequisites)</label>
                <div className="border border-slate-200 rounded-xl p-3 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[120px] overflow-y-auto">
                  {issues
                    .filter(i => i.id !== editingIssue.id)
                    .map(i => {
                      const isLinked = editingIssue.dependencies.includes(i.id);
                      return (
                        <label key={i.id} className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isLinked}
                            onChange={() => {
                              const list = isLinked 
                                ? editingIssue.dependencies.filter(id => id !== i.id)
                                : [...editingIssue.dependencies, i.id];
                              setEditingIssue({ ...editingIssue, dependencies: list });
                            }}
                            className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                          />
                          <span className="line-clamp-1">{i.title}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end space-x-3">
              <button
                onClick={() => setEditingIssue(null)}
                className="px-4 py-2 border border-slate-250 text-xs font-medium rounded-xl hover:bg-slate-100 cursor-pointer text-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSaveEdit(editingIssue)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl cursor-pointer"
              >
                Apply Field Edits
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Issue Modal popup */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fadeIn" id="create-task-modal">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-xl border border-slate-100 flex flex-col max-h-[85vh]">
            <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 flex items-center space-x-2">
                <Plus className="w-4 h-4 text-indigo-600" />
                <span>Create Backlog Item Manually</span>
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-650 font-bold shrink-0">✕</button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Ticket Header Summary</label>
                <input
                  type="text"
                  placeholder="E.g. [Backend] Interface Auth controller API"
                  value={newIssue.title}
                  onChange={(e) => setNewIssue({ ...newIssue, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-250 rounded-xl text-slate-800 text-xs focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Ticket Type</label>
                  <select
                    value={newIssue.type}
                    onChange={(e) => setNewIssue({ ...newIssue, type: e.target.value as JiraIssueType })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(JiraIssueType).map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Priority</label>
                  <select
                    value={newIssue.priority}
                    onChange={(e) => setNewIssue({ ...newIssue, priority: e.target.value as JiraPriority })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(JiraPriority).map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Difficulty Points</label>
                  <select
                    value={newIssue.points}
                    onChange={(e) => setNewIssue({ ...newIssue, points: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {[1, 2, 3, 5, 8, 13].map(v => <option key={v} value={v}>{v} pts</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Department</label>
                  <select
                    value={newIssue.department}
                    onChange={(e) => setNewIssue({ ...newIssue, department: e.target.value as Department })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(Department).map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Status</label>
                  <select
                    value={newIssue.status}
                    onChange={(e) => setNewIssue({ ...newIssue, status: e.target.value as JiraStatus })}
                    className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs bg-slate-50"
                  >
                    {Object.values(JiraStatus).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase">Technical Specs / Acceptance Criteria</label>
                <textarea
                  placeholder="Task specifications in markdown..."
                  value={newIssue.description}
                  rows={3}
                  onChange={(e) => setNewIssue({ ...newIssue, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-250 rounded-xl text-xs font-mono bg-slate-50"
                />
              </div>
            </div>

            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end space-x-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 border border-slate-250 text-xs font-medium rounded-xl hover:bg-slate-100"
              >
                Dismiss
              </button>
              <button
                onClick={handleCreateIssue}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl"
              >
                Add Issue to backlog
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
