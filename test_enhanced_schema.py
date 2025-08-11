#!/usr/bin/env python3
"""
Test script to verify the enhanced schema constraints and features work correctly.
"""

import sys
from pathlib import Path
from datetime import datetime, timedelta

# Add the project root to Python path
sys.path.insert(0, str(Path(__file__).parent))

from echo.clean_database_schema import CleanProjectDatabase


def test_constraints():
    """Test that all database constraints are enforced properly."""
    print("🧪 Testing enhanced schema constraints...")
    
    db = CleanProjectDatabase("data/test_constraints.db")
    
    # Test 1: Create project and workstreams
    print("\n1️⃣ Testing project creation with workstreams...")
    parent, workstreams = db.create_project(
        name="Test Project",
        objective="Test all constraints",
        workstreams=[
            {"name": "Development", "category": "software"},
            {"name": "Research", "category": "research"}
        ]
    )
    print(f"✅ Created parent: {parent.name} with {len(workstreams)} workstreams")
    
    # Test 2: Try to create session on parent (should fail)
    print("\n2️⃣ Testing session constraint enforcement...")
    try:
        db.create_session(
            parent.id,  # Parent ID - should fail
            datetime.now() - timedelta(hours=2),
            datetime.now() - timedelta(hours=1)
        )
        print("❌ FAILED: Session created on parent (should be blocked)")
    except ValueError as e:
        print(f"✅ PASSED: Session on parent blocked: {e}")
    
    # Test 3: Create valid session on workstream
    session1 = db.create_session(
        workstreams[0].id,  # Workstream ID - should work
        datetime.now() - timedelta(hours=2),
        datetime.now() - timedelta(hours=1),
        notes="Valid session on workstream"
    )
    print(f"✅ Created valid session: {session1.duration_minutes} minutes")
    
    # Test 4: Test time constraints
    print("\n3️⃣ Testing time constraint enforcement...")
    try:
        db.create_session(
            workstreams[0].id,
            datetime.now(),
            datetime.now() - timedelta(hours=1)  # End before start - should fail
        )
        print("❌ FAILED: Session with end before start was created")
    except ValueError as e:
        print(f"✅ PASSED: Invalid time range blocked: {e}")
    
    # Test 5: Test session reassignment with audit trail
    print("\n4️⃣ Testing session reassignment...")
    original_project = session1.project_id
    target_project = workstreams[1].id
    
    reassigned_session = db.reassign_session(
        session1.id,
        target_project,
        from_project_id=original_project,  # Idempotency check
        actor="user",
        reason="Testing reassignment feature"
    )
    print(f"✅ Session reassigned from {original_project[:8]}... to {target_project[:8]}...")
    
    # Test 6: Try to reassign with wrong from_project_id (should fail)
    try:
        db.reassign_session(
            session1.id,
            workstreams[0].id,
            from_project_id="wrong-id",  # Wrong current project
            actor="user"
        )
        print("❌ FAILED: Reassignment with wrong from_project_id succeeded")
    except ValueError as e:
        print(f"✅ PASSED: Wrong from_project_id blocked: {e}")
    
    # Test 7: Test project rollup analytics
    print("\n5️⃣ Testing rollup analytics...")
    rollup = db.get_project_rollup(parent.id)
    print(f"✅ Rollup analytics: {rollup.total_hours}h total, {rollup.total_sessions} sessions")
    print(f"   Workstream breakdown: {rollup.workstream_breakdown}")
    
    # Test 8: Test soft delete with child protection
    print("\n6️⃣ Testing soft delete...")
    try:
        # First try archiving without force - should fail
        db.archive_project(parent.id)
        print("❌ FAILED: Parent archived without checking children")
    except ValueError as e:
        print(f"✅ PASSED: Parent archive blocked with active children: {e}")
    
    # Now archive with force_archive_children
    archived = db.archive_project(parent.id, force_archive_children=True)
    if archived:
        archived_project = db.get_project(parent.id)
        print(f"✅ Project archived with children: status = {archived_project.status.value}")
    else:
        print("❌ FAILED: Project archiving with force failed")
    
    print("\n🎉 All constraint tests completed!")
    db.close()


def test_edge_cases():
    """Test edge cases and boundary conditions."""
    print("\n🔬 Testing edge cases...")
    
    db = CleanProjectDatabase("data/test_edge_cases.db")
    
    # Test optional objective
    parent, workstreams = db.create_project(
        name="Project Without Objective",
        objective=None,  # Should be allowed
        description="Testing optional objective"
    )
    print(f"✅ Created project without objective: {parent.name}")
    
    # Test default workstream creation
    parent2, workstreams2 = db.create_project(
        name="Project With Default Workstream",
        objective="Test default workstream",
        workstreams=None  # Should create "General" workstream
    )
    print(f"✅ Created project with default workstream: {workstreams2[0].name} ({workstreams2[0].category.value})")
    
    db.close()
    print("✅ Edge case tests completed!")


if __name__ == "__main__":
    test_constraints()
    test_edge_cases()
    print("\n🏆 All tests completed successfully!")