# Playwright Testing Plan for Category-Aware Dual LLM System

## Overview
Create a comprehensive testing strategy focused on UI/UX development priorities for the newly implemented category-based project planning system. This plan prioritizes user experience validation and interface reliability.

## Phase 1: Core UI/UX Category Flow Tests (Highest Priority)

### 1. Category Selection Interface Tests
**File**: `tests/e2e/category-selection.spec.ts`
- Modal opening from "AI Project Consultant" button
- 6 category cards display with correct icons and descriptions
- Category selection triggers conversation transition
- Breadcrumb navigation works correctly
- Modal accessibility with DialogTitle

### 2. Modal Layout and Scrolling Tests  
**File**: `tests/e2e/modal-layout-scrolling.spec.ts`
- Modal stays within 85vh viewport constraint
- Conversation area scrolls independently while input stays fixed at bottom
- Submit button always visible and functional
- Text area doesn't move when scrolling messages
- Responsive behavior across screen sizes

### 3. Category-Specific Conversation Flow
**File**: `tests/e2e/category-conversation-flow.spec.ts`
- Each category triggers different conversation prompts
- Presentations category: audience analysis, timeline, deliverables
- Data Analysis category: research questions, methodology
- Writing Projects category: scope, drafting stages
- 90% information threshold behavior
- Stage transitions (discovery → confirmation)

## Phase 2: End-to-End Category Integration

### 4. Complete Category Workflows
**File**: `tests/e2e/complete-category-workflows.spec.ts`
- Full flow from category selection to project creation
- Category-specific milestones appear in whiteboard
- Extracted data populates correctly per category
- Project creation succeeds with category context

### 5. API Integration with Categories
**File**: `tests/e2e/category-api-integration.spec.ts`
- Category parameter passed to backend endpoints
- Conversation creation accepts category
- Category-specific prompts returned from backend
- Dual LLM responses include category context

## Phase 3: Visual Regression and Polish

### 6. Visual Testing Suite
**File**: `tests/visual/category-visual-regression.spec.ts`
- Screenshot baselines for all 6 category cards
- Modal states (selection vs conversation)
- Responsive design validation
- Error states and loading indicators

### 7. Error Handling and Edge Cases
**File**: `tests/e2e/category-error-handling.spec.ts`
- API failures during category operations
- Modal close/reopen behavior
- Invalid category handling
- Network timeout scenarios

## Test Execution Strategy

### Mock API Responses
```typescript
// Category-specific mock data for reliable testing
const categoryMocks = {
  presentations: {
    conversation_start: "What topic and who is your target audience?",
    milestones: ["Topic refinement", "Content development", "Slide creation", "Practice"]
  },
  'data-analysis': {
    conversation_start: "What research question are you investigating?", 
    milestones: ["Data collection", "Exploration", "Analysis", "Documentation"]
  }
  // ... other categories
}
```

### Success Metrics
- All 6 categories selectable and functional
- Modal scrolling works without UI issues
- Category-specific prompts trigger correctly
- No viewport overflow or accessibility issues
- Cross-browser compatibility (Chrome, Firefox, Safari)

## Deliverables
1. Comprehensive test suite covering all category flows
2. Visual regression baselines for UI consistency
3. Performance benchmarks for modal and conversation interactions
4. Accessibility compliance validation
5. Detailed test report with recommendations

This plan prioritizes the most critical UI/UX issues first, ensuring the category system works reliably for users before expanding to edge cases.

## Test Implementation Notes

### Current Test Structure Analysis
Based on existing tests in `/frontend/tests/`:

- **E2E Tests**: `conversation-flow.spec.ts` exists with comprehensive API mocking
- **Visual Tests**: `hybrid-wizard.spec.ts` and `projects-integration.spec.ts` for visual regression
- **Configuration**: Playwright configured for cross-browser testing (Chrome, Firefox, Safari)

### Recommended Test Execution Order
1. Run existing tests to establish baseline
2. Implement category selection tests first (highest UX impact)
3. Add modal scrolling validation (critical fix verification)
4. Expand to full category workflow coverage
5. Add visual regression baselines for new category UI

### Mock Strategy for Category Testing
- Mock `/conversations` endpoint to accept category parameter
- Mock category-specific responses for each of 6 categories
- Test both success and failure scenarios
- Validate frontend passes category to backend correctly

This testing approach ensures the category-aware dual LLM system delivers a reliable, accessible user experience across all supported workflows.