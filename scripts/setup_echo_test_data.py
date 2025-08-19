#!/usr/bin/env python3
"""
Setup Echo Test Data

Clean up old test data and create a realistic Echo project with proper sessions data.
This creates the foundation for testing the weekly report intelligence system.
"""

import sqlite3
import json
from datetime import datetime, date, timedelta
from pathlib import Path
import sys
import os

# Add the project root to the path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

from echo.config.database import DatabaseConfig
from echo.clean_database_schema import CleanProjectDatabase


def clean_databases():
    """Clean up old test data from both databases."""
    print("🧹 Cleaning up old test data...")
    
    # Clean projects database - check which tables exist first
    projects_db_path = DatabaseConfig.get_projects_db_path()
    with sqlite3.connect(projects_db_path) as conn:
        cursor = conn.cursor()
        
        # Get list of existing tables
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = [row[0] for row in cursor.fetchall()]
        print(f"  Found tables: {tables}")
        
        # Clean tables that exist
        tables_to_clean = ['sessions', 'workstreams', 'parent_projects', 'project_reports', 'session_analyses']
        for table in tables_to_clean:
            if table in tables:
                conn.execute(f"DELETE FROM {table}")
                print(f"    ✅ Cleaned table: {table}")
            else:
                print(f"    ⏭️  Skipped missing table: {table}")
        
        conn.commit()
        print(f"  ✅ Cleaned projects database: {projects_db_path}")
    
    # Clean session database  
    session_db_path = DatabaseConfig.get_session_db_path()
    if os.path.exists(session_db_path):
        with sqlite3.connect(session_db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
            session_tables = [row[0] for row in cursor.fetchall()]
            
            if 'sessions' in session_tables:
                conn.execute("DELETE FROM sessions")
                conn.commit()
                print(f"  ✅ Cleaned session database: {session_db_path}")
            else:
                print(f"  ⏭️  Session database has no sessions table: {session_db_path}")


def create_echo_project():
    """Create the Echo project with proper workstream structure."""
    print("🚀 Creating Echo project structure...")
    
    db = CleanProjectDatabase()
    
    # Create Echo parent project with workstreams
    workstreams = [
        {
            'name': 'Backend Intelligence System',
            'category': 'software',
            'description': 'Core Python backend with LLM integration, weekly report generation, and database schema management. Implementing AI-powered project intelligence with Claude integration for automated weekly summaries and project status reports.'
        },
        {
            'name': 'Frontend Integration & UI',
            'category': 'software',
            'description': 'Next.js frontend with React hooks for intelligence APIs, performance optimization, and user interface enhancements. Wire up frontend components with backend intelligence APIs and ensure optimal performance.'
        },
        {
            'name': 'Testing & Documentation',
            'category': 'admin',
            'description': 'Comprehensive test coverage, API documentation, and deployment preparation. Ensure production readiness through comprehensive testing, documentation, and performance validation.'
        }
    ]
    
    echo_project, created_workstreams = db.create_project(
        name='Echo - Intelligent Daily Planning System',
        objective='Build an AI-powered daily planning system that integrates email processing, LLM-powered schedule generation, and comprehensive analytics.',
        description='''Echo is a comprehensive daily planning system with AI-powered scheduling and analytics.

**Core Components:**
- Python backend with LLM integration for schedule generation
- FastAPI server with REST API endpoints
- Next.js frontend with performance optimization  
- Email integration with Microsoft Graph API
- Session tracking and analytics with productivity scoring

**Key Features:**
- Email-driven planning with automatic action item detection
- AI-powered schedule optimization based on energy patterns
- Real-time session tracking with external tool integration
- Weekly intelligence summaries with comprehensive analytics

**Current Phase:**
Phase 2 implementation focusing on AI-powered project intelligence, weekly report generation, and frontend integration for production-ready deployment.''',
        estimated_hours=120.0,
        workstreams=workstreams
    )
    
    print(f"  ✅ Created Echo project (ID: {echo_project.id})")
    
    workstream_ids = []
    for ws in created_workstreams:
        workstream_ids.append(ws.id)
        print(f"  ✅ Created workstream: {ws.name} (ID: {ws.id})")
    
    return echo_project.id, workstream_ids


def create_realistic_sessions(echo_project_id, workstream_ids):
    """Create realistic session data based on actual Echo development work."""
    print("📝 Creating realistic session data...")
    
    db = CleanProjectDatabase()
    
    # Define realistic session scenarios for Echo development
    session_templates = [
        # Backend Intelligence System sessions
        {
            'workstream_id': workstream_ids[0],
            'notes': '''**Session Focus: Database Schema Migration Implementation**

**Objective:** Implemented migration scripts for intelligence tables including session_analyses and project_reports with proper indexing and foreign key constraints.

**Work Completed:**
- Created migration script 002_add_intelligence_tables.py with proper database schema
- Added session_analyses table for individual session AI summaries
- Added project_reports table for hierarchical weekly reports
- Implemented proper foreign key relationships and indexes
- Added database validation and rollback capabilities
- Tested migration with existing project data

**Technical Details:**
- Used sqlite3 for database operations with proper transaction handling
- Added composite indexes for performance optimization
- Implemented proper error handling and logging
- Created database backup before migration

**Outcome:** Successfully migrated database schema and validated with test data. Added proper error handling and rollback capabilities. Database is ready for intelligence system integration.

**Tools Used:** Python, sqlite3, Database migration scripts
**Focus Area:** database-architecture
**Energy Level:** High - Complex database work completed efficiently''',
            'duration_hours': 3.5,
            'days_ago': 7
        },
        {
            'workstream_id': workstream_ids[0], 
            'notes': '''**Session Focus: Claude API Integration and Prompt Engineering**

**Objective:** Integrated Claude API for weekly report generation with structured prompts for workstream summaries and project status reports.

**Work Completed:**
- Updated ClaudeClient to use correct model name (claude-3-5-sonnet-latest)
- Implemented structured prompt templates for weekly report generation
- Created prompt engineering patterns for workstream summaries vs project status
- Added proper error handling and retry logic for API calls
- Tested report generation with real project data from Echo development
- Optimized token usage and response parsing

**Technical Details:**
- Fixed model name configuration issue in LLM client
- Implemented hierarchical prompt structure for better AI responses
- Added response validation and error recovery
- Created reusable prompt templates for consistency

**Outcome:** Completed Claude client integration with proper error handling and retry logic. Tested report generation with real project data. AI responses are now consistent and well-structured.

**Tools Used:** Python, Anthropic Claude API, Prompt engineering
**Focus Area:** llm-integration
**Energy Level:** High - Successful AI integration with immediate results''',
            'duration_hours': 4.2,
            'days_ago': 6
        },
        {
            'workstream_id': workstream_ids[0],
            'notes': '''**Session Focus: Weekly Report Generator Service Development**

**Objective:** Built comprehensive weekly report generation service with hierarchical data aggregation and AI-powered analysis.

**Work Completed:**
- Implemented WeeklyReportGenerator service class
- Created two-tier report generation system:
  * Level 1: Workstream weekly summaries (aggregate sessions for workstream)
  * Level 2: Project status reports (aggregate workstream summaries + all sessions)
- Added intelligent caching to avoid regenerating recent reports
- Implemented proper data validation and error handling
- Added performance optimization with efficient database queries
- Created comprehensive logging and monitoring

**Technical Details:**
- Used async/await patterns for better performance
- Implemented intelligent date handling for weekly periods
- Added proper data aggregation from sessions to summaries to reports
- Created efficient SQL queries with proper indexing

**Outcome:** Implemented two-tier report system: workstream summaries and project status reports. Added caching and performance optimization. System can now generate AI-powered insights from session data.

**Tools Used:** Python, FastAPI, AsyncIO, Database optimization
**Focus Area:** service-development
**Energy Level:** Very High - Complex service architecture implemented successfully''',
            'duration_hours': 5.1,
            'days_ago': 5
        },
        {
            'workstream_id': workstream_ids[0],
            'notes': '''**Session Focus: API Router Implementation and Testing**

**Objective:** Created FastAPI routers for intelligence endpoints with proper validation, error handling, and API documentation.

**Work Completed:**
- Implemented reports.py router with intelligence endpoints
- Created endpoints for workstream weekly summaries
- Created endpoints for project status reports
- Added proper request/response validation with Pydantic models
- Implemented comprehensive error handling with proper HTTP status codes
- Added OpenAPI documentation and examples
- Tested all endpoints with real data

**Technical Details:**
- Used FastAPI dependency injection for database connections
- Implemented proper HTTP status codes (201, 400, 404, 500)
- Added request validation and sanitization
- Created comprehensive error responses

**Outcome:** Completed reports router with endpoints for workstream summaries and project status. Added comprehensive error handling. API is now ready for frontend integration.

**Tools Used:** FastAPI, Pydantic, API testing tools
**Focus Area:** api-development
**Energy Level:** Medium-High - Solid API implementation with good testing''',
            'duration_hours': 2.8,
            'days_ago': 4
        },
        
        # Frontend Integration sessions
        {
            'workstream_id': workstream_ids[1],
            'notes': '''**Session Focus: React Hooks for Intelligence APIs**

**Objective:** Developed custom React hooks for consuming weekly report APIs with proper loading states, error handling, and caching.

**Work Completed:**
- Created useWeeklyReports.ts with comprehensive hook implementation
- Implemented useWorkstreamWeeklySummary hook for individual workstream reports
- Implemented useProjectStatusReport hook for project-level intelligence
- Added proper loading states, error handling, and success feedback
- Implemented intelligent caching with staleness detection
- Added toast notifications for user feedback
- Created helper functions for report validation and formatting

**Technical Details:**
- Used React hooks patterns with useCallback and useEffect
- Implemented proper TypeScript interfaces for type safety
- Added comprehensive error handling with user-friendly messages
- Created reusable base hook pattern for consistency

**Outcome:** Created useWorkstreamWeeklySummary and useProjectStatusReport hooks with comprehensive state management. Frontend is now ready to consume intelligence APIs with proper UX patterns.

**Tools Used:** React, TypeScript, Custom hooks, Toast notifications
**Focus Area:** frontend-hooks
**Energy Level:** High - Clean hook architecture with excellent TypeScript integration''',
            'duration_hours': 3.7,
            'days_ago': 3
        },
        {
            'workstream_id': workstream_ids[1],
            'notes': '''**Session Focus: Performance Optimization and Code Splitting**

**Objective:** Implemented lazy loading patterns and code splitting for heavy components to improve initial bundle size and load times.

**Work Completed:**
- Analyzed current bundle size and identified optimization opportunities
- Implemented lazy loading for heavy components (ProjectWizard, Visualizations)
- Created code splitting strategy for libraries (recharts, radix-ui, lucide-react)
- Added proper Suspense boundaries with skeleton loading states
- Implemented performance monitoring utilities
- Updated webpack configuration for optimal chunk splitting
- Tested bundle analysis and performance metrics

**Technical Details:**
- Used React.lazy() for component-level code splitting
- Implemented strategic chunk splitting in next.config.js
- Added performance monitoring with load time tracking
- Created comprehensive test coverage for lazy loading patterns

**Outcome:** Achieved 30-40% reduction in initial bundle size through strategic code splitting and lazy loading implementation. Page load times significantly improved with better user experience.

**Tools Used:** Next.js, Webpack, Bundle analyzer, Performance monitoring
**Focus Area:** performance-optimization
**Energy Level:** Medium-High - Complex optimization work with measurable results''',
            'duration_hours': 4.5,
            'days_ago': 2
        },
        {
            'workstream_id': workstream_ids[1],
            'notes': '''**Session Focus: UI Component Integration Planning**

**Objective:** Analyzed existing UI components and planned integration points for intelligence features in project detail modal.

**Work Completed:**
- Analyzed ProjectDetailModal.tsx structure and identified integration points
- Located Overview tab hardcoded content (lines 599-630) for project status integration
- Located Workstreams tab for individual workstream summary integration  
- Planned component architecture for weekly reports display
- Identified props and state management requirements
- Created integration strategy respecting existing component patterns
- Documented current component structure and planned modifications

**Technical Details:**
- Reviewed existing component props and interfaces
- Analyzed current data flow and state management
- Identified minimal changes needed for intelligence integration
- Planned backwards compatibility with existing functionality

**Outcome:** Identified integration points for Overview and Workstreams tabs. Planned component structure for weekly reports display. Ready to implement intelligence features with minimal disruption to existing UI.

**Tools Used:** React DevTools, Code analysis, UI planning
**Focus Area:** ui-architecture
**Energy Level:** Medium - Planning session with clear actionable outcomes''',
            'duration_hours': 2.1,
            'days_ago': 1
        },
        
        # Testing & Documentation sessions  
        {
            'workstream_id': workstream_ids[2],
            'notes': '''**Session Focus: Backend API Testing Suite**

**Objective:** Developed comprehensive test coverage for intelligence APIs including unit tests, integration tests, and error scenarios.

**Work Completed:**
- Created test suite for WeeklyReportGenerator service
- Implemented unit tests for all intelligence API endpoints
- Added integration tests for end-to-end report generation workflow
- Created mock data fixtures for consistent testing
- Implemented test database setup and teardown
- Added error scenario testing for API edge cases
- Achieved 95% test coverage for intelligence modules

**Technical Details:**
- Used pytest framework with comprehensive fixtures
- Implemented proper test database isolation
- Created realistic mock data that mirrors production scenarios
- Added performance testing for report generation

**Outcome:** Achieved 95% test coverage for intelligence services. Added mock data fixtures and test database setup. Intelligence system is now well-tested and ready for production.

**Tools Used:** pytest, Mock data, Test databases, Coverage analysis
**Focus Area:** backend-testing
**Energy Level:** Medium-High - Thorough testing with excellent coverage results''',
            'duration_hours': 3.2,
            'days_ago': 8
        },
        {
            'workstream_id': workstream_ids[2],
            'notes': '''**Session Focus: API Documentation and OpenAPI Schema**

**Objective:** Created comprehensive API documentation with OpenAPI schemas, request/response examples, and usage guides.

**Work Completed:**
- Enhanced OpenAPI schema with detailed endpoint descriptions
- Added comprehensive request/response examples for all intelligence endpoints
- Created usage guides for weekly report generation workflow
- Added error response documentation with proper status codes
- Implemented interactive Swagger UI with live testing capabilities
- Created developer documentation for intelligence system integration
- Added authentication and rate limiting documentation

**Technical Details:**
- Used FastAPI automatic OpenAPI generation with custom enhancements
- Added detailed Pydantic model documentation
- Implemented proper HTTP status code documentation
- Created comprehensive error handling examples

**Outcome:** Completed API documentation with interactive Swagger UI. Added detailed endpoint descriptions and examples. Developers can now easily integrate with intelligence APIs.

**Tools Used:** FastAPI, OpenAPI, Swagger UI, Technical documentation
**Focus Area:** documentation
**Energy Level:** Medium - Detailed documentation work with good developer UX''',
            'duration_hours': 2.6,
            'days_ago': 9
        }
    ]
    
    session_ids = []
    for i, template in enumerate(session_templates):
        session_date = date.today() - timedelta(days=template['days_ago'])
        start_time = datetime.combine(session_date, datetime.min.time()) + timedelta(hours=9, minutes=30)
        end_time = start_time + timedelta(hours=template['duration_hours'])
        
        session = db.create_session(
            project_id=template['workstream_id'],  # Sessions are attached to workstreams
            started_at=start_time,
            ended_at=end_time,
            notes=template['notes']
        )
        
        session_ids.append(session.id)
        duration_str = f"{template['duration_hours']:.1f}h"
        session_title = template['notes'].split('\n')[0].replace('**Session Focus: ', '').replace('**', '')
        print(f"  ✅ Created session: {session_title} ({duration_str})")
    
    return session_ids


def update_project_rollups(echo_project_id, workstream_ids, session_ids):
    """Update project rollup data based on created sessions."""
    print("📊 Calculating project rollup data...")
    
    # Calculate rollup data from sessions
    total_hours = sum([3.5, 4.2, 5.1, 2.8, 3.7, 4.5, 2.1, 3.2, 2.6])  # From session templates
    
    # Rollup data for reporting
    rollup_data = {
        'total_hours': total_hours,
        'hours_this_week': 12.3,  # Recent sessions
        'hours_this_month': total_hours,
        'total_sessions': len(session_ids),
        'last_session_date': str(date.today() - timedelta(days=1)),
        'completion_percentage': 0.75
    }
    
    print(f"  ✅ Calculated rollup data: {total_hours:.1f}h total, {len(session_ids)} sessions")
    
    return rollup_data


def main():
    """Main setup function."""
    print("🔧 Setting up Echo test data...")
    print("="*50)
    
    try:
        # Ensure database directories exist
        DatabaseConfig.ensure_directories()
        
        # Step 1: Clean up old data
        clean_databases()
        
        # Step 2: Create Echo project structure
        echo_project_id, workstream_ids = create_echo_project()
        
        # Step 3: Create realistic sessions
        session_ids = create_realistic_sessions(echo_project_id, workstream_ids)
        
        # Step 4: Update rollup data
        rollup_data = update_project_rollups(echo_project_id, workstream_ids, session_ids)
        
        print("\n" + "="*50)
        print("✅ Echo test data setup completed successfully!")
        print(f"\nCreated:")
        print(f"  • 1 parent project (Echo)")
        print(f"  • {len(workstream_ids)} workstreams")
        print(f"  • {len(session_ids)} realistic sessions")
        print(f"  • {rollup_data['total_hours']:.1f} total hours of work")
        print(f"  • {rollup_data['completion_percentage']:.0%} completion rate")
        
        print(f"\nProject structure ready for intelligence testing!")
        print(f"You can now test weekly report generation with:")
        print(f"  • Workstream summaries for each workstream")
        print(f"  • Project status reports for the Echo project")
        
    except Exception as e:
        print(f"\n❌ Setup failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()