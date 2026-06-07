/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum JiraIssueType {
  EPIC = "Epic",
  STORY = "Story",
  TASK = "Task",
  BUG = "Bug",
  SUB_TASK = "Sub-task"
}

export enum JiraPriority {
  LOWEST = "Lowest",
  LOW = "Low",
  MEDIUM = "Medium",
  HIGH = "High",
  HIGHEST = "Highest"
}

export enum JiraStatus {
  TO_DO = "To Do",
  IN_PROGRESS = "In Progress",
  IN_REVIEW = "In Review",
  DONE = "Done"
}

export enum Department {
  PRODUCT = "Product",
  DESIGN = "Design",
  FRONTEND = "Frontend",
  BACKEND = "Backend",
  QA = "QA",
  DEVOPS = "DevOps"
}

export interface JiraIssue {
  id: string; // Temporary UI ID or actual Jira Issue ID
  key?: string; // e.g. "PROJ-101" (set after Jira push)
  title: string;
  description: string;
  type: JiraIssueType;
  priority: JiraPriority;
  status: JiraStatus;
  points: number;
  department: Department;
  assignee?: string;
  parentKey?: string; // Maps to parent issues (stories to epics, or subtasks to stories)
  dependencies: string[]; // List of issue IDs (this issue depends on completion of those)
}

export interface ConfluencePage {
  id: string;
  title: string;
  spaceKey: string;
  content: string;
  updatedAt: string;
}

export interface AgentPersona {
  style: "Agile Scrum" | "Detailed Technical" | "Minimalist MVP" | "Microservices Architect";
  philosophy: string;
  depth: "high" | "medium" | "low";
  includeSubtasks: boolean;
  autoAssign: boolean;
}

export interface ConnectionConfig {
  baseUrl: string; // e.g. https://your-domain.atlassian.net
  email: string;
  apiToken: string;
  projectKey: string;
}

export interface ExecutionLog {
  id: string;
  timestamp: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
}
