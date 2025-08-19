# CLAUDE.md - Python Backend Development

This file provides comprehensive guidance for Claude Code when working with the Echo Python backend (`echo/` directory). The backend serves as the core planning engine with LLM integration, database management, and API services.

## Backend Architecture Overview

### Core Responsibilities
The Echo Python backend handles:
- **Planning Engine**: LLM-powered schedule generation and optimization
- **Database Management**: SQLite-based data persistence with centralized configuration
- **Email Integration**: Microsoft Graph API integration with OAuth 2.0
- **Session Tracking**: Work session management with analytics
- **Journal System**: Reflection and pattern recognition
- **Configuration Management**: YAML-based user configuration with validation

### Key Design Principles
1. **Centralized Configuration**: Use `DatabaseConfig` for all database access
2. **Type Safety**: Leverage dataclasses and type hints throughout
3. **Testability**: Design with comprehensive test coverage in mind
4. **Performance**: Efficient database queries and caching strategies
5. **Modularity**: Clean separation of concerns between modules

## Development Commands

### Running and Testing
```bash
# Navigate to project root for all commands
cd /Users/samleuthold/Desktop/echo

# Run main CLI commands
python -m echo.cli plan                 # Generate daily plan
python -m echo.cli morning              # Morning check-in
python -m echo.cli end-day              # Evening reflection

# Testing with proper coverage
python -m pytest tests/ -v                              # All tests
python -m pytest tests/test_analytics.py -v             # Specific module
python -m pytest tests/ --cov=echo --cov-report=html    # Coverage report

# Linting and formatting
black echo/                             # Code formatting
ruff echo/                             # Linting and fast fixes

# Start API server for frontend integration
python api_server.py                   # Starts FastAPI server on localhost:8000
```

### Database Management
```bash
# Database migration and setup
python scripts/migrate_to_clean_schema.py              # Schema migration
python scripts/populate_mock_database.py               # Test data population
python test_enhanced_schema.py                         # Schema validation

# Database testing
python -m pytest tests/test_database_config.py -v      # Config testing
```

## Database Configuration Patterns

### Using DatabaseConfig (Required)
Always use the centralized database configuration instead of hardcoded paths:

```python
# Correct pattern - USE THIS
from echo.config.database import DatabaseConfig

class SessionService:
    def __init__(self, test_mode: bool = False):
        self.db_path = DatabaseConfig.get_session_db_path(test_mode=test_mode)
    
    def get_sessions(self):
        with sqlite3.connect(self.db_path) as conn:
            return conn.execute("SELECT * FROM sessions").fetchall()

# Correct pattern for projects database
def get_projects():
    db_path = DatabaseConfig.get_projects_db_path()
    with sqlite3.connect(db_path) as conn:
        return conn.execute("SELECT * FROM projects").fetchall()
```

### Avoiding Anti-Patterns
```python
# WRONG - Never use hardcoded paths
# BAD: db_path = "data/session_intelligence.db"
# BAD: db_path = f"{os.path.expanduser('~')}/echo/data/current/projects.db"

# WRONG - Never concatenate paths manually
# BAD: db_path = os.path.join("data", "current", "sessions.db")

# CORRECT - Always use DatabaseConfig
db_path = DatabaseConfig.get_session_db_path()
```

### Test Database Patterns
```python
import pytest
from echo.config.database import DatabaseConfig

class TestProjectService:
    @pytest.fixture(autouse=True)
    def setup_test_db(self):
        """Ensure clean test database for each test."""
        DatabaseConfig.ensure_directories()
        # Test database is automatically used when test_mode=True
        
    def test_project_creation(self):
        service = ProjectService(test_mode=True)  # Uses test database
        project = service.create_project("Test Project")
        assert project.name == "Test Project"
```

## LLM Integration Patterns

### Using the LLM Factory
Echo uses a factory pattern for LLM integration supporting multiple providers:

```python
from echo.llm.factory import LLMFactory
from echo.llm.base import LLMProvider

def generate_plan_with_ai(context: str, provider: str = "anthropic") -> str:
    """Generate planning response using specified LLM provider."""
    llm_client = LLMFactory.create_client(provider)
    
    response = llm_client.generate(
        prompt=f"Generate a daily plan based on: {context}",
        max_tokens=1000,
        temperature=0.7
    )
    
    return response.content

# Async pattern for better performance
async def generate_plan_async(context: str) -> str:
    llm_client = LLMFactory.create_client("anthropic")
    response = await llm_client.generate_async(
        prompt=f"Generate a daily plan based on: {context}",
        max_tokens=1000
    )
    return response.content
```

### Prompt Management
Use the structured prompt system for consistent AI interactions:

```python
from echo.prompts.unified_planning import PlanningPromptBuilder

def create_planning_prompt(config, email_summary, journal_context):
    """Create structured planning prompt with context."""
    builder = PlanningPromptBuilder()
    
    prompt = builder.add_user_context(config)\
                   .add_email_context(email_summary)\
                   .add_journal_context(journal_context)\
                   .build()
    
    return prompt
```

## Data Models and Type Safety

### Using Dataclasses Effectively
Follow established patterns for type-safe data models:

```python
from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from datetime import datetime, date

@dataclass
class Project:
    """Project representation with comprehensive metadata."""
    id: Optional[int] = None
    name: str = ""
    description: str = ""
    status: str = "active"  # active, paused, completed, archived
    priority: int = 1  # 1-5 scale
    category: str = "general"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    metadata: Dict[str, Any] = field(default_factory=dict)
    
    def __post_init__(self):
        """Ensure timestamps are set properly."""
        if self.created_at is None:
            self.created_at = datetime.now()
        if self.updated_at is None:
            self.updated_at = datetime.now()

@dataclass
class SessionData:
    """Session tracking with analytics metadata."""
    session_id: str
    start_time: datetime
    end_time: Optional[datetime] = None
    project_id: Optional[int] = None
    focus_area: str = ""
    productivity_score: Optional[float] = None
    notes: str = ""
    tags: List[str] = field(default_factory=list)
```

### Model Validation Patterns
```python
from typing import List
import logging

def validate_project_data(project: Project) -> List[str]:
    """Validate project data and return list of errors."""
    errors = []
    
    if not project.name.strip():
        errors.append("Project name cannot be empty")
    
    if project.priority not in range(1, 6):
        errors.append("Priority must be between 1 and 5")
    
    if project.status not in ["active", "paused", "completed", "archived"]:
        errors.append(f"Invalid status: {project.status}")
    
    return errors

def create_project_safely(project_data: dict) -> Optional[Project]:
    """Create project with validation and error handling."""
    try:
        project = Project(**project_data)
        errors = validate_project_data(project)
        
        if errors:
            logging.error(f"Project validation failed: {errors}")
            return None
            
        return project
    except Exception as e:
        logging.error(f"Failed to create project: {e}")
        return None
```

## Email Integration Patterns

### OAuth Token Management
Handle Microsoft Graph API authentication robustly:

```python
from echo.email_processor import EmailProcessor
import logging

def process_emails_safely():
    """Process emails with proper error handling."""
    processor = EmailProcessor()
    
    try:
        # Check token status before processing
        if not processor.check_token_status():
            logging.warning("Token expired or invalid, attempting refresh")
            if not processor.refresh_token():
                logging.error("Token refresh failed, skipping email processing")
                return []
        
        emails = processor.get_recent_emails(days=1)
        processed = processor.extract_action_items(emails)
        
        return processed
        
    except Exception as e:
        logging.error(f"Email processing failed: {e}")
        return []
```

### Email Data Processing
```python
from dataclasses import dataclass
from typing import List, Optional
from datetime import datetime

@dataclass
class EmailActionItem:
    """Extracted action item from email processing."""
    subject: str
    sender: str
    due_date: Optional[datetime] = None
    priority: int = 3
    category: str = "email"
    description: str = ""
    email_id: str = ""

def extract_email_insights(emails: List[dict]) -> List[EmailActionItem]:
    """Extract actionable insights from email data."""
    action_items = []
    
    for email in emails:
        # Use LLM to extract action items
        llm_client = LLMFactory.create_client("anthropic")
        
        prompt = f"""
        Extract action items from this email:
        Subject: {email['subject']}
        From: {email['sender']}
        Body: {email['body'][:500]}...
        
        Return structured action items with priorities.
        """
        
        response = llm_client.generate(prompt, max_tokens=300)
        # Parse response and create EmailActionItem objects
        # Implementation depends on response format
    
    return action_items
```

## Session Management & Analytics

### Session Tracking Patterns
```python
from echo.session import SessionManager
from echo.analytics import AnalyticsEngine
from echo.config.database import DatabaseConfig

class EnhancedSessionManager:
    def __init__(self):
        self.db_path = DatabaseConfig.get_session_db_path()
        self.analytics = AnalyticsEngine()
    
    def start_session(self, project_id: int, focus_area: str) -> str:
        """Start a new work session with analytics tracking."""
        session_id = self._generate_session_id()
        
        session_data = {
            'session_id': session_id,
            'project_id': project_id,
            'focus_area': focus_area,
            'start_time': datetime.now(),
            'status': 'active'
        }
        
        self._save_session(session_data)
        self.analytics.track_session_start(session_id, project_id)
        
        return session_id
    
    def end_session(self, session_id: str, productivity_score: float = None):
        """End session and calculate analytics."""
        session = self._get_session(session_id)
        if not session:
            raise ValueError(f"Session {session_id} not found")
        
        end_time = datetime.now()
        duration = end_time - session['start_time']
        
        # Calculate productivity metrics
        if productivity_score is None:
            productivity_score = self.analytics.calculate_productivity_score(
                duration, session['focus_area']
            )
        
        self._update_session(session_id, {
            'end_time': end_time,
            'duration': duration.total_seconds(),
            'productivity_score': productivity_score,
            'status': 'completed'
        })
        
        self.analytics.track_session_completion(session_id, productivity_score)
```

## Error Handling & Logging

### Comprehensive Error Handling
```python
import logging
from typing import Optional, Union
from functools import wraps

# Configure logging for the module
logger = logging.getLogger(__name__)

def handle_database_errors(func):
    """Decorator for consistent database error handling."""
    @wraps(func)
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except sqlite3.Error as e:
            logger.error(f"Database error in {func.__name__}: {e}")
            raise DatabaseError(f"Database operation failed: {e}")
        except Exception as e:
            logger.error(f"Unexpected error in {func.__name__}: {e}")
            raise
    return wrapper

class DatabaseError(Exception):
    """Custom exception for database-related errors."""
    pass

@handle_database_errors
def get_project_by_id(project_id: int) -> Optional[Project]:
    """Get project with comprehensive error handling."""
    db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(db_path) as conn:
        cursor = conn.execute(
            "SELECT * FROM projects WHERE id = ?", 
            (project_id,)
        )
        row = cursor.fetchone()
        
        if row:
            return Project(**dict(row))
        return None
```

### Logging Best Practices
```python
import logging
from datetime import datetime

# Module-level logger configuration
logger = logging.getLogger(__name__)

def setup_module_logging():
    """Configure logging for the module."""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            logging.FileHandler('echo.log'),
            logging.StreamHandler()
        ]
    )

def log_operation_metrics(operation_name: str, duration: float, success: bool):
    """Log operation metrics for performance monitoring."""
    logger.info(
        f"Operation: {operation_name}, "
        f"Duration: {duration:.2f}s, "
        f"Success: {success}, "
        f"Timestamp: {datetime.now().isoformat()}"
    )

def log_user_action(action: str, details: dict):
    """Log user actions for analytics and debugging."""
    logger.info(f"User action: {action}, Details: {details}")
```

## Testing Patterns

### Comprehensive Test Structure
```python
import pytest
import sqlite3
from unittest.mock import Mock, patch
from echo.config.database import DatabaseConfig

class TestProjectService:
    """Comprehensive test suite for project service."""
    
    @pytest.fixture(autouse=True)
    def setup_test_environment(self):
        """Set up clean test environment for each test."""
        # Ensure test database directory exists
        DatabaseConfig.ensure_directories()
        
        # Clean test database before each test
        test_db_path = DatabaseConfig.get_projects_db_path(test_mode=True)
        with sqlite3.connect(test_db_path) as conn:
            conn.execute("DELETE FROM projects")
            conn.commit()
    
    def test_create_project_success(self):
        """Test successful project creation."""
        service = ProjectService(test_mode=True)
        project_data = {
            'name': 'Test Project',
            'description': 'Test description',
            'priority': 3
        }
        
        project = service.create_project(project_data)
        
        assert project is not None
        assert project.name == 'Test Project'
        assert project.priority == 3
        assert project.status == 'active'  # Default status
    
    def test_create_project_validation_error(self):
        """Test project creation with invalid data."""
        service = ProjectService(test_mode=True)
        invalid_data = {
            'name': '',  # Empty name should fail
            'priority': 10  # Invalid priority
        }
        
        with pytest.raises(ValidationError):
            service.create_project(invalid_data)
    
    @patch('echo.llm.factory.LLMFactory.create_client')
    def test_ai_enhanced_project_creation(self, mock_llm):
        """Test AI-enhanced project creation with mocked LLM."""
        mock_client = Mock()
        mock_client.generate.return_value.content = "Enhanced project description"
        mock_llm.return_value = mock_client
        
        service = ProjectService(test_mode=True)
        project = service.create_ai_enhanced_project("Basic description")
        
        assert "Enhanced" in project.description
        mock_client.generate.assert_called_once()
```

### Integration Testing Patterns
```python
import pytest
from echo.config.database import DatabaseConfig
from echo.api.main import app
from fastapi.testclient import TestClient

class TestAPIIntegration:
    """Test API integration with database."""
    
    @pytest.fixture
    def client(self):
        """Create test client with test database."""
        # Set test mode for the application
        app.dependency_overrides = {}
        return TestClient(app)
    
    def test_project_crud_workflow(self, client):
        """Test complete CRUD workflow through API."""
        # Create project
        project_data = {
            'name': 'Integration Test Project',
            'description': 'Testing full workflow'
        }
        
        response = client.post('/api/projects/', json=project_data)
        assert response.status_code == 201
        project = response.json()
        project_id = project['id']
        
        # Read project
        response = client.get(f'/api/projects/{project_id}')
        assert response.status_code == 200
        retrieved_project = response.json()
        assert retrieved_project['name'] == project_data['name']
        
        # Update project
        update_data = {'status': 'completed'}
        response = client.patch(f'/api/projects/{project_id}', json=update_data)
        assert response.status_code == 200
        
        # Delete project
        response = client.delete(f'/api/projects/{project_id}')
        assert response.status_code == 204
```

## Performance Optimization

### Database Optimization Patterns
```python
from echo.config.database import DatabaseConfig
import sqlite3
from typing import List, Dict, Any

def optimize_database_queries():
    """Implement database optimization patterns."""
    db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(db_path) as conn:
        # Enable foreign key constraints
        conn.execute("PRAGMA foreign_keys = ON")
        
        # Optimize SQLite settings for performance
        conn.execute("PRAGMA journal_mode = WAL")  # Write-Ahead Logging
        conn.execute("PRAGMA synchronous = NORMAL")  # Balance safety/performance
        conn.execute("PRAGMA cache_size = 10000")  # Increase cache
        conn.execute("PRAGMA temp_store = MEMORY")  # In-memory temp tables

def batch_database_operations(operations: List[Dict[str, Any]]):
    """Perform batch database operations efficiently."""
    db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(db_path) as conn:
        conn.execute("BEGIN TRANSACTION")
        try:
            for op in operations:
                conn.execute(op['query'], op['params'])
            conn.execute("COMMIT")
        except Exception:
            conn.execute("ROLLBACK")
            raise

def create_database_indices():
    """Create optimized database indices."""
    db_path = DatabaseConfig.get_projects_db_path()
    
    with sqlite3.connect(db_path) as conn:
        # Index for common queries
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_projects_status_updated 
            ON projects(status, updated_at DESC)
        """)
        
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_sessions_project_start_time 
            ON sessions(project_id, start_time DESC)
        """)
```

### Caching Strategies
```python
from functools import lru_cache
from typing import Optional
import time

class ProjectCache:
    """Simple caching for frequently accessed data."""
    
    def __init__(self, ttl: int = 300):  # 5 minutes TTL
        self.cache = {}
        self.ttl = ttl
    
    def get(self, key: str) -> Optional[Any]:
        """Get cached value if not expired."""
        if key in self.cache:
            value, timestamp = self.cache[key]
            if time.time() - timestamp < self.ttl:
                return value
            else:
                del self.cache[key]
        return None
    
    def set(self, key: str, value: Any):
        """Set cached value with timestamp."""
        self.cache[key] = (value, time.time())

# Global cache instance
project_cache = ProjectCache()

@lru_cache(maxsize=128)
def get_user_config(config_path: str) -> dict:
    """Cache user configuration to avoid repeated file reads."""
    with open(config_path, 'r') as f:
        return yaml.safe_load(f)
```

## Module-Specific Guidelines

### Configuration Management (`echo/config/`)
- Always use `DatabaseConfig` for database paths
- Validate configuration on startup
- Support environment-specific overrides
- Implement graceful fallbacks for missing config

### LLM Integration (`echo/llm/`)
- Use factory pattern for provider abstraction
- Implement retry logic for API failures
- Add token usage tracking and limits
- Cache responses when appropriate

### API Layer (`echo/api/`)
- Follow FastAPI best practices with dependency injection
- Implement comprehensive request/response validation
- Add proper error handling and status codes
- Include API versioning for breaking changes

### Core Modules (`echo/*.py`)
- Maintain clean separation of concerns
- Use type hints consistently
- Implement comprehensive logging
- Design for testability with dependency injection

This backend development guide ensures consistent, high-quality Python code that integrates seamlessly with the broader Echo ecosystem while maintaining performance, reliability, and maintainability standards.