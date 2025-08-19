#!/usr/bin/env python3
"""Test script for weekly report generation endpoints."""

import requests
import json
from datetime import datetime

# API base URL
API_URL = "http://127.0.0.1:8888"

def test_project_weekly_status():
    """Test project weekly status report generation."""
    # First, get the list of projects to find a valid project ID
    response = requests.get(f"{API_URL}/v2/projects?include_workstreams=true&status=active")
    if response.status_code != 200:
        print(f"Failed to get projects: {response.status_code}")
        return
    
    projects = response.json()
    if not projects['projects']:
        print("No active projects found")
        return
    
    # Use the first project
    project = projects['projects'][0]
    project_id = project['id']
    print(f"\nTesting weekly status for project: {project['name']} (ID: {project_id})")
    
    # Generate weekly status report
    response = requests.post(f"{API_URL}/v2/projects/{project_id}/weekly-status")
    if response.status_code == 200:
        report = response.json()
        print(f"✓ Weekly status report generated successfully!")
        print(f"  - Report ID: {report['id']}")
        print(f"  - Period: {report['period_label']}")
        print(f"  - Confidence: {report['confidence_score']}")
        print(f"  - Executive Summary: {report['executive_summary'][:100]}...")
        return report
    else:
        print(f"✗ Failed to generate weekly status: {response.status_code}")
        print(f"  Error: {response.text}")
        return None

def test_workstream_weekly_summary():
    """Test workstream weekly summary generation."""
    # Get projects with workstreams
    response = requests.get(f"{API_URL}/v2/projects?include_workstreams=true&status=active")
    if response.status_code != 200:
        print(f"Failed to get projects: {response.status_code}")
        return
    
    projects = response.json()
    
    # Find a workstream
    workstream_id = None
    workstream_name = None
    for project in projects['projects']:
        if project.get('workstreams'):
            for ws in project['workstreams']:
                workstream_id = ws['id']
                workstream_name = ws['name']
                break
        if workstream_id:
            break
    
    if not workstream_id:
        print("No workstreams found")
        return
    
    print(f"\nTesting weekly summary for workstream: {workstream_name} (ID: {workstream_id})")
    
    # Generate weekly summary
    response = requests.post(f"{API_URL}/v2/workstreams/{workstream_id}/weekly-summary")
    if response.status_code == 200:
        summary = response.json()
        print(f"✓ Workstream weekly summary generated successfully!")
        print(f"  - Summary ID: {summary['id']}")
        print(f"  - Period: {summary['period_label']}")
        print(f"  - Confidence: {summary['confidence_score']}")
        print(f"  - Executive Summary: {summary['executive_summary'][:100]}...")
        return summary
    else:
        print(f"✗ Failed to generate weekly summary: {response.status_code}")
        print(f"  Error: {response.text}")
        return None

if __name__ == "__main__":
    print("Testing Weekly Report Generation Endpoints")
    print("=" * 50)
    
    # Test project weekly status
    project_report = test_project_weekly_status()
    
    # Test workstream weekly summary  
    workstream_summary = test_workstream_weekly_summary()
    
    print("\n" + "=" * 50)
    if project_report and workstream_summary:
        print("✓ All tests passed successfully!")
    else:
        print("✗ Some tests failed. Check the output above.")