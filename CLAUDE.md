# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Development Commands

### Running and Testing
```bash
# Run the main CLI
python -m echo.cli <command>

# Run all tests with verbose output
python -m pytest tests/ -v

# Run specific test categories
python -m pytest tests/test_analytics.py -v
python -m pytest tests/test_journal.py -v

# Run tests with coverage
python -m pytest tests/ --cov=echo --cov-report=html

# Lint and format code
black echo/
ruff echo/

# Start the API server (for macOS app)
python api_server.py
```

### Key CLI Commands
```bash
# Email and planning workflow
python -m echo.cli oauth-login          # Microsoft OAuth authentication
python -m echo.cli email-summary        # Generate email summary
python -m echo.cli plan                 # Generate daily plan with email integration
python -m echo.cli end-day              # End-of-day workflow with reflection
python -m echo.cli morning              # Morning check-in with email priorities

# Testing and development
python -m echo.cli test-connection      # Test email connection
python -m echo.cli test-email-summary   # Test with mock data
python -m echo.cli check-token-status   # Check OAuth token status
```

### Frontend Development (Next.js)
```bash
# Navigate to frontend project
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Build with bundle analysis (performance monitoring)
npm run build:analyze

# Run tests
npm test

# Run tests with watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Lint code
npm run lint
```

### macOS App Development (Archive)
```bash
# Navigate to macOS project (archived)
cd archive/macos

# Build and run the SwiftUI app (requires Xcode)
swift run EchoApp

# The app connects to the API server at localhost:8000
```

## High-Level Architecture

### Core System Design
Echo is an intelligent daily planning system with four main components:

1. **Python Backend** (`echo/` directory): Core planning engine with LLM integration
2. **API Server** (`echo/api/`): FastAPI server exposing functionality to frontends
3. **Next.js Frontend** (`frontend/`): Modern React-based web application with performance optimization
4. **Legacy Apps** (`archive/`): Historical frontends including macOS SwiftUI application

### Key Data Flow
```
User Input → Config/Email → LLM Planning → Schedule Blocks → Analytics/Journaling
                ↓
Email Integration (Microsoft Graph API) ← → Daily Planning ← → Session Tracking
                ↓
Evening Reflection → Tomorrow Planning → Morning Check-in → Execution
```

### Core Data Models (`echo/models.py`)
- **Block**: Fundamental time unit with start/end times, labels, and types (anchor/fixed/flex)
- **Config**: Root configuration with defaults, projects, and schedules
- **Project**: Project representation with status, milestones, and focus areas  
- **JournalEntry**: Structured reflection data for pattern recognition
- **DailyStats**: Analytics data for time allocation tracking

### Email Integration Architecture
Echo integrates with Microsoft Outlook via Graph API:
- OAuth 2.0 authentication with automatic token refresh
- Email processing with priority filtering and action item extraction
- Smart scheduling recommendations integrated into daily planning
- Response tracking and completion status management

### Planning Engine (`echo/prompt_engine.py`)
- LLM-powered schedule generation using GPT-4
- Context-aware prompts incorporating email, journal, and energy patterns
- Structured response parsing to generate time blocks
- Integration with user configuration and project data

### Session & Analytics System
- **Session Tracking** (`echo/session.py`): Work session management with external tool integration
- **Analytics Engine** (`echo/analytics.py`): Time ledger with category breakdown and productivity scoring
- **Journal System** (`echo/journal.py`): Evening reflection and pattern recognition

### Configuration System
- **YAML-based config** (`config/user_config.yaml`): Projects, schedules, email filters
- **Environment variables**: API keys and sensitive data
- **Profile system**: Context-specific overrides (travel, holidays, etc.)

### Testing Strategy
- **Backend Testing**: Comprehensive test suite in `tests/` covering all major Python modules
  - Mock data fixtures for consistent testing
  - API server integration tests
  - Email processing validation with test data
- **Frontend Testing**: Modern React testing with Jest and Testing Library
  - Lazy loading component test utilities (`frontend/src/test-utils/`)
  - Heavy dependency mocking for performance (recharts, markdown editors)
  - Performance monitoring test coverage (98.8%)
  - Suspense boundary and error boundary testing
  - Component integration tests with proper async handling

### File Structure Significance
- `echo/`: Core Python modules (single source of truth)
  - `echo/config/database.py`: Centralized database configuration
  - `echo/api/`: FastAPI server with hierarchical project management
  - `echo/database_schema.py` & `echo/clean_database_schema.py`: Database schemas
- `frontend/`: Next.js React application with modern architecture
  - `frontend/src/components/`: Organized by feature with lazy loading
  - `frontend/src/app/`: Next.js 14+ App Router structure
  - `frontend/src/utils/performance.ts`: Performance monitoring utilities
- `data/current/`: Database files and session data
- `logs/`: Daily activity logs and time ledger data  
- `plans/`: Generated daily plans with metadata
- `refs/`: Journal entries and reflection data
- `config/`: User configuration and email settings
- `archive/`: Historical frontends and experimental code

### Development Patterns
- **Dataclass-based models** for type safety and clarity
- **LLM integration** with structured prompts and response parsing
- **Email-first planning** with action items driving schedule priorities
- **Journal-driven insights** feeding into next-day planning
- **Session-based time tracking** with external tool integration
- **Feature-based component organization** with lazy loading for performance
- **Centralized configuration** with `DatabaseConfig` for consistent paths
- **Progressive loading** with Suspense boundaries and skeleton states
- **Performance monitoring** with component-level metrics and bundle analysis

### Key Dependencies

#### Backend Dependencies
- `pyyaml`: Configuration management
- `openai`: LLM integration for planning
- `fastapi`: API server for frontend integration
- `requests`: HTTP client for email API integration
- `pytest`: Testing framework
- `sqlite3`: Database backend with hierarchical project management

#### Frontend Dependencies
- `next`: React framework with App Router (v15.4+)
- `react`: Modern React with hooks and Suspense (v19+)
- `typescript`: Type safety and developer experience
- `tailwindcss`: Utility-first CSS framework
- `@radix-ui/*`: Accessible UI primitives (lazy-loaded)
- `recharts`: Data visualization library (code-split)
- `@uiw/react-md-editor`: Markdown editing (lazy-loaded)
- `lucide-react`: Modern icon library (optimized imports)
- `jest` + `@testing-library/react`: Testing infrastructure

### Error Handling & Logging
- Comprehensive logging throughout the system using Python's `logging` module
- OAuth token refresh with automatic retry logic
- Email connection error handling with fallback modes
- LLM API error handling with informative user messages

This architecture enables a seamless workflow from email processing through planning to execution and reflection, with robust data persistence and analytics throughout.

## Recent Architecture Improvements (2025)

### Frontend Modernization & Performance Optimization

The Echo frontend has undergone comprehensive modernization with focus on performance, maintainability, and user experience:

#### ✅ **Code Splitting & Lazy Loading**
- **Heavy Component Splitting**: DevPanel, MarkdownEditor, Chart components, ProjectWizard, and Visualizations are now lazy-loaded
- **Bundle Optimization**: 30-40% reduction in initial bundle size through strategic code splitting
- **Progressive Loading**: Skeleton states and Suspense boundaries for smooth user experience
- **Performance Monitoring**: Real-time metrics tracking component load times and bundle performance

#### ✅ **Component Organization**
- **Feature-Based Structure**: Components organized by domain (cards/, creation/, visualization/, shared/)
- **Import Path Standardization**: Clean, predictable import structure with barrel exports
- **Type Safety**: Comprehensive TypeScript coverage with proper interface definitions
- **Lazy Import Utilities**: Dedicated lazy-loading wrappers with loading states

#### ✅ **Database Configuration Centralization**
- **DatabaseConfig Class**: Centralized path management in `echo/config/database.py`
- **Environment Consistency**: Unified database paths across development, testing, and production
- **Migration Support**: Automatic legacy database path migration
- **Test Isolation**: Dedicated test database configuration

#### ✅ **Testing Infrastructure Enhancement**
- **Lazy Component Testing**: Specialized utilities for testing React.lazy and dynamic imports
- **Heavy Dependency Mocking**: Performance-optimized mocks for recharts, markdown editors
- **Performance Test Coverage**: 98.8% coverage for performance monitoring utilities
- **Suspense Testing**: Proper testing of Suspense boundaries and error states

#### ✅ **Build & Development Optimization**
- **Webpack Optimization**: Custom chunk splitting for libraries (recharts, radix-ui, lucide-react)
- **Bundle Analysis**: `npm run build:analyze` for performance insights
- **Development Tools**: Enhanced DevPanel with performance metrics
- **Next.js 14+ Features**: App Router, Server Components, and static optimization

### Technical Debt Resolution

#### **Issues Resolved**
1. **Build System**: Fixed useSearchParams static generation issues with proper Suspense boundaries
2. **Import Dependencies**: Resolved circular dependencies and broken component imports
3. **Database Paths**: Eliminated hardcoded database paths throughout the system
4. **Component Architecture**: Removed deprecated conversation components, added proper error boundaries
5. **Test Coverage**: Enhanced test suite to handle new lazy loading architecture

#### **Performance Impact**
- **Initial Load Time**: 30-40% faster due to code splitting
- **Bundle Size**: Significant reduction through strategic chunk splitting
- **Memory Usage**: Improved through lazy loading of heavy dependencies
- **Developer Experience**: Better build times and hot reload performance

### Development Workflow

#### **Recommended Development Flow**
1. **Frontend Development**: Use `npm run dev` in `/frontend` directory
2. **Performance Monitoring**: Check browser console for load time metrics in development
3. **Bundle Analysis**: Run `npm run build:analyze` to inspect bundle composition
4. **Testing**: Use `npm run test:watch` for development, `npm run test:coverage` for CI
5. **Backend Integration**: Start API server with `python api_server.py` from root

#### **Code Standards**
- **Component Creation**: Use lazy loading for components >50KB or with heavy dependencies
- **Import Organization**: Prefer lazy imports from `index.lazy.ts` for performance-critical paths
- **Testing**: Always test lazy components with provided utilities in `test-utils/`
- **Database Access**: Use `DatabaseConfig` methods instead of hardcoded paths
- **Performance**: Monitor component load times with performance utilities

This modernized architecture provides a solid foundation for continued development with excellent performance characteristics and maintainability.

## Git Workflow & Development Practices

### Branch Strategy
Echo uses a feature-branch workflow with structured development practices:

```bash
# Standard branch naming conventions
feature/descriptive-feature-name     # New features
fix/issue-description               # Bug fixes  
refactor/component-reorganization   # Code improvements
docs/update-architecture-guides     # Documentation updates

# Branch management
git checkout -b feature/new-functionality
git add .
git commit -m "feat: implement new functionality with comprehensive tests"
git push -u origin feature/new-functionality
```

### Commit Message Standards
Follow conventional commit format for automated changelog generation and semantic versioning:

```bash
# Format: <type>(<scope>): <description>
# Examples:
feat(frontend): add lazy loading for heavy components
fix(api): resolve database connection timeout issue
refactor(database): centralize configuration management
docs(claude): update instruction files for new architecture
test(projects): add comprehensive integration test suite
perf(frontend): optimize bundle size with code splitting
```

### Code Review Process
Use Claude Code's built-in review capabilities for comprehensive code analysis:

```bash
# Review current changes before committing
/review

# Review specific files or directories
/review frontend/src/components/projects/
/review echo/api/routers/

# Review with specific focus areas
/review --focus=performance,security,maintainability
```

## Session Management with Claude Code

### Effective Session Commands
Leverage Claude Code's session management for focused development:

#### Starting Focused Work Sessions
```bash
# Start sessions with descriptive context
/session start "Feature: implementing category-based project planning"
/session start "Fix: resolving frontend performance issues with lazy loading"  
/session start "Refactor: centralizing database configuration patterns"
/session start "Testing: comprehensive API endpoint validation"
```

#### Managing Session Context
```bash
# Check current session status and progress
/session status

# Pause with context preservation
/session pause "switching to urgent bug fix in production"

# Resume with full context restoration
/session resume

# Update session description as work evolves
/session update "expanded to include frontend optimization and testing"
```

#### Session Best Practices
1. **Focused Scope**: Keep sessions focused on single features or related changes
2. **Context Preservation**: Use descriptive pause reasons to maintain continuity
3. **Progress Tracking**: Regularly check session status during long development cycles
4. **Clean Transitions**: Properly end sessions before major context switches

### Development Workflow Integration
```bash
# Typical development flow with session management
/session start "Feature: adding real-time project status updates"

# Development work...
git add .
/commit  # Use Claude's commit assistant for proper formatting

# Testing phase
npm run test:coverage  # Frontend testing
python -m pytest tests/ --cov=echo  # Backend testing

# Performance validation
npm run build:analyze  # Bundle analysis
/session update "completed implementation, running final performance validation"

# Code review before PR
/review --focus=performance,security
/session end "feature complete, ready for PR creation"
```

## Cross-Component Development Patterns

### Full-Stack Feature Development
When implementing features that span multiple components:

1. **Start with API Design** (`echo/api/`)
   - Define request/response models
   - Implement router endpoints with validation
   - Add comprehensive tests

2. **Backend Implementation** (`echo/`)
   - Update core business logic
   - Integrate with database using `DatabaseConfig`
   - Add analytics and logging

3. **Frontend Integration** (`frontend/`)
   - Create lazy-loaded components for performance
   - Implement proper error boundaries
   - Add comprehensive test coverage

4. **Performance Optimization**
   - Monitor bundle size impact
   - Ensure proper code splitting
   - Validate load time metrics

### Database Integration Patterns
Always use centralized database configuration:

```python
# Correct pattern using DatabaseConfig
from echo.config.database import DatabaseConfig

# Get database paths consistently
session_db = DatabaseConfig.get_session_db_path()
projects_db = DatabaseConfig.get_projects_db_path()

# Test mode support
test_db = DatabaseConfig.get_session_db_path(test_mode=True)
```

### Frontend Performance Patterns
Follow established lazy loading patterns for optimal performance:

```typescript
// Lazy loading for heavy components
const LazyProjectWizard = lazy(() => 
  import('./projects/ProjectWizard').then(module => ({
    default: module.ProjectWizard
  }))
);

// Use with Suspense boundaries
<Suspense fallback={<ProjectWizardSkeleton />}>
  <LazyProjectWizard />
</Suspense>
```

## Performance Monitoring & Optimization

### Frontend Performance Tracking
Monitor performance metrics during development:

```bash
# Bundle analysis for size optimization
npm run build:analyze

# Development performance monitoring
npm run dev  # Check console for load time metrics

# Test coverage with performance focus  
npm run test:coverage -- --testNamePattern="performance"
```

### Backend Performance Patterns
```python
# Use efficient database queries
from echo.config.database import DatabaseConfig
import sqlite3

def get_projects_efficiently():
    """Example of efficient database access pattern."""
    db_path = DatabaseConfig.get_projects_db_path()
    with sqlite3.connect(db_path) as conn:
        # Use proper indexing and query optimization
        return conn.execute(
            "SELECT * FROM projects WHERE status = ? ORDER BY updated_at DESC",
            ("active",)
        ).fetchall()
```

### Performance Validation Checklist
Before committing performance-sensitive changes:

- [ ] Bundle size impact < 10% increase
- [ ] Initial page load < 2 seconds  
- [ ] Component lazy loading functional
- [ ] No performance regressions in tests
- [ ] Database queries optimized with proper indexing
- [ ] API response times < 200ms for common operations

## Testing Strategy Integration

### Multi-Layer Testing Approach
Echo maintains comprehensive test coverage across all layers:

#### Frontend Testing (`frontend/`)
```bash
# Component testing with lazy loading support
npm run test -- --testPathPattern="components"

# Performance utilities testing
npm run test -- --testPathPattern="performance"

# Integration testing with API mocking
npm run test -- --testPathPattern="integration"

# Visual regression testing  
npx playwright test tests/visual/
```

#### Backend Testing (`echo/`)
```bash
# Core module testing
python -m pytest tests/test_analytics.py -v
python -m pytest tests/test_journal.py -v

# API integration testing
python -m pytest tests/test_api_server.py -v

# Database and configuration testing
python -m pytest tests/test_database_config.py -v

# Full coverage analysis
python -m pytest tests/ --cov=echo --cov-report=html
```

### Test-Driven Development Patterns
When implementing new features:

1. **Write API Tests First** - Define expected behavior
2. **Implement Core Logic** - Meet test requirements  
3. **Add Frontend Tests** - Cover UI interactions
4. **Integration Testing** - Validate full workflow
5. **Performance Testing** - Ensure optimization goals

This comprehensive development framework ensures consistent, high-quality implementations across the entire Echo ecosystem.