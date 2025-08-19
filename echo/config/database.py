"""
Database Configuration

Centralized database path configuration for the Echo project.
Ensures consistent database locations across all modules.
"""

from pathlib import Path
from typing import Optional
import os
import logging

logger = logging.getLogger(__name__)

class DatabaseConfig:
    """Central database configuration manager."""
    
    # Base directories
    PROJECT_ROOT = Path(__file__).parent.parent.parent
    DATA_DIR = PROJECT_ROOT / "data"
    CURRENT_DIR = DATA_DIR / "current"
    BACKUPS_DIR = DATA_DIR / "backups"
    TEST_DIR = DATA_DIR / "test"
    
    # Database file paths
    SESSION_DB = CURRENT_DIR / "session_intelligence.db"
    PROJECTS_DB = CURRENT_DIR / "clean_projects.db"
    
    # Test database paths
    TEST_SESSION_DB = TEST_DIR / "test_session_intelligence.db"
    TEST_PROJECTS_DB = TEST_DIR / "test_clean_projects.db"
    TEST_CONSTRAINTS_DB = TEST_DIR / "test_constraints.db"
    TEST_EDGE_CASES_DB = TEST_DIR / "test_edge_cases.db"
    
    # Other data files
    QUOTES_DB = DATA_DIR / "quote_db.json"
    
    @classmethod
    def ensure_directories(cls) -> None:
        """Create necessary directories if they don't exist."""
        for directory in [cls.DATA_DIR, cls.CURRENT_DIR, cls.BACKUPS_DIR, cls.TEST_DIR]:
            directory.mkdir(parents=True, exist_ok=True)
            logger.debug(f"Ensured directory exists: {directory}")
    
    @classmethod
    def get_session_db_path(cls, test_mode: bool = False) -> str:
        """Get the session database path."""
        cls.ensure_directories()
        if test_mode:
            return str(cls.TEST_SESSION_DB)
        return str(cls.SESSION_DB)
    
    @classmethod
    def get_projects_db_path(cls, test_mode: bool = False) -> str:
        """Get the projects database path."""
        cls.ensure_directories()
        if test_mode:
            return str(cls.TEST_PROJECTS_DB)
        return str(cls.PROJECTS_DB)
    
    @classmethod
    def get_backup_path(cls, db_name: str, timestamp: Optional[str] = None) -> str:
        """Get a backup file path."""
        cls.ensure_directories()
        if timestamp is None:
            from datetime import datetime
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        
        backup_name = f"backup_{db_name}_{timestamp}.db"
        return str(cls.BACKUPS_DIR / backup_name)
    
    @classmethod
    def migrate_legacy_databases(cls) -> None:
        """Migrate databases from legacy locations to current structure."""
        cls.ensure_directories()
        
        # Check for legacy database locations
        legacy_session_db = cls.DATA_DIR / "session_intelligence.db"
        legacy_projects_db = cls.DATA_DIR / "clean_projects.db"
        
        # Move session database if it exists at legacy location
        if legacy_session_db.exists() and not cls.SESSION_DB.exists():
            logger.info(f"Migrating session database: {legacy_session_db} -> {cls.SESSION_DB}")
            legacy_session_db.rename(cls.SESSION_DB)
        
        # Move projects database if it exists at legacy location
        if legacy_projects_db.exists() and not cls.PROJECTS_DB.exists():
            logger.info(f"Migrating projects database: {legacy_projects_db} -> {cls.PROJECTS_DB}")
            legacy_projects_db.rename(cls.PROJECTS_DB)
    
    @classmethod
    def validate_setup(cls) -> bool:
        """Validate that database setup is correct."""
        try:
            cls.ensure_directories()
            cls.migrate_legacy_databases()
            
            # Check if critical databases exist or can be created
            if not cls.SESSION_DB.exists():
                logger.warning(f"Session database not found at: {cls.SESSION_DB}")
            
            if not cls.PROJECTS_DB.exists():
                logger.warning(f"Projects database not found at: {cls.PROJECTS_DB}")
            
            return True
        except Exception as e:
            logger.error(f"Database setup validation failed: {e}")
            return False

# Environment-specific overrides
if os.getenv("ECHO_TEST_MODE") == "true":
    DatabaseConfig.SESSION_DB = DatabaseConfig.TEST_SESSION_DB
    DatabaseConfig.PROJECTS_DB = DatabaseConfig.TEST_PROJECTS_DB