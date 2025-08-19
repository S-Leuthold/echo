Echo Projects Backend Integration Plan & Architecture Report

  Executive Summary

  This comprehensive report details the architecture of Echo's
  project functionality and provides a complete roadmap for
  eliminating mock data and implementing full LLM integration.
  Based on analysis from specialized code review, backend system
  analysis, and LLM architecture review, we've identified a
  sophisticated but partially integrated system that needs specific
   backend enhancements to achieve zero mock data operation.

  Current Status: Echo has a dual-database architecture in
  transition from legacy flat projects to V2 hierarchical
  projects/workstreams. The V2 system is fully functional for basic
   project operations but lacks session intelligence and
  LLM-generated reporting capabilities.

  Integration Effort: Estimated 3-4 weeks for complete
  integrationRisk Level: Medium (well-architected foundation, clear
   technical gaps)

  ---
  1. Current Architecture Overview

  1.1 Project Management System Architecture

  ┌─────────────────────────────────────────────────────────────┐
  │                    Echo Project System                       │
  ├─────────────────────────────────────────────────────────────┤
  │  Frontend (React/Next.js)                                   │
  │  ├── ProjectDetailModal ✅ (Real API)                       │
  │  ├── HierarchicalProjectList ✅ (Real API)                  │
  │  ├── ProjectCreation ✅ (Real API)                          │
  │  └── Sessions Database 🔴 (Mock Data)                       │
  ├─────────────────────────────────────────────────────────────┤
  │  Backend API Layer                                          │
  │  ├── /v2/projects/* ✅ (Fully Functional)                   │
  │  ├── /v2/sessions/* ⚠️ (Basic CRUD Only)                    │
  │  ├── /v2/analytics/* ✅ (Real-time Rollups)                 │
  │  └── /reports/* 🔴 (Missing - Needs Creation)               │
  ├─────────────────────────────────────────────────────────────┤
  │  Business Logic                                             │
  │  ├── V2 Hierarchical Projects ✅                            │
  │  ├── Session Intelligence ⚠️ (Legacy/Broken LLM)            │
  │  ├── Analytics Engine ✅                                    │
  │  └── Report Generation 🔴 (Missing)                         │
  ├─────────────────────────────────────────────────────────────┤
  │  Data Layer                                                 │
  │  ├── clean_projects.db ✅ (V2 Hierarchical)                 │
  │  ├── session_intelligence.db ⚠️ (Legacy)                    │
  │  └── LLM Integration ⚠️ (Mixed OpenAI/Anthropic)            │
  └─────────────────────────────────────────────────────────────┘

  ✅ Fully Working  ⚠️ Partial/Issues  🔴 Missing/Broken

  1.2 Data Flow Architecture

  Current Project Data Flow (✅ Working):
  Frontend → useCleanProjects Hook → V2 API → CleanProjectDatabase
  → SQLite

  Current Session Data Flow (🔴 Broken):
  Frontend → Mock Data Files → Static Objects → No Persistence

  Target Session Data Flow (🎯 Needed):
  Frontend → V2 Sessions API → Session Intelligence → V2 Database →
   LLM Analysis

  ---
  2. Existing API Endpoints & Status

  2.1 ✅ Fully Functional V2 Project Endpoints

  | Endpoint                              | Method | Purpose
                     | Status   | Integration |
  |---------------------------------------|--------|---------------
  -------------------|----------|-------------|
  | /v2/projects                          | GET    | List all
  projects with analytics | ✅ Active | Frontend ✅  |
  | /v2/projects                          | POST   | Create new
  project               | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}                     | GET    | Get specific
  project             | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}                     | PATCH  | Update project
   details           | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}                     | DELETE | Delete project
                     | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}/workstreams         | POST   | Create
  workstream                | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}/workstreams/{ws_id} | PATCH  | Update
  workstream                | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}/workstreams/{ws_id} | DELETE | Delete
  workstream                | ✅ Active | Frontend ✅  |
  | /v2/projects/{id}/analytics           | GET    | Project rollup
   analytics         | ✅ Active | Frontend ✅  |

  Evidence: API logs show active usage:
  INFO: GET /v2/projects?include_workstreams=true&include_analytics
  =true&status=active HTTP/1.1" 200 OK

  2.2 ⚠️ Partially Functional Session Endpoints

  | Endpoint                       | Method | Purpose           |
  Status    | Issues              |
  |--------------------------------|--------|-------------------|--
  ---------|---------------------|
  | /v2/sessions                   | POST   | Create session    |
  ⚠️ Basic  | No AI integration   |
  | /v2/sessions/{id}/reassign     | POST   | Reassign session  |
  ✅ Active  | Working             |
  | /v2/sessions/undo-reassignment | POST   | Undo reassignment |
  ✅ Active  | 10min window        |
  | /sessions                      | GET    | Legacy sessions   |
  🔴 Broken | Returns empty array |

  2.3 🔴 Missing Critical Endpoints

  Report Generation Endpoints (Need Creation):
  # Weekly project status reports
  GET  /v2/projects/{id}/reports/weekly
  POST /v2/projects/{id}/reports/generate
  GET  /v2/projects/{id}/reports/history

  # Workstream summaries  
  GET  /v2/projects/{id}/workstreams/{ws_id}/summary/weekly
  POST /v2/projects/{id}/workstreams/{ws_id}/summary/generate

  # Portfolio-level reports
  GET  /v2/reports/portfolio/weekly
  POST /v2/reports/portfolio/generate

  # Session intelligence endpoints
  POST /v2/sessions/{id}/analyze
  GET  /v2/sessions/{id}/insights
  PUT  /v2/sessions/{id}/summary

  ---
  3. Mock Data Analysis & Elimination Plan

  3.1 Current Mock Data Usage

  🔴 Critical Mock Dependencies:

  | Component             | Mock Data File                  | Usage
                        | Priority |
  |-----------------------|---------------------------------|------
  ----------------------|----------|
  | Sessions Database Tab | generateSessionData()           | All
  session display data   | HIGH     |
  | Today Page            | /mocks/scheduleData.ts          |
  Session state management   | HIGH     |
  | Session Intelligence  | /services/mockSessionLogData.ts |
  Session debrief processing | MEDIUM   |
  | Activity Heatmaps     | Generated from mock sessions    |
  Activity visualization     | MEDIUM   |

  ✅ Successfully Eliminated:
  - Project data (now uses V2 API)
  - Workstream data (now uses V2 API)
  - Project analytics (now uses real rollups)

  3.2 Mock Data Elimination Strategy

  Phase 1 (Week 1): Core Session Integration
  // Replace this pattern:
  const sessions = generateSessionData(project);

  // With this pattern:
  const { data: sessions } =
  useSWR(`/v2/projects/${project.id}/sessions`, fetcher);

  Phase 2 (Week 2): Session Intelligence
  // Add AI analysis capabilities:
  const { data: sessionAnalysis } =
  useSWR(`/v2/sessions/${sessionId}/insights`, fetcher);

  ---
  4. LLM Integration Architecture

  4.1 Current LLM Client Status

  ✅ Modern Anthropic Integration:
  - echo/llm/factory.py - Unified LLM client factory
  - echo/claude_client.py - Full Claude integration
  - echo/api/routers/llm.py - Streaming job system

  🔴 Legacy OpenAI Issues Found:

  | File                             | Issue
                            | Fix Required                |
  |----------------------------------|-----------------------------
  --------------------------|-----------------------------|
  | echo/session_intelligence.py:144 | CRITICAL BUG: Uses OpenAI
  client to call Claude model | Migrate to Anthropic client |
  | echo/llm/openai_client.py        | Legacy OpenAI implementation
                            | Phase out completely        |
  | echo/prompt_engine.py            | Mixed LLM calls
                            | Standardize on Anthropic    |

  Critical Bug Example:
  # BROKEN - This will fail!
  response = self.client.beta.chat.completions.parse(
      model="claude-sonnet-4-20250514",  # Claude model name
      response_format=SessionAnalysis    # But using OpenAI client!
  )

  4.2 Required LLM Integration Points

  1. Weekly Project Status Reports
  - Trigger: Sunday planning ritual (automatic)
  - Input: All workstream weekly summaries + project analytics
  - Output: Executive-level project narrative
  - Model: Claude Opus (complex synthesis)

  2. Workstream Weekly Summaries
  - Trigger: Sunday planning ritual (automatic)
  - Input: Week's sessions for specific workstream
  - Output: Workstream progress summary
  - Model: Claude Sonnet (focused analysis)

  3. Project Creation Intelligence
  - Trigger: New project wizard completion
  - Input: Project details + user history patterns
  - Output: Workstream suggestions + structure recommendations
  - Model: Claude Sonnet (pattern matching)

  4.3 Proposed LLM Endpoint Architecture

  New API Router: /echo/api/routers/reports.py
  @router.post("/v2/projects/{project_id}/reports/generate")
  async def generate_project_weekly_report(project_id: str):
      """Generate weekly project status report from workstream 
  summaries."""
      pass

  @router.post("/v2/projects/{project_id}/workstreams/{workstream_i
  d}/summary/generate")
  async def generate_workstream_summary(project_id: str, 
  workstream_id: str):
      """Generate weekly workstream summary from sessions."""
      pass

  @router.post("/v2/reports/portfolio/generate") 
  async def generate_portfolio_report():
      """Generate cross-project portfolio status."""
      pass

  ---
  5. Database Schema Extensions Required

  5.1 Session Intelligence Schema

  Option A: Extend V2 sessions table
  ALTER TABLE sessions ADD COLUMN ai_summary TEXT;
  ALTER TABLE sessions ADD COLUMN ai_insights TEXT; -- JSON
  ALTER TABLE sessions ADD COLUMN ai_keywords TEXT; -- JSON array

  Option B: Separate analysis table (Recommended)
  CREATE TABLE session_analyses (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE
  CASCADE,
      ai_summary TEXT NOT NULL,
      ai_insights TEXT NOT NULL, -- JSON insights object
      ai_keywords TEXT NOT NULL, -- JSON keyword array  
      confidence_score REAL,     -- 0.0-1.0
      model_used TEXT,           -- "claude-sonnet-3.5" etc
      generated_at TIMESTAMP NOT NULL,
      UNIQUE(session_id)
  );

  5.2 Report Storage Schema

  CREATE TABLE project_reports (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE
  CASCADE,
      report_type TEXT NOT NULL, -- 'weekly_status', 
  'workstream_summary'
      workstream_id TEXT REFERENCES projects(id), -- NULL for 
  project-level reports
      report_date DATE NOT NULL,
      content TEXT NOT NULL,     -- Generated report content
      metadata TEXT,             -- JSON metadata (model, sources, 
  etc)
      generated_at TIMESTAMP NOT NULL,
      expires_at TIMESTAMP,      -- Optional report expiry
      UNIQUE(project_id, workstream_id, report_type, report_date)
  );

  ---
  6. Implementation Plan & Triggers

  6.1 Sunday Planning Integration Workflow

  Automatic Weekly Report Generation:
  Sunday Planning Ritual Triggered
      ↓
  1. For each active project:
     ├── Generate workstream weekly summaries
     ├── Compile session analytics for week
     └── Generate project-level status report
      ↓
  2. Generate portfolio-level weekly overview
      ↓
  3. Cache reports in database
      ↓
  4. Frontend displays fresh weekly status

  Implementation:
  # New service: /echo/services/weekly_report_generator.py
  class WeeklyReportGenerator:
      async def generate_all_reports(self, trigger_date: date):
          """Generate all weekly reports for active projects."""
          active_projects = await self.get_active_projects()

          for project in active_projects:
              # Generate workstream summaries first
              workstream_summaries = []
              for workstream in project.workstreams:
                  summary = await
  self.generate_workstream_summary(workstream.id)
                  workstream_summaries.append(summary)

              # Generate project-level report from workstream 
  summaries
              project_report = await self.generate_project_report(
                  project.id, workstream_summaries
              )

              # Cache in database
              await self.store_report(project_report)

  6.2 Implementation Phases

  Phase 1 (Week 1-2): Foundation
  - Fix critical LLM client bug in session intelligence
  - Create session_analyses table
  - Implement basic session AI analysis endpoint
  - Create report storage schema

  Phase 2 (Week 2-3): Core Reporting
  - Implement workstream weekly summary generation
  - Implement project weekly status report generation
  - Create /v2/reports/* API endpoints
  - Integrate with Sunday planning ritual

  Phase 3 (Week 3-4): Frontend Integration
  - Replace session mock data with V2 API calls
  - Update Sessions Database tab to use real data
  - Display generated weekly status in ProjectDetailModal
  - Add report refresh capabilities

  Phase 4 (Week 4): Polish & Optimization
  - Implement report caching and expiry
  - Add portfolio-level reporting
  - Optimize LLM token usage
  - Add report generation monitoring

  ---
  7. API Integration Specifications

  7.1 New Session Intelligence Endpoints

  # Session AI Analysis
  POST /v2/sessions/{session_id}/analyze
  {
      "force_regenerate": false,
      "analysis_type": "full" | "summary_only"
  }
  → Returns: {"analysis_id": "uuid", "status":
  "generating|complete"}

  GET /v2/sessions/{session_id}/insights
  → Returns: {
      "summary": "AI-generated session summary",
      "insights": ["key insight 1", "key insight 2"],
      "keywords": ["keyword1", "keyword2"],
      "confidence": 0.85,
      "generated_at": "2025-01-27T..."
  }

  7.2 Weekly Report Endpoints

  # Project Weekly Status Report
  GET /v2/projects/{project_id}/reports/weekly?date=2025-01-26
  → Returns: {
      "report_id": "uuid",
      "project_id": "uuid",
      "report_date": "2025-01-26",
      "content": {
          "progress_overview": "The echo project continues to
  advance...",
          "key_achievements": "Major backend infrastructure...",
          "current_focus": "Team is concentrating on...",
          "next_week_priorities": ["Priority 1", "Priority 2"]
      },
      "metadata": {
          "workstreams_analyzed": 3,
          "sessions_included": 12,
          "total_hours": 28.5,
          "model_used": "claude-opus-3",
          "generated_at": "2025-01-27T..."
      }
  }

  # Generate New Report
  POST /v2/projects/{project_id}/reports/generate
  {
      "report_type": "weekly_status",
      "date_range": {
          "start": "2025-01-20",
          "end": "2025-01-26"
      },
      "include_workstreams": ["ws1", "ws2"] // Optional filter
  }
  → Returns: {"job_id": "uuid", "status": "generating"}

  7.3 Workstream Summary Endpoints

  # Workstream Weekly Summary
  GET /v2/projects/{project_id}/workstreams/{workstream_id}/summary
  /weekly?date=2025-01-26
  → Returns: {
      "workstream_id": "uuid",
      "workstream_name": "Backend Implementation",
      "summary": {
          "progress_this_week": "Completed API endpoint
  development...",
          "accomplishments": ["Endpoint creation", "Testing
  suite"],
          "challenges": "Integration complexity with legacy
  system",
          "next_week_focus": "Frontend integration and testing"
      },
      "metrics": {
          "sessions_count": 8,
          "total_hours": 18.5,
          "completion_velocity": "on_track"
      }
  }

  # Generate New Workstream Summary
  POST /v2/projects/{project_id}/workstreams/{workstream_id}/summar
  y/generate
  → Returns: {"job_id": "uuid", "status": "generating"}

  ---
  8. Success Metrics & Validation

  8.1 Technical Success Criteria

  Zero Mock Data:
  - All session data comes from V2 database
  - All project data uses V2 API endpoints
  - No frontend components use mock data generators

  Full LLM Integration:
  - Weekly project status reports generated automatically
  - Workstream summaries created from real session data
  - Project creation includes AI-powered suggestions
  - All LLM calls use Anthropic (Claude) models

  Performance & Reliability:
  - Report generation completes within 30 seconds
  - API response times < 200ms for cached reports
  - LLM token usage optimized for cost efficiency
  - Error handling for LLM failures

  8.2 User Experience Validation

  Project Management Workflow:
  - Weekly status updates appear automatically on Sundays
  - Sessions Database tab shows real session history
  - Project creation wizard provides intelligent suggestions
  - Report refresh buttons work without errors

  Data Accuracy:
  - Session durations match actual tracked time
  - Workstream analytics reflect real activity
  - AI-generated summaries accurately represent session content
  - Project rollups calculate correctly from real data

  ---
  9. Risk Assessment & Mitigation

  9.1 Technical Risks

  High Risk:
  - LLM Token Costs - Weekly report generation for many projects
  - Mitigation: Implement caching, optimize prompts, batch
  processing

  Medium Risk:
  - Database Migration - Legacy to V2 session data migration
  - Mitigation: Gradual migration with rollback capability

  Low Risk:
  - API Performance - Additional endpoints may slow system
  - Mitigation: Proper indexing, response caching, async processing

  9.2 User Experience Risks

  Medium Risk:
  - Report Generation Delays - Users expect immediate results
  - Mitigation: Background generation, progress indicators, cached
  fallbacks

  Low Risk:
  - Learning Curve - New hierarchical project structure
  - Mitigation: Progressive disclosure, helpful UI hints

  ---
  10. Final Recommendations

  10.1 Immediate Actions (This Week)

  1. Fix Critical Bug: Repair LLM client mismatch in
  session_intelligence.py
  2. Create Schemas: Implement session_analyses and project_reports
   tables
  3. Basic Endpoints: Create skeleton /v2/reports/* API structure

  10.2 Priority Implementation Order

  1. Session Intelligence Recovery - Fix broken AI analysis
  2. Weekly Report Infrastructure - Core LLM integration
  3. Frontend Migration - Eliminate remaining mock data
  4. Sunday Planning Integration - Automatic report generation
  5. Polish & Optimization - Caching, performance, monitoring

  10.3 Long-term Architecture Vision

  The final system will provide:
  - Intelligent Project Management: AI-enhanced project insights
  and recommendations
  - Automated Reporting: Weekly status reports generated from real
  activity data
  - Hierarchical Organization: Clean parent project → workstream →
  session structure
  - Unified Data Flow: Single V2 database serving all project
  functionality
  - LLM-Powered Intelligence: Context-aware suggestions and
  analysis throughout

  This architecture positions Echo as a sophisticated, AI-enhanced
  project management system that learns from user behavior and
  provides strategic insights for better planning and execution.

⏺ Update Todos
  ⎿  ☒ Analyze codebase for mock data and missing backend endpoints
     ☒ Document existing API architecture and endpoints
     ☒ Identify LLM integration opportunities and requirements
     ☒ Create comprehensive backend integration plan and report

c