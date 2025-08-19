#!/usr/bin/env python3
"""
Update Session Dates

Update existing session dates to be more recent for testing weekly summaries.
"""

import sqlite3
from datetime import datetime, date, timedelta
from pathlib import Path
import sys

# Add the project root to the path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

from echo.config.database import DatabaseConfig


def update_session_dates():
    """Update session dates to be within the current and last week."""
    print("📅 Updating session dates to recent weeks...")
    
    db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(db_path) as conn:
        cursor = conn.cursor()
        
        # Get all sessions
        cursor.execute("""
            SELECT id, started_at, ended_at, project_id 
            FROM sessions 
            ORDER BY started_at
        """)
        sessions = cursor.fetchall()
        
        print(f"Found {len(sessions)} sessions to update")
        
        # Calculate new dates - spread across last 2 weeks
        today = date.today()
        days_back = 14  # Start from 2 weeks ago
        
        for i, session in enumerate(sessions):
            session_id, old_start, old_end, project_id = session
            
            # Parse old times to get duration
            old_start_dt = datetime.fromisoformat(old_start)
            old_end_dt = datetime.fromisoformat(old_end)
            duration = old_end_dt - old_start_dt
            
            # Calculate new date (spread sessions across 2 weeks)
            days_ago = days_back - (i * 2)  # Every 2 days
            if days_ago < 0:
                days_ago = 0  # Don't go into future
            
            new_date = today - timedelta(days=days_ago)
            
            # Keep same time of day
            new_start = datetime.combine(
                new_date, 
                old_start_dt.time()
            )
            new_end = new_start + duration
            
            # Update the session
            cursor.execute("""
                UPDATE sessions 
                SET started_at = ?, ended_at = ?
                WHERE id = ?
            """, (new_start.isoformat(), new_end.isoformat(), session_id))
            
            print(f"  ✅ Updated session {i+1}: {new_date.strftime('%Y-%m-%d')}")
        
        conn.commit()
        
        # Show summary of updated dates
        cursor.execute("""
            SELECT 
                DATE(started_at) as session_date,
                COUNT(*) as session_count,
                SUM(minutes) / 60.0 as total_hours
            FROM sessions
            GROUP BY DATE(started_at)
            ORDER BY session_date DESC
        """)
        
        print("\n📊 Updated session distribution:")
        for row in cursor.fetchall():
            session_date, count, hours = row
            print(f"  {session_date}: {count} sessions, {hours:.1f} hours")


def main():
    """Main function."""
    print("🔧 Updating session dates...")
    print("="*50)
    
    try:
        update_session_dates()
        
        print("\n" + "="*50)
        print("✅ Session dates updated successfully!")
        print("Sessions are now spread across the last 2 weeks")
        
    except Exception as e:
        print(f"\n❌ Update failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()