# CLAUDE.md - FastAPI Server Development

This file provides comprehensive guidance for Claude Code when working with the Echo FastAPI server (`echo/api/` directory). The API server exposes the core Echo functionality to frontend applications with hierarchical project management, comprehensive validation, and robust error handling.

## API Architecture Overview

### Core Responsibilities
The Echo FastAPI server provides:
- **RESTful API Endpoints**: Full CRUD operations for projects, sessions, and analytics
- **Request/Response Validation**: Pydantic models for type safety and validation
- **Authentication & Authorization**: OAuth integration and session management
- **Database Integration**: Centralized database access using `DatabaseConfig`
- **Error Handling**: Comprehensive error responses with proper HTTP status codes
- **API Documentation**: Auto-generated OpenAPI documentation

### Key Design Principles
1. **Type Safety**: Pydantic models for all request/response data
2. **Validation First**: Comprehensive input validation with clear error messages
3. **Consistent Responses**: Standardized response format across all endpoints
4. **Database Consistency**: Use `DatabaseConfig` for all database operations
5. **Error Transparency**: Detailed error information for debugging
6. **Performance**: Async/await patterns and efficient database queries

## Development Commands

### Running the API Server
```bash
# Navigate to project root
cd /Users/samleuthold/Desktop/echo

# Start development server with auto-reload
python api_server.py                    # Starts on http://localhost:8000

# Start with specific configuration
python -m uvicorn echo.api.main:app --host 0.0.0.0 --port 8000 --reload

# Production mode (no auto-reload)
python -m uvicorn echo.api.main:app --host 0.0.0.0 --port 8000
```

### API Testing and Documentation
```bash
# Interactive API documentation
open http://localhost:8000/docs        # Swagger UI
open http://localhost:8000/redoc       # ReDoc

# Test API endpoints directly
python scripts/test_api_endpoints.py    # Comprehensive endpoint testing

# Run API-specific tests
python -m pytest tests/test_api_server.py -v              # Main API tests
python -m pytest tests/test_*_api.py -v                   # All API tests
```

## API Structure & Organization

### Router Organization
The API is organized into feature-based routers:

```
echo/api/
├── main.py              # FastAPI app configuration and router registration
├── dependencies.py      # Shared dependencies and dependency injection
├── utils.py            # Shared utilities and helper functions
├── models/             # Pydantic models for requests/responses
│   ├── request_models.py   # Input validation models
│   ├── response_models.py  # Output serialization models
│   └── plan_models.py      # Planning-specific models
└── routers/            # Feature-based API endpoints
    ├── projects.py         # Project CRUD operations
    ├── sessions.py         # Session management
    ├── analytics.py        # Analytics and reporting
    ├── planning.py         # Daily planning endpoints
    ├── email.py           # Email integration
    ├── config.py          # Configuration management
    ├── health.py          # Health checks
    └── llm.py             # LLM integration endpoints
```

### Main Application Setup
```python
# echo/api/main.py
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging

from .routers import (
    projects, sessions, analytics, planning, 
    email, config, health, llm
)
from .dependencies import get_database_config
from echo.config.database import DatabaseConfig

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create FastAPI application
app = FastAPI(
    title="Echo API",
    description="Intelligent daily planning system API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS configuration for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # Frontend development server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error(f"Global exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error": str(exc)}
    )

# Startup event
@app.on_event("startup")
async def startup_event():
    """Initialize database and validate configuration."""
    try:
        DatabaseConfig.validate_setup()
        logger.info("Database configuration validated successfully")
    except Exception as e:
        logger.error(f"Startup validation failed: {e}")
        raise

# Include routers with proper prefixes
app.include_router(health.router, prefix="/api", tags=["health"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(planning.router, prefix="/api/planning", tags=["planning"])
app.include_router(email.router, prefix="/api/email", tags=["email"])
app.include_router(config.router, prefix="/api/config", tags=["config"])
app.include_router(llm.router, prefix="/api/llm", tags=["llm"])
```

## Request/Response Models

### Pydantic Model Patterns
Always use Pydantic models for type safety and validation:

```python
# echo/api/models/request_models.py
from pydantic import BaseModel, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum

class ProjectStatus(str, Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    ARCHIVED = "archived"

class ProjectCreate(BaseModel):
    """Model for project creation requests."""
    name: str = Field(..., min_length=1, max_length=255, description="Project name")
    description: str = Field("", max_length=1000, description="Project description")
    priority: int = Field(3, ge=1, le=5, description="Priority level (1-5)")
    category: str = Field("general", max_length=50, description="Project category")
    status: ProjectStatus = Field(ProjectStatus.ACTIVE, description="Project status")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional metadata")
    
    @validator('name')
    def name_must_be_non_empty(cls, v):
        if not v.strip():
            raise ValueError('Project name cannot be empty or whitespace only')
        return v.strip()
    
    @validator('metadata')
    def validate_metadata(cls, v):
        # Ensure metadata doesn't contain sensitive information
        forbidden_keys = ['password', 'secret', 'token']
        for key in v.keys():
            if any(forbidden in key.lower() for forbidden in forbidden_keys):
                raise ValueError(f'Metadata key "{key}" is not allowed')
        return v

class ProjectUpdate(BaseModel):
    """Model for project update requests."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=1000)
    priority: Optional[int] = Field(None, ge=1, le=5)
    category: Optional[str] = Field(None, max_length=50)
    status: Optional[ProjectStatus] = None
    metadata: Optional[Dict[str, Any]] = None
    
    @validator('name')
    def name_must_be_non_empty(cls, v):
        if v is not None and not v.strip():
            raise ValueError('Project name cannot be empty or whitespace only')
        return v.strip() if v else v

class SessionCreate(BaseModel):
    """Model for session creation requests."""
    project_id: Optional[int] = Field(None, description="Associated project ID")
    focus_area: str = Field(..., min_length=1, max_length=255, description="Session focus area")
    planned_duration: Optional[int] = Field(None, ge=1, description="Planned duration in minutes")
    notes: str = Field("", max_length=2000, description="Session notes")
    tags: List[str] = Field(default_factory=list, description="Session tags")
    
    @validator('tags')
    def validate_tags(cls, v):
        if len(v) > 10:
            raise ValueError('Maximum 10 tags allowed')
        return [tag.strip().lower() for tag in v if tag.strip()]
```

### Response Models
```python
# echo/api/models/response_models.py
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class ProjectResponse(BaseModel):
    """Model for project API responses."""
    id: int = Field(..., description="Project ID")
    name: str = Field(..., description="Project name")
    description: str = Field(..., description="Project description")
    priority: int = Field(..., description="Priority level (1-5)")
    category: str = Field(..., description="Project category")
    status: str = Field(..., description="Project status")
    created_at: datetime = Field(..., description="Creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    metadata: Dict[str, Any] = Field(..., description="Additional metadata")
    
    class Config:
        from_attributes = True  # Enable ORM mode for SQLAlchemy compatibility
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }

class ProjectListResponse(BaseModel):
    """Model for project list responses with pagination."""
    projects: List[ProjectResponse] = Field(..., description="List of projects")
    total: int = Field(..., description="Total number of projects")
    page: int = Field(..., description="Current page number")
    page_size: int = Field(..., description="Number of items per page")
    has_next: bool = Field(..., description="Whether there are more pages")

class ErrorResponse(BaseModel):
    """Standard error response model."""
    detail: str = Field(..., description="Error message")
    error_code: Optional[str] = Field(None, description="Error code for programmatic handling")
    timestamp: datetime = Field(default_factory=datetime.now, description="Error timestamp")
    
class SuccessResponse(BaseModel):
    """Standard success response model."""
    message: str = Field(..., description="Success message")
    data: Optional[Dict[str, Any]] = Field(None, description="Additional response data")
    timestamp: datetime = Field(default_factory=datetime.now, description="Response timestamp")
```

## Router Implementation Patterns

### Project Router Example
```python
# echo/api/routers/projects.py
from fastapi import APIRouter, Depends, HTTPException, Query, Path
from typing import List, Optional
import logging

from ..models.request_models import ProjectCreate, ProjectUpdate
from ..models.response_models import ProjectResponse, ProjectListResponse, ErrorResponse
from ..dependencies import get_database_config
from echo.config.database import DatabaseConfig
import sqlite3

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/", response_model=ProjectListResponse)
async def list_projects(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    status: Optional[str] = Query(None, description="Filter by status"),
    category: Optional[str] = Query(None, description="Filter by category"),
    db_config: DatabaseConfig = Depends(get_database_config)
):
    """List projects with pagination and filtering."""
    try:
        db_path = db_config.get_projects_db_path()
        offset = (page - 1) * page_size
        
        # Build dynamic query with filters
        query = "SELECT * FROM projects WHERE 1=1"
        params = []
        
        if status:
            query += " AND status = ?"
            params.append(status)
        
        if category:
            query += " AND category = ?"
            params.append(category)
        
        query += " ORDER BY updated_at DESC LIMIT ? OFFSET ?"
        params.extend([page_size, offset])
        
        with sqlite3.connect(db_path) as conn:
            conn.row_factory = sqlite3.Row
            
            # Get filtered projects
            projects = conn.execute(query, params).fetchall()
            
            # Get total count for pagination
            count_query = query.split(" ORDER BY")[0].replace("SELECT *", "SELECT COUNT(*)")
            count_params = params[:-2]  # Remove LIMIT and OFFSET params
            total = conn.execute(count_query, count_params).fetchone()[0]
        
        project_responses = [ProjectResponse(**dict(project)) for project in projects]
        
        return ProjectListResponse(
            projects=project_responses,
            total=total,
            page=page,
            page_size=page_size,
            has_next=total > (page * page_size)
        )
    
    except Exception as e:
        logger.error(f"Failed to list projects: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve projects")

@router.post("/", response_model=ProjectResponse, status_code=201)
async def create_project(
    project: ProjectCreate,
    db_config: DatabaseConfig = Depends(get_database_config)
):
    """Create a new project."""
    try:
        db_path = db_config.get_projects_db_path()
        now = datetime.now()
        
        with sqlite3.connect(db_path) as conn:
            cursor = conn.execute("""
                INSERT INTO projects (name, description, priority, category, status, created_at, updated_at, metadata)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                project.name,
                project.description,
                project.priority,
                project.category,
                project.status.value,
                now,
                now,
                json.dumps(project.metadata)
            ))
            
            project_id = cursor.lastrowid
            
            # Fetch the created project
            conn.row_factory = sqlite3.Row
            created_project = conn.execute(
                "SELECT * FROM projects WHERE id = ?", 
                (project_id,)
            ).fetchone()
        
        logger.info(f"Created project {project_id}: {project.name}")
        return ProjectResponse(**dict(created_project))
    
    except sqlite3.IntegrityError as e:
        logger.error(f"Database integrity error creating project: {e}")
        raise HTTPException(status_code=400, detail="Project creation failed: duplicate or invalid data")
    except Exception as e:
        logger.error(f"Failed to create project: {e}")
        raise HTTPException(status_code=500, detail="Failed to create project")

@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: int = Path(..., description="Project ID"),
    db_config: DatabaseConfig = Depends(get_database_config)
):
    """Get a project by ID."""
    try:
        db_path = db_config.get_projects_db_path()
        
        with sqlite3.connect(db_path) as conn:
            conn.row_factory = sqlite3.Row
            project = conn.execute(
                "SELECT * FROM projects WHERE id = ?", 
                (project_id,)
            ).fetchone()
        
        if not project:
            raise HTTPException(status_code=404, detail=f"Project {project_id} not found")
        
        return ProjectResponse(**dict(project))
    
    except HTTPException:
        raise  # Re-raise HTTP exceptions
    except Exception as e:
        logger.error(f"Failed to get project {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve project")

@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: int = Path(..., description="Project ID"),
    updates: ProjectUpdate = None,
    db_config: DatabaseConfig = Depends(get_database_config)
):
    """Update a project."""
    try:
        db_path = db_config.get_projects_db_path()
        
        # Build dynamic update query
        update_fields = []
        params = []
        
        update_data = updates.dict(exclude_unset=True)
        for field, value in update_data.items():
            if field == 'metadata':
                update_fields.append(f"{field} = ?")
                params.append(json.dumps(value))
            else:
                update_fields.append(f"{field} = ?")
                params.append(value)
        
        if not update_fields:
            raise HTTPException(status_code=400, detail="No fields to update")
        
        update_fields.append("updated_at = ?")
        params.append(datetime.now())
        params.append(project_id)
        
        query = f"UPDATE projects SET {', '.join(update_fields)} WHERE id = ?"
        
        with sqlite3.connect(db_path) as conn:
            cursor = conn.execute(query, params)
            
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail=f"Project {project_id} not found")
            
            # Fetch updated project
            conn.row_factory = sqlite3.Row
            updated_project = conn.execute(
                "SELECT * FROM projects WHERE id = ?", 
                (project_id,)
            ).fetchone()
        
        logger.info(f"Updated project {project_id}")
        return ProjectResponse(**dict(updated_project))
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update project {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to update project")

@router.delete("/{project_id}", status_code=204)
async def delete_project(
    project_id: int = Path(..., description="Project ID"),
    db_config: DatabaseConfig = Depends(get_database_config)
):
    """Delete a project."""
    try:
        db_path = db_config.get_projects_db_path()
        
        with sqlite3.connect(db_path) as conn:
            cursor = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
            
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail=f"Project {project_id} not found")
        
        logger.info(f"Deleted project {project_id}")
        return None  # 204 No Content
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete project {project_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete project")
```

## Dependency Injection Patterns

### Database Configuration Dependency
```python
# echo/api/dependencies.py
from fastapi import Depends
from echo.config.database import DatabaseConfig
import logging

logger = logging.getLogger(__name__)

def get_database_config() -> DatabaseConfig:
    """Dependency to provide database configuration."""
    try:
        # Ensure database setup is valid
        DatabaseConfig.validate_setup()
        return DatabaseConfig
    except Exception as e:
        logger.error(f"Database configuration failed: {e}")
        raise HTTPException(status_code=500, detail="Database configuration error")

def get_test_database_config() -> DatabaseConfig:
    """Dependency for test database configuration."""
    # Override for testing - could be environment-specific
    return DatabaseConfig  # Test mode handled by environment variables

# Authentication dependency (placeholder for future implementation)
async def get_current_user():
    """Dependency to get current authenticated user."""
    # TODO: Implement OAuth/JWT authentication
    return {"user_id": "anonymous", "permissions": ["read", "write"]}

# Rate limiting dependency
async def rate_limit_dependency():
    """Dependency to implement rate limiting."""
    # TODO: Implement rate limiting logic
    pass
```

## Error Handling Patterns

### Comprehensive Error Handling
```python
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
import logging

logger = logging.getLogger(__name__)

class EchoAPIException(Exception):
    """Base exception for Echo API."""
    def __init__(self, message: str, error_code: str = None):
        self.message = message
        self.error_code = error_code
        super().__init__(self.message)

class DatabaseException(EchoAPIException):
    """Exception for database-related errors."""
    pass

class ValidationException(EchoAPIException):
    """Exception for validation errors."""
    pass

# Global exception handlers
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle Pydantic validation errors."""
    errors = []
    for error in exc.errors():
        field = " -> ".join(str(loc) for loc in error["loc"])
        errors.append(f"{field}: {error['msg']}")
    
    logger.warning(f"Validation error on {request.url}: {errors}")
    
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Validation error",
            "errors": errors,
            "error_code": "VALIDATION_ERROR"
        }
    )

@app.exception_handler(DatabaseException)
async def database_exception_handler(request: Request, exc: DatabaseException):
    """Handle database-related errors."""
    logger.error(f"Database error on {request.url}: {exc.message}")
    
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Database operation failed",
            "error_code": exc.error_code or "DATABASE_ERROR"
        }
    )

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    """Handle HTTP exceptions with consistent format."""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": exc.detail,
            "error_code": f"HTTP_{exc.status_code}"
        }
    )
```

## Testing Patterns

### API Endpoint Testing
```python
# tests/test_projects_api.py
import pytest
from fastapi.testclient import TestClient
from echo.api.main import app
from echo.config.database import DatabaseConfig
import json

client = TestClient(app)

class TestProjectsAPI:
    """Comprehensive tests for projects API endpoints."""
    
    @pytest.fixture(autouse=True)
    def setup_test_db(self):
        """Set up clean test database."""
        DatabaseConfig.ensure_directories()
        # Clean test database before each test
        
    def test_create_project_success(self):
        """Test successful project creation."""
        project_data = {
            "name": "Test Project",
            "description": "Test description",
            "priority": 3,
            "category": "test"
        }
        
        response = client.post("/api/projects/", json=project_data)
        
        assert response.status_code == 201
        project = response.json()
        assert project["name"] == project_data["name"]
        assert project["priority"] == project_data["priority"]
        assert "id" in project
        assert "created_at" in project
    
    def test_create_project_validation_error(self):
        """Test project creation with invalid data."""
        invalid_data = {
            "name": "",  # Empty name should fail
            "priority": 10  # Invalid priority
        }
        
        response = client.post("/api/projects/", json=invalid_data)
        
        assert response.status_code == 422
        error = response.json()
        assert "detail" in error
        assert "errors" in error
    
    def test_list_projects_pagination(self):
        """Test project listing with pagination."""
        # Create test projects
        for i in range(5):
            client.post("/api/projects/", json={
                "name": f"Project {i}",
                "description": f"Description {i}"
            })
        
        # Test pagination
        response = client.get("/api/projects/?page=1&page_size=3")
        
        assert response.status_code == 200
        data = response.json()
        assert len(data["projects"]) == 3
        assert data["total"] == 5
        assert data["has_next"] == True
    
    def test_get_project_not_found(self):
        """Test getting non-existent project."""
        response = client.get("/api/projects/999")
        
        assert response.status_code == 404
        error = response.json()
        assert "not found" in error["detail"].lower()
    
    def test_update_project_success(self):
        """Test successful project update."""
        # Create project
        project_data = {"name": "Original Name", "priority": 3}
        create_response = client.post("/api/projects/", json=project_data)
        project_id = create_response.json()["id"]
        
        # Update project
        update_data = {"name": "Updated Name", "priority": 5}
        response = client.patch(f"/api/projects/{project_id}", json=update_data)
        
        assert response.status_code == 200
        updated_project = response.json()
        assert updated_project["name"] == "Updated Name"
        assert updated_project["priority"] == 5
    
    def test_delete_project_success(self):
        """Test successful project deletion."""
        # Create project
        project_data = {"name": "To Delete", "priority": 1}
        create_response = client.post("/api/projects/", json=project_data)
        project_id = create_response.json()["id"]
        
        # Delete project
        response = client.delete(f"/api/projects/{project_id}")
        
        assert response.status_code == 204
        
        # Verify deletion
        get_response = client.get(f"/api/projects/{project_id}")
        assert get_response.status_code == 404
```

### Integration Testing
```python
# tests/test_api_integration.py
import pytest
from fastapi.testclient import TestClient
from echo.api.main import app
import asyncio

client = TestClient(app)

class TestAPIIntegration:
    """Integration tests across multiple API endpoints."""
    
    def test_full_project_workflow(self):
        """Test complete project lifecycle."""
        # 1. Create project
        project_data = {
            "name": "Integration Test Project",
            "description": "Testing full workflow",
            "priority": 4,
            "category": "testing"
        }
        
        create_response = client.post("/api/projects/", json=project_data)
        assert create_response.status_code == 201
        project = create_response.json()
        project_id = project["id"]
        
        # 2. Get project
        get_response = client.get(f"/api/projects/{project_id}")
        assert get_response.status_code == 200
        retrieved_project = get_response.json()
        assert retrieved_project["name"] == project_data["name"]
        
        # 3. Update project
        update_data = {"status": "completed", "priority": 5}
        update_response = client.patch(f"/api/projects/{project_id}", json=update_data)
        assert update_response.status_code == 200
        updated_project = update_response.json()
        assert updated_project["status"] == "completed"
        
        # 4. List projects (should include our project)
        list_response = client.get("/api/projects/")
        assert list_response.status_code == 200
        projects_list = list_response.json()
        project_ids = [p["id"] for p in projects_list["projects"]]
        assert project_id in project_ids
        
        # 5. Delete project
        delete_response = client.delete(f"/api/projects/{project_id}")
        assert delete_response.status_code == 204
        
        # 6. Verify deletion
        final_get_response = client.get(f"/api/projects/{project_id}")
        assert final_get_response.status_code == 404
    
    def test_api_health_check(self):
        """Test API health endpoint."""
        response = client.get("/api/health")
        assert response.status_code == 200
        health_data = response.json()
        assert health_data["status"] == "healthy"
        assert "timestamp" in health_data
```

## Performance Optimization

### Database Query Optimization
```python
from typing import List, Dict, Any
import sqlite3
from echo.config.database import DatabaseConfig

async def get_projects_with_stats(
    db_config: DatabaseConfig = Depends(get_database_config)
) -> List[Dict[str, Any]]:
    """Get projects with associated statistics in a single query."""
    db_path = db_config.get_projects_db_path()
    
    # Optimized query joining projects with session statistics
    query = """
    SELECT 
        p.*,
        COUNT(s.id) as session_count,
        AVG(s.productivity_score) as avg_productivity,
        SUM(s.duration) as total_time
    FROM projects p
    LEFT JOIN sessions s ON p.id = s.project_id
    WHERE p.status = 'active'
    GROUP BY p.id
    ORDER BY p.updated_at DESC
    """
    
    with sqlite3.connect(db_path) as conn:
        conn.row_factory = sqlite3.Row
        results = conn.execute(query).fetchall()
        return [dict(row) for row in results]

# Connection pooling for high-traffic scenarios
class DatabasePool:
    """Simple database connection pooling."""
    def __init__(self, max_connections: int = 10):
        self.max_connections = max_connections
        self.connections = []
    
    def get_connection(self) -> sqlite3.Connection:
        if self.connections:
            return self.connections.pop()
        return sqlite3.connect(DatabaseConfig.get_projects_db_path())
    
    def return_connection(self, conn: sqlite3.Connection):
        if len(self.connections) < self.max_connections:
            self.connections.append(conn)
        else:
            conn.close()

# Global connection pool
db_pool = DatabasePool()
```

### Response Caching
```python
from functools import lru_cache
from typing import Optional
import time
import json

class ResponseCache:
    """Simple response caching for read-heavy endpoints."""
    def __init__(self, ttl: int = 300):  # 5 minutes
        self.cache = {}
        self.ttl = ttl
    
    def get(self, key: str) -> Optional[dict]:
        if key in self.cache:
            data, timestamp = self.cache[key]
            if time.time() - timestamp < self.ttl:
                return data
            else:
                del self.cache[key]
        return None
    
    def set(self, key: str, data: dict):
        self.cache[key] = (data, time.time())

# Global cache instance
response_cache = ResponseCache()

@router.get("/stats", response_model=Dict[str, Any])
async def get_project_stats(
    db_config: DatabaseConfig = Depends(get_database_config)
):
    """Get project statistics with caching."""
    cache_key = "project_stats"
    
    # Check cache first
    cached_data = response_cache.get(cache_key)
    if cached_data:
        return cached_data
    
    # Compute statistics
    stats = await compute_project_statistics(db_config)
    
    # Cache results
    response_cache.set(cache_key, stats)
    
    return stats
```

## Security & Validation

### Input Sanitization
```python
import re
from typing import Any, Dict

def sanitize_string_input(value: str, max_length: int = 255) -> str:
    """Sanitize string input to prevent injection attacks."""
    if not isinstance(value, str):
        raise ValueError("Input must be a string")
    
    # Remove potentially dangerous characters
    sanitized = re.sub(r'[<>"\']', '', value)
    
    # Limit length
    if len(sanitized) > max_length:
        raise ValueError(f"Input too long (max {max_length} characters)")
    
    return sanitized.strip()

def validate_metadata(metadata: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and sanitize metadata fields."""
    if not isinstance(metadata, dict):
        raise ValueError("Metadata must be a dictionary")
    
    # Limit metadata size
    if len(json.dumps(metadata)) > 10000:  # 10KB limit
        raise ValueError("Metadata too large")
    
    # Sanitize string values
    sanitized = {}
    for key, value in metadata.items():
        if isinstance(value, str):
            sanitized[key] = sanitize_string_input(value, 1000)
        elif isinstance(value, (int, float, bool, type(None))):
            sanitized[key] = value
        else:
            raise ValueError(f"Invalid metadata value type for key '{key}'")
    
    return sanitized
```

### Rate Limiting
```python
from collections import defaultdict
import time
from fastapi import HTTPException, Request

class RateLimiter:
    """Simple rate limiting implementation."""
    def __init__(self, requests_per_minute: int = 60):
        self.requests_per_minute = requests_per_minute
        self.requests = defaultdict(list)
    
    def is_allowed(self, identifier: str) -> bool:
        now = time.time()
        minute_ago = now - 60
        
        # Clean old requests
        self.requests[identifier] = [
            req_time for req_time in self.requests[identifier]
            if req_time > minute_ago
        ]
        
        # Check if under limit
        if len(self.requests[identifier]) >= self.requests_per_minute:
            return False
        
        # Record this request
        self.requests[identifier].append(now)
        return True

rate_limiter = RateLimiter()

async def rate_limit_middleware(request: Request, call_next):
    """Rate limiting middleware."""
    client_ip = request.client.host
    
    if not rate_limiter.is_allowed(client_ip):
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded"
        )
    
    response = await call_next(request)
    return response
```

## API Documentation & Standards

### OpenAPI Customization
```python
from fastapi.openapi.utils import get_openapi

def custom_openapi():
    """Custom OpenAPI schema with enhanced documentation."""
    if app.openapi_schema:
        return app.openapi_schema
    
    openapi_schema = get_openapi(
        title="Echo API",
        version="1.0.0",
        description="""
        Echo API provides comprehensive project management and daily planning functionality.
        
        ## Features
        - **Project Management**: Full CRUD operations with hierarchical organization
        - **Session Tracking**: Time tracking and productivity analytics
        - **Planning Engine**: AI-powered daily planning and optimization
        - **Email Integration**: Microsoft Graph API integration for email-driven planning
        
        ## Authentication
        Currently supports development mode. OAuth 2.0 integration planned.
        
        ## Rate Limiting
        API endpoints are rate-limited to 60 requests per minute per IP address.
        """,
        routes=app.routes,
    )
    
    # Add custom tags
    openapi_schema["tags"] = [
        {"name": "projects", "description": "Project management operations"},
        {"name": "sessions", "description": "Work session tracking"},
        {"name": "analytics", "description": "Analytics and reporting"},
        {"name": "planning", "description": "Daily planning and optimization"},
        {"name": "health", "description": "System health checks"},
    ]
    
    app.openapi_schema = openapi_schema
    return app.openapi_schema

app.openapi = custom_openapi
```

## Common Patterns & Anti-Patterns

### DO Use These Patterns
```python
# ✅ Proper dependency injection
@router.get("/projects")
async def list_projects(db_config: DatabaseConfig = Depends(get_database_config)):
    pass

# ✅ Comprehensive error handling
try:
    # Database operation
    pass
except sqlite3.Error as e:
    logger.error(f"Database error: {e}")
    raise HTTPException(status_code=500, detail="Database operation failed")

# ✅ Request/response validation
@router.post("/projects", response_model=ProjectResponse)
async def create_project(project: ProjectCreate):
    pass

# ✅ Proper status codes
@router.post("/", status_code=201)  # Created
@router.delete("/", status_code=204)  # No Content
```

### DON'T Use These Anti-Patterns
```python
# ❌ Hardcoded database paths
# db_path = "data/projects.db"

# ❌ Missing error handling
# result = conn.execute(query)  # No try/catch

# ❌ Inconsistent response formats
# return {"data": project}  # Should use response models

# ❌ Missing validation
# @router.post("/projects")
# async def create_project(project: dict):  # Should use Pydantic models
```

This FastAPI development guide ensures robust, scalable, and maintainable API development that integrates seamlessly with the Echo ecosystem while following modern API design best practices.