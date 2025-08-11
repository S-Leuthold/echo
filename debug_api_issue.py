#!/usr/bin/env python3
"""
Debug the API issue by testing FastAPI directly with our endpoints.
"""

from fastapi import FastAPI
from echo.api.routers.clean_projects import router

app = FastAPI()
app.include_router(router)

if __name__ == "__main__":
    import uvicorn
    
    # Test a simple import first
    try:
        from echo.clean_database_schema import CleanProjectDatabase
        db = CleanProjectDatabase()
        print("✅ Database import and creation works")
        
        parent, workstreams = db.create_project(
            name="Debug Test",
            objective="Test database creation",
            workstreams=[{"name": "Debug WS", "category": "software"}]
        )
        print(f"✅ Database operations work: {parent.name} with {len(workstreams)} workstreams")
        db.close()
    except Exception as e:
        print(f"❌ Database error: {e}")
        exit(1)
    
    # Test FastAPI router
    try:
        print("✅ FastAPI router imported successfully")
        print("🚀 Starting debug server on port 8001...")
        uvicorn.run(app, host="0.0.0.0", port=8001)
    except Exception as e:
        print(f"❌ FastAPI error: {e}")
        exit(1)