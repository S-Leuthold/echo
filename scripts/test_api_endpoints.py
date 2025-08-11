#!/usr/bin/env python3
"""
Test script to validate v2 API endpoints work correctly.

This script:
1. Tests project creation with workstreams
2. Tests session creation on workstreams
3. Tests rollup analytics
4. Tests constraint enforcement
5. Tests error handling

Run from the project root:
python scripts/test_api_endpoints.py
"""

import sys
import requests
import json
from pathlib import Path
from datetime import datetime, timedelta

# Add the project root to Python path
sys.path.insert(0, str(Path(__file__).parent.parent))

# API Configuration
API_BASE_URL = "http://localhost:8000/v2"
HEADERS = {"Content-Type": "application/json"}

def test_api_endpoint(method, endpoint, data=None, expected_status=200):
    """Test an API endpoint and return the response."""
    url = f"{API_BASE_URL}{endpoint}"
    
    try:
        if method == "GET":
            response = requests.get(url, headers=HEADERS)
        elif method == "POST":
            response = requests.post(url, headers=HEADERS, json=data)
        elif method == "PUT":
            response = requests.put(url, headers=HEADERS, json=data)
        elif method == "DELETE":
            response = requests.delete(url, headers=HEADERS, json=data)
        else:
            raise ValueError(f"Unsupported method: {method}")
        
        print(f"  {method} {endpoint} -> {response.status_code}")
        
        if response.status_code != expected_status:
            print(f"    ❌ Expected {expected_status}, got {response.status_code}")
            try:
                error_data = response.json()
                print(f"    Error: {error_data.get('detail', 'Unknown error')}")
            except:
                print(f"    Raw response: {response.text[:200]}")
            return None
        
        try:
            return response.json()
        except:
            return response.text
            
    except requests.exceptions.RequestException as e:
        print(f"  ❌ Request failed: {e}")
        return None

def main():
    print("🧪 Testing v2 API endpoints...\n")
    
    # Test 1: Create parent project with workstreams
    print("1️⃣ Testing project creation...")
    project_data = {
        "name": "API Test Project",
        "objective": "Test the v2 API endpoints thoroughly",
        "description": "A test project created by the API test script",
        "estimated_hours": 40,
        "workstreams": [
            {
                "name": "Backend Testing",
                "category": "software",
                "description": "Test backend API functionality"
            },
            {
                "name": "Research Phase",
                "category": "research",
                "description": "Research testing methodologies"
            }
        ]
    }
    
    project = test_api_endpoint("POST", "/projects", project_data)
    if not project:
        print("❌ Project creation failed - stopping tests")
        return
    
    project_id = project["id"]
    workstreams = project.get("workstreams", [])
    print(f"  ✅ Created project {project_id} with {len(workstreams)} workstreams")
    
    if len(workstreams) < 2:
        print("❌ Expected 2 workstreams, got {len(workstreams)} - stopping tests")
        return
    
    workstream_id = workstreams[0]["id"]
    print(f"  ✅ Using workstream {workstream_id} for session tests")
    
    # Test 2: Get projects list
    print("\n2️⃣ Testing project list...")
    projects_response = test_api_endpoint("GET", "/projects?include_workstreams=true&include_analytics=true")
    if projects_response:
        projects = projects_response.get("projects", [])
        print(f"  ✅ Retrieved {len(projects)} projects")
        
        # Check if our project is in the list
        our_project = next((p for p in projects if p["id"] == project_id), None)
        if our_project:
            print(f"  ✅ Found our project in the list")
            rollup = our_project.get("rollup", {})
            print(f"  📊 Rollup: {rollup.get('total_hours', 0)}h, {rollup.get('total_sessions', 0)} sessions")
        else:
            print(f"  ❌ Our project not found in the list")
    
    # Test 3: Create session on workstream (should succeed)
    print("\n3️⃣ Testing session creation on workstream...")
    now = datetime.now()
    session_data = {
        "project_id": workstream_id,
        "started_at": (now - timedelta(hours=2)).isoformat(),
        "ended_at": (now - timedelta(hours=1)).isoformat(),
        "notes": "API test session on workstream"
    }
    
    session = test_api_endpoint("POST", "/sessions", session_data)
    if session:
        print(f"  ✅ Created session {session['id']} ({session['duration_minutes']} minutes)")
    
    # Test 4: Try to create session on parent (should fail with 409)
    print("\n4️⃣ Testing session constraint enforcement...")
    bad_session_data = {
        "project_id": project_id,  # Parent ID - should fail
        "started_at": (now - timedelta(hours=1)).isoformat(),
        "ended_at": now.isoformat(),
        "notes": "This should fail"
    }
    
    bad_session = test_api_endpoint("POST", "/sessions", bad_session_data, expected_status=409)
    if bad_session is None:
        print(f"  ✅ Session creation on parent correctly blocked (409)")
    else:
        print(f"  ❌ Session creation on parent should have failed")
    
    # Test 5: Get project with updated analytics
    print("\n5️⃣ Testing rollup analytics after session...")
    updated_project = test_api_endpoint("GET", f"/projects/{project_id}")
    if updated_project:
        rollup = updated_project.get("rollup", {})
        print(f"  ✅ Updated rollup: {rollup.get('total_hours', 0)}h, {rollup.get('total_sessions', 0)} sessions")
        breakdown = rollup.get("workstream_breakdown", {})
        if breakdown:
            print(f"  📊 Workstream breakdown: {breakdown}")
        else:
            print(f"  ⚠️  No workstream breakdown data")
    
    # Test 6: Add more workstreams
    print("\n6️⃣ Testing workstream addition...")
    new_workstreams_data = {
        "workstreams": [
            {
                "name": "Documentation",
                "category": "writing",
                "description": "Write comprehensive documentation"
            }
        ]
    }
    
    new_workstreams = test_api_endpoint("POST", f"/projects/{project_id}/workstreams", new_workstreams_data)
    if new_workstreams and len(new_workstreams) > 0:
        print(f"  ✅ Added {len(new_workstreams)} new workstreams")
    
    # Test 7: Test archive constraint (should fail with active children)
    print("\n7️⃣ Testing archive constraints...")
    archive_result = test_api_endpoint("DELETE", f"/projects/{project_id}", 
                                      {"force_archive_children": False}, expected_status=409)
    if archive_result is None:
        print(f"  ✅ Archive of parent with active children correctly blocked (409)")
    else:
        print(f"  ❌ Archive should have been blocked")
    
    # Test 8: Force archive (should succeed)
    print("\n8️⃣ Testing force archive...")
    force_archive_result = test_api_endpoint("DELETE", f"/projects/{project_id}", 
                                            {"force_archive_children": True})
    if force_archive_result:
        print(f"  ✅ Force archive succeeded: {force_archive_result.get('message', 'OK')}")
    
    print("\n🎉 API endpoint testing completed!")

if __name__ == "__main__":
    print("🚀 Starting API endpoint tests")
    print("⚠️  Make sure the API server is running at http://localhost:8000")
    print()
    
    try:
        # Quick health check
        health_response = requests.get("http://localhost:8000/health", timeout=5)
        if health_response.status_code == 200:
            print("✅ API server is running\n")
            main()
        else:
            print("❌ API server health check failed")
    except requests.exceptions.RequestException as e:
        print(f"❌ Cannot connect to API server: {e}")
        print("   Please start the server with: python -m echo.api.main")