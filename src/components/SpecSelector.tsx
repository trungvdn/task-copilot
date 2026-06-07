/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { ConfluencePage, ConnectionConfig } from "../types";
import { MOCK_CONFLUENCE_PAGES } from "../mockData";
import { FileText, Link, CornerDownRight, ChevronRight, RefreshCw, AlertCircle, Sparkles } from "lucide-react";

interface SpecSelectorProps {
  config: ConnectionConfig;
  selectedPage: ConfluencePage;
  onPageSelected: (page: ConfluencePage) => void;
}

export default function SpecSelector({ config, selectedPage, onPageSelected }: SpecSelectorProps) {
  const [activeTab, setActiveTab] = useState<"templates" | "pasted" | "confluence">("templates");
  const [pageIdInput, setPageIdInput] = useState("");
  const [isFetchingPage, setIsFetchingPage] = useState(false);
  const [errorPageMsg, setErrorPageMsg] = useState("");

  const [pastedTitle, setPastedTitle] = useState("Custom Development Specification");
  const [pastedContent, setPastedContent] = useState("");

  const handleTemplateSelect = (page: ConfluencePage) => {
    onPageSelected(page);
  };

  const handleApplyCustomPage = () => {
    if (!pastedContent.trim()) {
      setErrorPageMsg("Please enter specification text first.");
      return;
    }
    setErrorPageMsg("");
    onPageSelected({
      id: "pasted-" + Date.now(),
      title: pastedTitle,
      spaceKey: "PAST",
      content: pastedContent,
      updatedAt: new Date().toISOString()
    });
  };

  const handleFetchConfluencePage = async () => {
    if (!pageIdInput.trim()) {
      setErrorPageMsg("Please enter an Atlassian Confluence Page ID.");
      return;
    }
    if (!config.baseUrl || !config.email || !config.apiToken) {
      setErrorPageMsg("Atlassian Cloud connection is not fully configured (baseUrl, email, or token is missing). Please set credentials in the 'Atlassian Cloud Integration' section first.");
      return;
    }

    setIsFetchingPage(true);
    setErrorPageMsg("");

    try {
      const response = await fetch("/api/atlassian/fetch-page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          pageId: pageIdInput.trim()
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch from Confluence Cloud v2 REST endpoints.");
      }

      onPageSelected(data.page);
      setActiveTab("templates"); // Display it inside workspace lists!
    } catch (err: any) {
      setErrorPageMsg(err.message || "An unexpected error occurred during page ingestion.");
    } finally {
      setIsFetchingPage(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden" id="spec-source-card">
      <div className="p-5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-50 text-[#0052CC] rounded">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800 font-display">Confluence Specification Source</h2>
            <p className="text-[11px] text-slate-400">Pick template specs, paste raw docs, or load real Confluence IDs</p>
          </div>
        </div>

        <div className="flex bg-slate-100 p-0.5 rounded text-[11px] font-semibold" id="spec-tabs">
          <button
            onClick={() => { setActiveTab("templates"); setErrorPageMsg(""); }}
            className={`px-3 py-1 rounded cursor-pointer transition-colors ${
              activeTab === "templates" ? "bg-white text-slate-800 shadow-xs" : "text-slate-500 hover:text-slate-850"
            }`}
          >
            Curated Spaces
          </button>
          <button
            onClick={() => { setActiveTab("pasted"); setErrorPageMsg(""); }}
            className={`px-3 py-1 rounded cursor-pointer transition-colors ${
              activeTab === "pasted" ? "bg-white text-slate-800 shadow-xs" : "text-slate-500 hover:text-slate-850"
            }`}
          >
            Paste Raw Markdown
          </button>
          <button
            onClick={() => { setActiveTab("confluence"); setErrorPageMsg(""); }}
            className={`px-3 py-1 rounded cursor-pointer transition-colors ${
              activeTab === "confluence" ? "bg-white text-slate-800 shadow-xs" : "text-slate-500 hover:text-slate-850"
            }`}
          >
            Live Confluence ID
          </button>
        </div>
      </div>

      <div className="p-5">
        {activeTab === "templates" && (
          <div className="space-y-4 shadow-none">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2.5">Workspace Documents</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {MOCK_CONFLUENCE_PAGES.map((page) => {
                const isSelected = selectedPage.id === page.id;
                return (
                  <button
                    key={page.id}
                    onClick={() => handleTemplateSelect(page)}
                    className={`p-3 text-left rounded border transition-all h-full flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? "border-[#0052CC] bg-blue-50/15"
                        : "border-gray-100 hover:border-gray-200 hover:bg-slate-50/20"
                    }`}
                  >
                    <div>
                      <div className="flex items-center space-x-1.5 mb-2.5">
                        <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                          {page.spaceKey}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">ID {page.id}</span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 line-clamp-2 leading-relaxed">{page.title}</h4>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-4 border-t border-slate-100 pt-2 w-full">
                      <span>Adherence Log</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "pasted" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Inbound Document Name / Subject</label>
              <input
                type="text"
                value={pastedTitle}
                onChange={(e) => setPastedTitle(e.target.value)}
                placeholder="E.g. Mobile Checkout Redesign Spec"
                className="w-full px-3 py-2 bg-slate-55 border border-gray-200 rounded text-slate-850 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Pasted Specification Content (Markdown or plain-text is perfectly handled)</label>
              <textarea
                value={pastedContent}
                onChange={(e) => setPastedContent(e.target.value)}
                rows={5}
                placeholder="# Enter detailed epic, technical stack, or requirements..."
                className="w-full px-3 py-2 bg-slate-55 border border-gray-200 rounded text-slate-850 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC] placeholder:text-slate-400"
              />
            </div>
            <div className="flex justify-end">
              <button
                onClick={handleApplyCustomPage}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white rounded transition-all shadow-xs flex items-center space-x-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ingest Hand-written Spec</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === "confluence" && (
          <div className="space-y-4 max-w-xl">
            <div className="flex flex-col space-y-2">
              <label className="block text-xs font-bold text-slate-500">Enterprise Confluence Page ID</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="E.g., 27943501 (Found in Confluence page URL)"
                  value={pageIdInput}
                  onChange={(e) => setPageIdInput(e.target.value)}
                  className="flex-1 px-3 py-2 bg-slate-55 border border-gray-200 rounded text-slate-850 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#0052CC]"
                />
                <button
                  onClick={handleFetchConfluencePage}
                  disabled={isFetchingPage}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white rounded transition-all shadow-xs flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isFetchingPage ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Fetching page...</span>
                    </>
                  ) : (
                    <>
                      <Link className="w-3.5 h-3.5" />
                      <span>Pull Page</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 leading-normal">
                Confluence pages are fetched securely through our backend proxy server to circumvent cross-origin browser sandbox restrictions.
              </p>
            </div>
          </div>
        )}

        {/* Error Messaging banner */}
        {errorPageMsg && (
          <div className="p-3 bg-rose-50 border border-rose-100 rounded flex items-start space-x-2 text-rose-800 text-xs mt-3 animate-fadeIn">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <span className="opacity-90 leading-normal">{errorPageMsg}</span>
          </div>
        )}

        {/* Selected preview page section */}
        <div className="mt-5 border-t border-gray-100 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-450 mb-3 bg-slate-50 p-2.5 rounded border border-gray-200 gap-2">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-slate-500">Active Specification Scope:</span>
              <span className="text-slate-800 font-semibold underline line-clamp-1">{selectedPage.title}</span>
            </div>
            <span className="text-[10px] text-slate-550 font-mono shrink-0">
              Space: <b className="text-[#0052CC] font-bold">{selectedPage.spaceKey}</b> | Size:{" "}
              {selectedPage.content.length} chars
            </span>
          </div>

          <div className="max-h-[160px] overflow-y-auto bg-slate-900 border border-slate-950 p-4 rounded text-slate-300 font-mono text-[10px] whitespace-pre-wrap leading-relaxed shadow-inner">
            {selectedPage.content}
          </div>
        </div>
      </div>
    </div>
  );
}
