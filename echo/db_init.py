"""
Database initialization module.

This module registers SQLite adapters and converters for datetime handling.
It must be imported before any other modules that create SQLite connections.
"""

import sqlite3
from datetime import datetime


def adapt_datetime_iso(val):
    """Adapter for datetime objects to ISO format for SQLite storage."""
    return val.isoformat()


def convert_timestamp_iso(val):
    """Convert ISO timestamp string back to datetime object."""
    try:
        # Handle both ISO format (with T) and SQLite format (with space)
        val_str = val.decode('utf-8') if isinstance(val, bytes) else str(val)
        
        # Try ISO format first (YYYY-MM-DDTHH:MM:SS)
        if 'T' in val_str:
            return datetime.fromisoformat(val_str)
        # Try SQLite format (YYYY-MM-DD HH:MM:SS)
        elif ' ' in val_str:
            return datetime.strptime(val_str, '%Y-%m-%d %H:%M:%S')
        # Handle date-only format
        else:
            return datetime.strptime(val_str, '%Y-%m-%d')
    except (ValueError, AttributeError) as e:
        # If parsing fails, return the original string
        return val_str


def initialize_db_adapters():
    """Register datetime adapters and converters for SQLite."""
    sqlite3.register_adapter(datetime, adapt_datetime_iso)
    sqlite3.register_converter("timestamp", convert_timestamp_iso)


# Register adapters on module import
initialize_db_adapters()