#!/usr/bin/env python3
"""
Cleanup Old Projects

Remove duplicate and test projects, keeping only the latest properly-formatted Echo project.
"""

import sqlite3
from pathlib import Path
import sys

# Add the project root to the path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

from echo.config.database import DatabaseConfig


def cleanup_projects():
    """Remove old and duplicate projects from the database."""
    print("🧹 Cleaning up old and duplicate projects...")
    
    # Get projects database
    projects_db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(projects_db_path) as conn:
        cursor = conn.cursor()
        
        # Get all projects
        cursor.execute("SELECT id, name, description FROM projects WHERE parent_id IS NULL ORDER BY created_at DESC")
        projects = cursor.fetchall()
        
        echo_projects = []
        other_projects = []
        
        for project in projects:
            project_id, name, description = project
            if "Echo - Intelligent Daily Planning System" in name:
                echo_projects.append((project_id, name, len(description)))
            else:
                other_projects.append((project_id, name, len(description)))
        
        print(f"Found {len(echo_projects)} Echo projects and {len(other_projects)} other projects")
        
        # Keep only the first (most recent) Echo project
        projects_to_delete = []
        
        if len(echo_projects) > 1:
            # Keep the first one (most recent due to ORDER BY created_at DESC)
            keep_project = echo_projects[0]
            delete_projects = echo_projects[1:]
            
            print(f"Keeping: {keep_project[1]} (ID: {keep_project[0]}, {keep_project[2]} chars)")
            
            for project in delete_projects:
                projects_to_delete.append(project[0])
                print(f"Deleting: {project[1]} (ID: {project[0]}, {project[2]} chars)")
        
        # Delete old test projects
        test_project_keywords = ['test', 'debug', 'fresh', 'ai summary']
        for project in other_projects:
            project_id, name, desc_len = project
            if any(keyword in name.lower() for keyword in test_project_keywords):
                projects_to_delete.append(project_id)
                print(f"Deleting test project: {name} (ID: {project_id})")
        
        # Perform deletions
        if projects_to_delete:
            print(f"\nDeleting {len(projects_to_delete)} projects...")
            
            for project_id in projects_to_delete:
                # Delete sessions first (foreign key constraint)
                cursor.execute("DELETE FROM sessions WHERE project_id IN (SELECT id FROM projects WHERE parent_id = ?)", (project_id,))
                cursor.execute("DELETE FROM sessions WHERE project_id = ?", (project_id,))
                
                # Delete workstreams (child projects)
                cursor.execute("DELETE FROM projects WHERE parent_id = ?", (project_id,))
                
                # Delete the parent project
                cursor.execute("DELETE FROM projects WHERE id = ?", (project_id,))
                
                print(f"  ✅ Deleted project: {project_id}")
            
            conn.commit()
            print(f"Successfully deleted {len(projects_to_delete)} projects")
        else:
            print("No projects to delete")
        
        # Show remaining projects
        cursor.execute("SELECT id, name, LENGTH(description) as desc_len FROM projects WHERE parent_id IS NULL")
        remaining = cursor.fetchall()
        
        print(f"\n📊 Remaining projects:")
        for project in remaining:
            project_id, name, desc_len = project
            status = "✅ VALID" if desc_len <= 1000 else "❌ TOO LONG"
            print(f"  {name} ({desc_len} chars) - {status}")


def main():
    """Main cleanup function."""
    print("🔧 Starting project cleanup...")
    print("="*50)
    
    try:
        cleanup_projects()
        
        print("\n" + "="*50)
        print("✅ Project cleanup completed successfully!")
        
    except Exception as e:
        print(f"\n❌ Cleanup failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()