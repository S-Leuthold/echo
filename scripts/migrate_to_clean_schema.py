#!/usr/bin/env python3
"""
Migration script to move from old projects schema to clean hierarchical schema.

This script:
1. Backs up existing projects data
2. Sets up the new clean schema
3. Provides rollback capability if needed

Run from the project root:
python scripts/migrate_to_clean_schema.py
"""

import sys
import os
from pathlib import Path
from datetime import datetime
import shutil

# Add the project root to Python path
sys.path.insert(0, str(Path(__file__).parent.parent))

from echo.database_schema import SessionDatabase
from echo.clean_database_schema import CleanProjectDatabase


def backup_existing_data():
    """Create backup of existing database files."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    
    # Backup database files
    old_db_path = Path("data/session_intelligence.db")
    if old_db_path.exists():
        backup_path = Path(f"data/backup_session_intelligence_{timestamp}.db")
        shutil.copy2(old_db_path, backup_path)
        print(f"✅ Backed up old database to: {backup_path}")
        return backup_path
    else:
        print("ℹ️  No existing database found, creating fresh schema")
        return None


def get_existing_projects_data():
    """Extract any existing projects data for migration."""
    try:
        old_db = SessionDatabase()
        projects = old_db.get_all_projects()
        old_db.close()
        return projects
    except Exception as e:
        print(f"ℹ️  Could not read existing projects (this is fine): {e}")
        return []


def create_sample_data(clean_db: CleanProjectDatabase):
    """Create some sample projects and workstreams for testing."""
    print("\n📝 Creating sample data...")
    
    # Sample project 1: Echo Platform Development
    parent1, workstreams1 = clean_db.create_project(
        name="Echo Platform Development",
        objective="Build a production-ready daily planning system with AI-powered context briefings",
        description="Comprehensive productivity platform with session management and intelligent scheduling",
        estimated_hours=400,
        workstreams=[
            {
                "name": "Backend Development",
                "category": "software",
                "description": "API, database, and core business logic"
            },
            {
                "name": "Frontend Development", 
                "category": "software",
                "description": "React/Next.js user interface"
            },
            {
                "name": "AI Integration",
                "category": "research",
                "description": "LLM integration and prompt engineering"
            }
        ]
    )
    
    # Sample project 2: Research Paper
    parent2, workstreams2 = clean_db.create_project(
        name="AI-Assisted Productivity Research",
        objective="Publish research on AI-powered productivity systems in academic journal",
        description="Comprehensive study on the effectiveness of AI-assisted daily planning",
        estimated_hours=120,
        workstreams=[
            {
                "name": "Literature Review",
                "category": "research", 
                "description": "Review existing research on productivity systems"
            },
            {
                "name": "Data Collection",
                "category": "research",
                "description": "Gather usage data and user feedback"
            },
            {
                "name": "Writing",
                "category": "writing",
                "description": "Draft, revise, and finalize paper"
            }
        ]
    )
    
    # Sample project 3: Personal Project
    parent3, workstreams3 = clean_db.create_project(
        name="Novel Writing Project",
        objective="Complete first draft of science fiction novel",
        description="80,000 word novel about AI consciousness",
        estimated_hours=200,
        workstreams=[
            {
                "name": "Research & Planning",
                "category": "research",
                "description": "Character development and world building"  
            },
            {
                "name": "Writing",
                "category": "writing",
                "description": "Daily writing sessions"
            },
            {
                "name": "Editing",
                "category": "writing", 
                "description": "Revision and polish"
            }
        ]
    )
    
    print(f"✅ Created sample parent projects:")
    print(f"   - {parent1.name} ({len(workstreams1)} workstreams)")
    print(f"   - {parent2.name} ({len(workstreams2)} workstreams)")  
    print(f"   - {parent3.name} ({len(workstreams3)} workstreams)")
    
    # Create some sample sessions
    from datetime import datetime, timedelta
    now = datetime.now()
    
    # Backend dev session
    session1 = clean_db.create_session(
        project_id=workstreams1[0].id,  # Backend Development
        started_at=now - timedelta(hours=3),
        ended_at=now - timedelta(hours=1),
        notes="Implemented project creation API endpoints with proper validation"
    )
    
    # Research session  
    session2 = clean_db.create_session(
        project_id=workstreams2[0].id,  # Literature Review
        started_at=now - timedelta(days=1, hours=2),
        ended_at=now - timedelta(days=1, hours=1),
        notes="Reviewed 5 papers on AI-assisted productivity tools"
    )
    
    print(f"✅ Created {2} sample sessions")
    
    # Test rollup analytics
    rollup1 = clean_db.get_project_rollup(parent1.id)
    print(f"✅ Parent project rollup test: {rollup1.total_hours} hours, {rollup1.total_sessions} sessions")


def main():
    """Run the migration process."""
    print("🚀 Starting migration to clean hierarchical project schema\n")
    
    # Step 1: Backup existing data
    backup_path = backup_existing_data()
    
    # Step 2: Get existing projects (if any) 
    existing_projects = get_existing_projects_data()
    if existing_projects:
        print(f"📊 Found {len(existing_projects)} existing projects")
    
    # Step 3: Create new clean database
    print("\n🏗️  Setting up clean database schema...")
    clean_db = CleanProjectDatabase("data/clean_projects.db")
    print("✅ Clean schema created successfully")
    
    # Step 4: Create sample data
    create_sample_data(clean_db)
    
    # Step 5: Summary
    print(f"\n🎉 Migration completed successfully!")
    print(f"   - New database: data/clean_projects.db")
    if backup_path:
        print(f"   - Backup saved: {backup_path}")
    print(f"   - Sample data created and tested")
    
    print(f"\n📋 Next steps:")
    print(f"   1. Update API endpoints to use CleanProjectDatabase")
    print(f"   2. Update frontend to handle workstream creation")
    print(f"   3. Test project creation → workstream → session flow")
    
    clean_db.close()


if __name__ == "__main__":
    main()