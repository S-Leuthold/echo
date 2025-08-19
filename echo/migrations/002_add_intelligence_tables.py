"""
Database Migration: Add Intelligence Tables
Version: 002
Purpose: Add session_analyses and project_reports tables for AI-powered project intelligence

This migration adds:
- session_analyses: Store AI-generated insights from work sessions
- project_reports: Store weekly/monthly project intelligence reports
- Performance indexes and constraints
- Triggers for data integrity and staleness management
"""

import sqlite3
import logging
from datetime import datetime
from typing import Optional

logger = logging.getLogger(__name__)


class IntelligenceMigration:
    """Migration class for adding intelligence tables."""
    
    VERSION = "002"
    DESCRIPTION = "Add session_analyses and project_reports tables"
    
    def __init__(self, db_path: str):
        self.db_path = db_path
        
    def up(self) -> bool:
        """Apply the migration - add intelligence tables."""
        try:
            with sqlite3.connect(self.db_path) as conn:
                conn.execute("PRAGMA foreign_keys = ON")
                
                logger.info("Creating session_analyses table...")
                self._create_session_analyses_table(conn)
                
                logger.info("Creating project_reports table...")
                self._create_project_reports_table(conn)
                
                logger.info("Creating performance indexes...")
                self._create_indexes(conn)
                
                logger.info("Creating triggers...")
                self._create_triggers(conn)
                
                # Record migration
                self._record_migration(conn)
                
                conn.commit()
                logger.info(f"Migration {self.VERSION} applied successfully")
                return True
                
        except Exception as e:
            logger.error(f"Migration {self.VERSION} failed: {e}")
            return False
    
    def down(self) -> bool:
        """Rollback the migration - remove intelligence tables."""
        try:
            with sqlite3.connect(self.db_path) as conn:
                # Drop tables (cascades will handle dependencies)
                conn.execute("DROP TABLE IF EXISTS project_reports")
                conn.execute("DROP TABLE IF EXISTS session_analyses")
                
                # Remove migration record
                conn.execute(
                    "DELETE FROM schema_migrations WHERE version = ?", 
                    (self.VERSION,)
                )
                
                conn.commit()
                logger.info(f"Migration {self.VERSION} rolled back successfully")
                return True
                
        except Exception as e:
            logger.error(f"Migration {self.VERSION} rollback failed: {e}")
            return False
    
    def _create_session_analyses_table(self, conn: sqlite3.Connection):
        """Create the session_analyses table."""
        conn.execute("""
            CREATE TABLE IF NOT EXISTS session_analyses (
                -- Primary keys and references
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                parent_project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
                
                -- AI-generated content
                summary TEXT NOT NULL,
                detailed_analysis TEXT,
                key_insights TEXT NOT NULL,
                extracted_keywords TEXT NOT NULL,
                sentiment_score REAL,
                productivity_score REAL,
                focus_score REAL,
                
                -- Technical accomplishments and decisions
                technical_decisions TEXT,
                code_patterns_identified TEXT,
                bugs_resolved TEXT,
                features_implemented TEXT,
                
                -- AI metadata
                model_version TEXT NOT NULL,
                model_temperature REAL NOT NULL DEFAULT 0.7,
                confidence_score REAL NOT NULL,
                processing_time_ms INTEGER,
                token_count INTEGER,
                
                -- Temporal tracking
                analysis_date DATE NOT NULL,
                week_number INTEGER GENERATED ALWAYS AS (CAST(strftime('%W', analysis_date) AS INTEGER)) STORED,
                month_number INTEGER GENERATED ALWAYS AS (CAST(strftime('%m', analysis_date) AS INTEGER)) STORED,
                quarter INTEGER GENERATED ALWAYS AS ((CAST(strftime('%m', analysis_date) AS INTEGER) + 2) / 3) STORED,
                
                -- Cache and versioning
                is_stale BOOLEAN NOT NULL DEFAULT FALSE,
                regeneration_trigger TEXT,
                previous_version_id TEXT REFERENCES session_analyses(id),
                
                -- Timestamps
                generated_at TIMESTAMP NOT NULL,
                expires_at TIMESTAMP,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                -- Constraints
                UNIQUE(session_id, model_version),
                CHECK (confidence_score >= 0 AND confidence_score <= 1),
                CHECK (sentiment_score >= -1 AND sentiment_score <= 1),
                CHECK (productivity_score >= 0 AND productivity_score <= 1),
                CHECK (focus_score >= 0 AND focus_score <= 1),
                CHECK (model_temperature >= 0 AND model_temperature <= 2)
            )
        """)
    
    def _create_project_reports_table(self, conn: sqlite3.Connection):
        """Create the project_reports table."""
        conn.execute("""
            CREATE TABLE IF NOT EXISTS project_reports (
                -- Primary keys and references
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                parent_project_id TEXT REFERENCES projects(id),
                
                -- Report metadata
                report_type TEXT NOT NULL,
                period_start DATE NOT NULL,
                period_end DATE NOT NULL,
                period_label TEXT NOT NULL,
                
                -- Report content (all JSON for flexibility)
                executive_summary TEXT NOT NULL,
                detailed_report TEXT NOT NULL,
                metrics_snapshot TEXT NOT NULL,
                accomplishments TEXT NOT NULL,
                blockers TEXT NOT NULL,
                decisions_required TEXT NOT NULL,
                next_period_priorities TEXT NOT NULL,
                
                -- Hierarchical aggregations
                workstream_contributions TEXT,
                child_report_ids TEXT,
                rollup_metrics TEXT,
                
                -- AI generation metadata
                model_version TEXT NOT NULL,
                confidence_score REAL NOT NULL,
                data_completeness REAL NOT NULL,
                generation_context TEXT NOT NULL,
                source_session_count INTEGER NOT NULL,
                source_data_hours REAL NOT NULL,
                
                -- Caching and expiry
                cache_key TEXT NOT NULL,
                is_draft BOOLEAN NOT NULL DEFAULT FALSE,
                is_stale BOOLEAN NOT NULL DEFAULT FALSE,
                regeneration_reason TEXT,
                expires_at TIMESTAMP,
                
                -- User interactions
                user_feedback_score INTEGER,
                user_edits TEXT,
                view_count INTEGER NOT NULL DEFAULT 0,
                last_viewed_at TIMESTAMP,
                
                -- Timestamps
                generated_at TIMESTAMP NOT NULL,
                published_at TIMESTAMP,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                
                -- Constraints
                UNIQUE(project_id, report_type, period_start, period_end),
                CHECK (report_type IN ('daily', 'weekly_status', 'workstream_summary', 'portfolio', 'milestone')),
                CHECK (period_end >= period_start),
                CHECK (confidence_score >= 0 AND confidence_score <= 1),
                CHECK (data_completeness >= 0 AND data_completeness <= 1),
                CHECK (user_feedback_score IS NULL OR (user_feedback_score >= 1 AND user_feedback_score <= 5))
            )
        """)
    
    def _create_indexes(self, conn: sqlite3.Connection):
        """Create performance indexes."""
        # Session analyses indexes
        indexes = [
            "CREATE INDEX IF NOT EXISTS idx_session_analyses_session ON session_analyses(session_id, generated_at DESC)",
            "CREATE INDEX IF NOT EXISTS idx_session_analyses_project_date ON session_analyses(project_id, analysis_date DESC)",
            "CREATE INDEX IF NOT EXISTS idx_session_analyses_parent_week ON session_analyses(parent_project_id, week_number, analysis_date DESC)",
            "CREATE INDEX IF NOT EXISTS idx_session_analyses_stale ON session_analyses(is_stale, expires_at) WHERE is_stale = FALSE",
            "CREATE INDEX IF NOT EXISTS idx_session_analyses_confidence ON session_analyses(confidence_score DESC) WHERE confidence_score > 0.7",
            
            # Project reports indexes
            "CREATE INDEX IF NOT EXISTS idx_project_reports_project_type ON project_reports(project_id, report_type, period_end DESC)",
            "CREATE INDEX IF NOT EXISTS idx_project_reports_parent_rollup ON project_reports(parent_project_id, report_type, period_end DESC)",
            "CREATE INDEX IF NOT EXISTS idx_project_reports_cache ON project_reports(cache_key, is_stale, expires_at)",
            "CREATE INDEX IF NOT EXISTS idx_project_reports_period ON project_reports(period_start, period_end, report_type)",
            "CREATE INDEX IF NOT EXISTS idx_project_reports_draft ON project_reports(is_draft, project_id) WHERE is_draft = TRUE",
            
            # Covering index for common queries
            "CREATE INDEX IF NOT EXISTS idx_session_analyses_covering ON session_analyses(project_id, analysis_date, productivity_score, focus_score) WHERE is_stale = FALSE"
        ]
        
        for index_sql in indexes:
            conn.execute(index_sql)
    
    def _create_triggers(self, conn: sqlite3.Connection):
        """Create triggers for data integrity."""
        triggers = [
            # Auto-update timestamps
            """
            CREATE TRIGGER IF NOT EXISTS update_session_analyses_timestamp 
            AFTER UPDATE ON session_analyses
            FOR EACH ROW
            BEGIN
                UPDATE session_analyses SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
            END
            """,
            
            """
            CREATE TRIGGER IF NOT EXISTS update_project_reports_timestamp 
            AFTER UPDATE ON project_reports
            FOR EACH ROW
            BEGIN
                UPDATE project_reports SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
            END
            """,
            
            # Mark analyses as stale when session is updated
            """
            CREATE TRIGGER IF NOT EXISTS stale_analyses_on_session_update
            AFTER UPDATE ON sessions
            FOR EACH ROW
            BEGIN
                UPDATE session_analyses 
                SET is_stale = TRUE, regeneration_trigger = 'session_update'
                WHERE session_id = NEW.id AND is_stale = FALSE;
            END
            """,
            
            # Mark reports as stale when new analysis is generated
            """
            CREATE TRIGGER IF NOT EXISTS stale_reports_on_new_analysis
            AFTER INSERT ON session_analyses
            FOR EACH ROW
            BEGIN
                UPDATE project_reports 
                SET is_stale = TRUE, regeneration_reason = 'new_analysis_available'
                WHERE project_id = NEW.project_id 
                AND period_start <= NEW.analysis_date 
                AND period_end >= NEW.analysis_date
                AND is_stale = FALSE;
            END
            """
        ]
        
        for trigger_sql in triggers:
            conn.execute(trigger_sql)
    
    def _record_migration(self, conn: sqlite3.Connection):
        """Record that this migration has been applied."""
        # Create migrations table if it doesn't exist
        conn.execute("""
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version TEXT PRIMARY KEY,
                description TEXT NOT NULL,
                applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        # Record this migration
        conn.execute(
            "INSERT OR REPLACE INTO schema_migrations (version, description) VALUES (?, ?)",
            (self.VERSION, self.DESCRIPTION)
        )


def apply_migration(db_path: str) -> bool:
    """Apply the intelligence tables migration."""
    migration = IntelligenceMigration(db_path)
    return migration.up()


def rollback_migration(db_path: str) -> bool:
    """Rollback the intelligence tables migration."""
    migration = IntelligenceMigration(db_path)
    return migration.down()


if __name__ == "__main__":
    import sys
    from echo.config.database import DatabaseConfig
    
    if len(sys.argv) != 2 or sys.argv[1] not in ["up", "down"]:
        print("Usage: python 002_add_intelligence_tables.py [up|down]")
        sys.exit(1)
    
    db_path = DatabaseConfig.get_projects_db_path()
    
    if sys.argv[1] == "up":
        success = apply_migration(db_path)
        print(f"Migration {'succeeded' if success else 'failed'}")
    else:
        success = rollback_migration(db_path)
        print(f"Rollback {'succeeded' if success else 'failed'}")
    
    sys.exit(0 if success else 1)