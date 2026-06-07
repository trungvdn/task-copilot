/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { ConnectionConfig } from "../types";
import { Settings, Lock, HelpCircle, CheckCircle, AlertTriangle, Eye, EyeOff } from "lucide-react";

interface AtlassianConfigProps {
  config: ConnectionConfig;
  onConfigChange: (config: ConnectionConfig) => void;
}

export default function AtlassianConfig({ config, onConfigChange }: AtlassianConfigProps) {
  const [showToken, setShowToken] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: "idle" | "success" | "error"; message: string }>({
    status: "idle",
    message: ""
  });

  const handleInputChange = (field: keyof ConnectionConfig, value: string) => {
    onConfigChange({
      ...config,
      [field]: value
    });
  };

  const handleTestConnection = async () => {
    if (!config.baseUrl || !config.email || !config.apiToken) {
      setTestResult({
        status: "error",
        message: "Please fill out baseUrl, email, and API token to test connection."
      });
      return;
    }

    setIsTesting(true);
    setTestResult({ status: "idle", message: "" });

    try {
      // We will make a call to our proxy endpoint to fetch a dummy page or verify authorization
      const response = await fetch("/api/atlassian/fetch-page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          pageId: "ping-test" // Arbitrary test page
        })
      });

      const data = await response.json();
      
      if (response.status === 401 || response.status === 403) {
        setTestResult({
          status: "error",
          message: "Authorization failed. Check your Email and Atlassian API Token credentials."
        });
      } else if (response.status === 404) {
        // 404 is still a valid connection! It means we hit the Atlassian server, but 'ping-test' page ID was not found
        setTestResult({
          status: "success",
          message: "Connected! Host accepted your email credentials and API Token."
        });
      } else if (response.ok) {
        setTestResult({
          status: "success",
          message: "Connected! Credentials are valid and pages can be accessed."
        });
      } else {
        setTestResult({
          status: "error",
          message: data.error || "Could not resolve connection to Atlassian Cloud."
        });
      }
    } catch (err: any) {
      setTestResult({
        status: "error",
        message: `Network error: ${err.message || "Failed to reach backend proxy."}`
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden" id="atlassian-settings-card">
      <div className="p-5 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-50 text-[#0052CC] rounded">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800 font-display">Atlassian Cloud Integration</h2>
            <p className="text-[11px] text-slate-400">Connect to Confluence Spaces & Jira Projects in real-time</p>
          </div>
        </div>
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
          <Lock className="w-3 h-3" />
          <span>Local Secured</span>
        </span>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
            Atlassian Base URL (Jira / Confluence Domain)
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="https://your-workspace.atlassian.net"
              value={config.baseUrl}
              onChange={(e) => handleInputChange("baseUrl", e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC] transition-colors"
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-1">E.g., https://co-space.atlassian.net</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Atlassian Account Email
            </label>
            <input
              type="email"
              placeholder="developer@company.com"
              value={config.email}
              onChange={(e) => handleInputChange("email", e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC] transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Primary Jira Project Key
            </label>
            <input
              type="text"
              placeholder="E.g. SEC, MED, CART"
              value={config.projectKey}
              onChange={(e) => handleInputChange("projectKey", e.target.value.toUpperCase())}
              className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded text-slate-800 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-[#0052CC] transition-colors"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Atlassian API Token
            </label>
            <a
              href="https://id.atlassian.com/manage-profile/security/api-tokens"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-semibold text-[#0052CC] hover:underline flex items-center space-x-1"
            >
              <span>Generate API Token</span>
              <HelpCircle className="w-3 h-3" />
            </a>
          </div>
          <div className="relative">
            <input
              type={showToken ? "text" : "password"}
              placeholder="Paste Atlassian API Token (ATATT...)"
              value={config.apiToken}
              onChange={(e) => handleInputChange("apiToken", e.target.value)}
              className="w-full pl-3 pr-8 py-2 bg-slate-50 border border-gray-200 rounded text-slate-800 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
            >
              {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-gray-200">
          <div className="flex items-center space-x-2 text-[10px] text-slate-400 font-mono">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Empty settings trigger Sandbox</span>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 rounded transition-all cursor-pointer disabled:opacity-50"
            >
              {isTesting ? "Testing..." : "Test Connection"}
            </button>
          </div>
        </div>

        {testResult.status !== "idle" && (
          <div
            className={`p-3 rounded flex items-start space-x-2.5 animate-fadeIn text-xs ${
              testResult.status === "success"
                ? "bg-emerald-50 border border-emerald-100 text-emerald-800"
                : "bg-rose-50 border border-rose-100 text-rose-800"
            }`}
          >
            {testResult.status === "success" ? (
              <CheckCircle className="w-4.5 h-4.5 text-emerald-500 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4.5 h-4.5 text-rose-500 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold text-[11px]">{testResult.status === "success" ? "Connected Setup" : "Connection Error"}</p>
              <p className="mt-0.5 text-[10.5px] opacity-90 leading-tight">{testResult.message}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
