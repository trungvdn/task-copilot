/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AgentPersona } from "../types";
import { Bot, Zap, Cpu, Award, Milestone } from "lucide-react";

interface PersonaSettingsProps {
  persona: AgentPersona;
  onPersonaChange: (persona: AgentPersona) => void;
}

export default function PersonaSettings({ persona, onPersonaChange }: PersonaSettingsProps) {
  const styles: { id: AgentPersona["style"]; name: string; description: string; icon: any }[] = [
    {
      id: "Agile Scrum",
      name: "Agile Scrum Master",
      description: "Generates Epics, User Stories, Acceptance Criteria, and Fibonacci points.",
      icon: Bot
    },
    {
      id: "Detailed Technical",
      name: "Lead System Architect",
      description: "Deep technical instructions, system schemas, API design, and DB tickets.",
      icon: Cpu
    },
    {
      id: "Minimalist MVP",
      name: "MVP Product Owner",
      description: "Optimized for core features and early release cycle with minimal overhead.",
      icon: Zap
    },
    {
      id: "Microservices Architect",
      name: "Platform Architect",
      description: "Focussed on decoupling, broker events, dockerization, and routing specs.",
      icon: Milestone
    }
  ];

  const handleStyleSelect = (style: AgentPersona["style"]) => {
    let philosophy = "";
    if (style === "Agile Scrum") {
      philosophy = "Standard Scrum with strict focus on value delivery, explicit acceptance criteria, user story style summaries, and dynamic department boundaries.";
    } else if (style === "Detailed Technical") {
      philosophy = "Thorough backend design diagrams, database structure setups, high reliability endpoints, network protocol configurations, and microservice checks.";
    } else if (style === "Minimalist MVP") {
      philosophy = "Rapid implementation of functional pages, skipping secondary telemetry wrappers, choosing minimal boilerplate designs, and launching in 1 sprint.";
    } else if (style === "Microservices Architect") {
      philosophy = "Divided routes, isolated Docker files, RabbitMQ / Redis message definitions, separate API gateway targets, and strict independent schema rules.";
    }

    onPersonaChange({
      ...persona,
      style,
      philosophy
    });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden" id="agent-persona-card">
      <div className="p-5 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-amber-50 text-amber-600 rounded">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800 font-display">Scrum Master Persona</h2>
            <p className="text-[11px] text-slate-400">Configure how the AI agent structures backlog issues</p>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-5">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2.5">
            AI Splitting Philosophy & Role
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {styles.map((s) => {
              const Icon = s.icon;
              const isSelected = persona.style === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => handleStyleSelect(s.id)}
                  className={`p-3.5 text-left rounded border transition-all flex items-start space-x-2.5 cursor-pointer ${
                    isSelected
                      ? "border-[#0052CC] bg-blue-50/20"
                      : "border-gray-100 hover:border-gray-200 hover:bg-slate-50/30"
                  }`}
                >
                  <div
                    className={`p-2 rounded shrink-0 ${
                      isSelected ? "bg-[#0052CC] text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 leading-snug">{s.name}</h4>
                    <p className="text-[10.5px] text-slate-500 mt-1 leading-snug">{s.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
            Dynamic Prompt Custom Directives (Philosophy)
          </label>
          <textarea
            value={persona.philosophy}
            rows={2}
            onChange={(e) => onPersonaChange({ ...persona, philosophy: e.target.value })}
            placeholder="Add custom developer instructions e.g. 'Use NextJS for frontend, Postgres for DB, enforce strict HIPAA security, etc.'"
            className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded text-slate-850 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC] transition-colors placeholder:text-slate-400 font-sans"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-gray-200">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Granularity & Technical Depth
            </label>
            <div className="flex bg-slate-100 p-0.5 rounded">
              {(["low", "medium", "high"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => onPersonaChange({ ...persona, depth: d })}
                  className={`flex-1 py-1 text-xs font-semibold capitalize rounded transition-all cursor-pointer ${
                    persona.depth === d ? "bg-white text-slate-800 shadow-xs" : "text-slate-500 hover:text-slate-850"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-end">
            <label className="relative flex items-center space-x-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={persona.includeSubtasks}
                onChange={(e) => onPersonaChange({ ...persona, includeSubtasks: e.target.checked })}
                className="w-4 h-4 rounded border-gray-300 text-[#0052CC] focus:ring-blue-100"
              />
              <span className="text-xs text-slate-700 font-semibold">Breakdown Stories into Sub-Tasks</span>
            </label>
            <p className="text-[9.5px] text-slate-400 pl-6.5 mt-1 leading-normal">When ticked, Gemini generates developer-specific sub-tasks for every story block.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
