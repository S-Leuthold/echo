# Project Planning System Roadmap

## Current Implementation Status
The project planning modal system is currently undergoing major refactoring to improve usability and reliability.

## Problem Statement
Current conversation-based approach has several issues:
- Too generic and goes too deep into creative details rather than focusing on actionable project planning
- Whiteboard extraction isn't working reliably 
- Domain detection system is fragile and over-engineered
- Users don't know what the AI is optimizing for
- Results in planning sessions that feel more like creative coaching than project management

## Phase 1: Category-Based Project Creation

### Proposed Categories (Academic-Focused)
Replace generic conversation with category-specific workflows:

- 🎤 **Presentations** (conference talks, seminars, course lectures)
- 📊 **Data Analysis** (statistical analysis, research data processing)
- 📚 **Writing Projects** (papers, proposals, reports, grant applications)
- 💻 **Software Development** (R packages, analysis tools, personal projects)
- 🎯 **General Project Management** (committee work, reviews, admin)
- 🎨 **Creative Projects** (side projects, courses, media)

### Category Workflow Design
Each category will have:
- **3-5 focused questions** specific to that project type
- **Guided conversation experience** (not forms) - collaborative planning approach
- **Automatic whiteboard population** with manual edit capability
- **Focused on actionable planning** rather than creative exploration

### Implementation Approach
1. **Complete replacement** of current conversation system (not additive)
2. Modal opens to category selection grid
3. Category-specific conversation flows
4. Improved whiteboard structure for actual planning utility

## Whiteboard Refactor

### Current Issues
- Too descriptive, not actionable for actual planning
- Success criteria field not useful
- Timeline takes up too much space
- Key deliverables placement could be improved

### Proposed Structure
```
┌─ Project Name ────────────────────┐
├─ Project Summary (was Objective)  │
├─ Timeline ───────────────────────┤
│  Duration: 4 months  Start: Today │ (more compact)
├─ Proposed Milestones ────────────┤
│  □ Week 2: Literature review done │
│  □ Week 6: Data collected         │
│  □ Week 12: Analysis complete     │
│  □ Week 16: First draft submitted │
├─ Key Deliverables ───────────────┤
│  • Final manuscript              │
│  • Analysis scripts              │
└───────────────────────────────────┘
```

### Key Changes
- **Timeline:** More compact presentation
- **Milestones:** Actionable checkpoints with rough dates (replaces success criteria)
- **Deliverables:** Concrete outputs, positioned last
- **Focus:** Actually helps user plan, not just describe

## Future Consideration: Project Families

### Concept
Related projects that share context and potentially dependencies
- Example: Grant proposal → Data collection → Analysis → Manuscript
- Each project separate but linked for context sharing

### Proposed Implementation Approach
**Start simple:**
- Optional "Related to" field when creating projects
- Context sharing: If linked, LLM gets brief context from related projects  
- User-controlled: They decide if/when to link things
- Simple UI: "Is this related to an existing project?" dropdown

### Rationale for Delay
Project families add significant complexity:
- Parent/child progress tracking
- Dependency management between projects
- Resource allocation across family members
- UI complexity showing relationships without clutter

**Decision:** Better to solve core planning functionality first, then add relationship features based on demonstrated user need and usage patterns.

## Next Steps
1. Design one category workflow in detail (start with Presentations or Data Analysis)
2. Implement category selection UI
3. Build focused conversation flow for chosen category
4. Test and refine before expanding to other categories