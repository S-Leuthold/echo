#!/usr/bin/env python3
"""
Add Realistic Sessions to Echo Project

Create realistic session data for the Echo project workstreams.
"""

import sqlite3
from datetime import datetime, date, timedelta
from pathlib import Path
import sys
import uuid

# Add the project root to the path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

from echo.config.database import DatabaseConfig


def update_workstreams():
    """Update workstream names and categories to be more realistic."""
    print("📝 Updating workstreams...")
    
    db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(db_path) as conn:
        cursor = conn.cursor()
        
        # Delete existing workstreams
        cursor.execute("DELETE FROM projects WHERE parent_id = '3b354fdc-6e74-449a-8d36-966211a3f9e2'")
        
        # Create new workstreams with proper categories
        workstreams = [
            {
                'id': str(uuid.uuid4()),
                'name': 'Backend Intelligence System',
                'category': 'software',
                'description': 'Core Python backend with LLM integration, weekly report generation, and database schema management.'
            },
            {
                'id': str(uuid.uuid4()),
                'name': 'Frontend Integration & UI',
                'category': 'software',
                'description': 'Next.js frontend with React hooks for intelligence APIs, performance optimization, and UI enhancements.'
            },
            {
                'id': str(uuid.uuid4()),
                'name': 'Testing & Documentation',
                'category': 'admin',
                'description': 'Comprehensive test coverage, API documentation, and deployment preparation.'
            }
        ]
        
        workstream_ids = []
        for ws in workstreams:
            cursor.execute("""
                INSERT INTO projects (id, name, parent_id, category, description, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, 'active', datetime('now'), datetime('now'))
            """, (ws['id'], ws['name'], '3b354fdc-6e74-449a-8d36-966211a3f9e2', ws['category'], ws['description']))
            workstream_ids.append(ws['id'])
            print(f"  ✅ Created workstream: {ws['name']}")
        
        conn.commit()
        return workstream_ids


def add_sessions(workstream_ids):
    """Add realistic sessions to workstreams."""
    print("📝 Adding realistic sessions...")
    
    db_path = DatabaseConfig.get_projects_db_path()
    
    # Session templates matching our recent work
    sessions = [
        # Backend sessions (workstream 0)
        {
            'workstream': 0,
            'days_ago': 7,
            'hours': 3.5,
            'notes': 'Implemented database migration scripts for intelligence tables with proper indexing'
        },
        {
            'workstream': 0,
            'days_ago': 6,
            'hours': 4.2,
            'notes': 'Integrated Claude API for weekly report generation with structured prompts'
        },
        {
            'workstream': 0,
            'days_ago': 5,
            'hours': 5.1,
            'notes': 'Built WeeklyReportGenerator service with two-tier report system'
        },
        {
            'workstream': 0,
            'days_ago': 4,
            'hours': 2.8,
            'notes': 'Created FastAPI routers for intelligence endpoints with validation'
        },
        
        # Frontend sessions (workstream 1)
        {
            'workstream': 1,
            'days_ago': 3,
            'hours': 3.7,
            'notes': 'Developed React hooks for consuming weekly report APIs'
        },
        {
            'workstream': 1,
            'days_ago': 2,
            'hours': 4.5,
            'notes': 'Implemented lazy loading and code splitting for performance'
        },
        {
            'workstream': 1,
            'days_ago': 1,
            'hours': 2.1,
            'notes': 'Integrated intelligence hooks into ProjectDetailModal'
        },
        
        # Testing sessions (workstream 2)
        {
            'workstream': 2,
            'days_ago': 8,
            'hours': 3.2,
            'notes': 'Created comprehensive test suite for intelligence APIs'
        },
        {
            'workstream': 2,
            'days_ago': 9,
            'hours': 2.6,
            'notes': 'Enhanced API documentation with OpenAPI schemas'
        }
    ]
    
    with sqlite3.connect(db_path) as conn:
        cursor = conn.cursor()
        
        for session in sessions:
            session_id = str(uuid.uuid4())
            workstream_id = workstream_ids[session['workstream']]
            
            # Calculate session times
            session_date = date.today() - timedelta(days=session['days_ago'])
            start_time = datetime.combine(session_date, datetime.min.time().replace(hour=9, minute=30))
            end_time = start_time + timedelta(hours=session['hours'])
            duration_minutes = int(session['hours'] * 60)
            
            cursor.execute("""
                INSERT INTO sessions (id, project_id, started_at, ended_at, notes, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (
                session_id,
                workstream_id,
                start_time.isoformat(),
                end_time.isoformat(),
                session['notes'],
                start_time.isoformat()
            ))
            
            print(f"  ✅ Added session: {session['notes'][:50]}... ({session['hours']}h)")
        
        conn.commit()


def main():
    """Main function to add sessions."""
    print("🔧 Adding Echo project sessions...")
    print("="*50)
    
    try:
        # Update workstreams
        workstream_ids = update_workstreams()
        
        # Add sessions
        add_sessions(workstream_ids)
        
        # Show summary
        db_path = DatabaseConfig.get_projects_db_path()
        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()
            
            cursor.execute("""
                SELECT COUNT(*) FROM sessions s
                JOIN projects w ON s.project_id = w.id
                WHERE w.parent_id = '3b354fdc-6e74-449a-8d36-966211a3f9e2'
            """)
            session_count = cursor.fetchone()[0]
            
            cursor.execute("""
                SELECT SUM(minutes) / 60.0 FROM sessions s
                JOIN projects w ON s.project_id = w.id
                WHERE w.parent_id = '3b354fdc-6e74-449a-8d36-966211a3f9e2'
            """)
            total_hours = cursor.fetchone()[0] or 0
        
        print("\n" + "="*50)
        print("✅ Sessions added successfully!")
        print(f"  • Total sessions: {session_count}")
        print(f"  • Total hours: {total_hours:.1f}")
        
    except Exception as e:
        print(f"\n❌ Failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()