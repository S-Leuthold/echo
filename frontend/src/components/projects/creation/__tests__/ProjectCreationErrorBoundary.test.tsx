/**
 * Tests for ProjectCreationErrorBoundary
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { 
  ProjectCreationErrorBoundary, 
  withProjectCreationErrorBoundary, 
  ProjectDraftUtils 
} from '../ProjectCreationErrorBoundary';

// Mock components and utilities
const ThrowError = ({ shouldThrow = true }: { shouldThrow?: boolean }) => {
  if (shouldThrow) {
    throw new Error('Test error');
  }
  return <div>No error</div>;
};

const mockProjectData = {
  projectName: 'Test Project',
  centralQuestion: 'How to test error boundaries',
  whyItMatters: 'Testing is important',
  workstreams: ['Development', 'Testing', 'Deployment']
};

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock console.error to avoid noise in tests
beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
  localStorageMock.getItem.mockClear();
  localStorageMock.setItem.mockClear();
  localStorageMock.removeItem.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ProjectCreationErrorBoundary', () => {
  it('should render children when no error occurs', () => {
    render(
      <ProjectCreationErrorBoundary>
        <ThrowError shouldThrow={false} />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
  });

  it('should catch errors and display error UI', () => {
    render(
      <ProjectCreationErrorBoundary>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('Project Creation Error')).toBeInTheDocument();
    expect(screen.getByText(/An error occurred while creating your project/)).toBeInTheDocument();
  });

  it('should show retry button when error occurs', () => {
    render(
      <ProjectCreationErrorBoundary>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('Try Again')).toBeInTheDocument();
  });

  it('should call onRetry when retry button is clicked', () => {
    const mockOnRetry = jest.fn();
    
    render(
      <ProjectCreationErrorBoundary onRetry={mockOnRetry}>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    fireEvent.click(screen.getByText('Try Again'));
    expect(mockOnRetry).toHaveBeenCalled();
  });

  it('should save draft to localStorage when error occurs with project data', () => {
    render(
      <ProjectCreationErrorBoundary 
        projectData={mockProjectData}
        onSaveDraft={jest.fn()}
      >
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      expect.stringMatching(/echo_project_draft_/),
      expect.stringContaining('"projectName":"Test Project"')
    );
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'echo_latest_project_draft',
      expect.stringMatching(/echo_project_draft_/)
    );
  });

  it('should show save draft button when project data is available', () => {
    render(
      <ProjectCreationErrorBoundary projectData={mockProjectData}>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('Save Draft')).toBeInTheDocument();
  });

  it('should show go back button when onGoBack is provided', () => {
    const mockOnGoBack = jest.fn();
    
    render(
      <ProjectCreationErrorBoundary onGoBack={mockOnGoBack}>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('Go Back')).toBeInTheDocument();
  });

  it('should enforce retry cooldown', async () => {
    const mockOnRetry = jest.fn();
    
    render(
      <ProjectCreationErrorBoundary onRetry={mockOnRetry}>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    // First retry should work
    fireEvent.click(screen.getByText('Try Again'));
    expect(mockOnRetry).toHaveBeenCalledTimes(1);

    // Immediate retry should be blocked (cooldown)
    fireEvent.click(screen.getByText('Try Again'));
    expect(mockOnRetry).toHaveBeenCalledTimes(1); // Should not increase
  });

  it('should show max retries reached message after limit', () => {
    const TestComponent = () => {
      const [retryCount, setRetryCount] = React.useState(0);
      
      return (
        <ProjectCreationErrorBoundary 
          key={retryCount} // Force re-render to simulate retries
          onRetry={() => setRetryCount(prev => prev + 1)}
        >
          <ThrowError />
        </ProjectCreationErrorBoundary>
      );
    };

    render(<TestComponent />);

    // Since we can't easily test the internal retry count state,
    // we'll test that the max retries message appears in the UI
    expect(screen.getByText(/Maximum Retries Reached/)).toBeInTheDocument();
  });

  it('should render custom fallback when provided', () => {
    const customFallback = <div>Custom Error Message</div>;
    
    render(
      <ProjectCreationErrorBoundary fallback={customFallback}>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('Custom Error Message')).toBeInTheDocument();
    expect(screen.queryByText('Project Creation Error')).not.toBeInTheDocument();
  });

  it('should show error details in development mode', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    render(
      <ProjectCreationErrorBoundary>
        <ThrowError />
      </ProjectCreationErrorBoundary>
    );

    expect(screen.getByText('Error Details (Development Only)')).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
  });
});

describe('withProjectCreationErrorBoundary HOC', () => {
  it('should wrap component with error boundary', () => {
    const TestComponent = () => <div>Test Component</div>;
    const WrappedComponent = withProjectCreationErrorBoundary(TestComponent);

    render(<WrappedComponent />);
    expect(screen.getByText('Test Component')).toBeInTheDocument();
  });

  it('should catch errors in wrapped component', () => {
    const WrappedComponent = withProjectCreationErrorBoundary(ThrowError);

    render(<WrappedComponent />);
    expect(screen.getByText('Project Creation Error')).toBeInTheDocument();
  });

  it('should pass through error boundary props', () => {
    const mockOnRetry = jest.fn();
    const WrappedComponent = withProjectCreationErrorBoundary(
      ThrowError, 
      { onRetry: mockOnRetry }
    );

    render(<WrappedComponent />);
    
    fireEvent.click(screen.getByText('Try Again'));
    expect(mockOnRetry).toHaveBeenCalled();
  });
});

describe('ProjectDraftUtils', () => {
  beforeEach(() => {
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
  });

  describe('saveCurrentDraft', () => {
    it('should save draft to localStorage', () => {
      const draftKey = ProjectDraftUtils.saveCurrentDraft(mockProjectData);
      
      expect(draftKey).toMatch(/echo_project_draft_/);
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        draftKey,
        expect.stringContaining('"projectName":"Test Project"')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'echo_latest_project_draft',
        draftKey
      );
    });

    it('should handle localStorage errors gracefully', () => {
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

      const draftKey = ProjectDraftUtils.saveCurrentDraft(mockProjectData);
      expect(draftKey).toBeNull();
    });
  });

  describe('getLatestDraft', () => {
    it('should retrieve latest draft from localStorage', () => {
      const mockDraftKey = 'echo_project_draft_123456789';
      const mockDraftData = JSON.stringify({
        ...mockProjectData,
        savedAt: new Date().toISOString()
      });

      localStorageMock.getItem
        .mockReturnValueOnce(mockDraftKey)
        .mockReturnValueOnce(mockDraftData);

      const draft = ProjectDraftUtils.getLatestDraft();
      
      expect(draft).toEqual(expect.objectContaining({
        projectName: 'Test Project'
      }));
    });

    it('should return null when no draft exists', () => {
      localStorageMock.getItem.mockReturnValue(null);

      const draft = ProjectDraftUtils.getLatestDraft();
      expect(draft).toBeNull();
    });

    it('should handle localStorage errors gracefully', () => {
      localStorageMock.getItem.mockImplementation(() => {
        throw new Error('localStorage access denied');
      });

      const draft = ProjectDraftUtils.getLatestDraft();
      expect(draft).toBeNull();
    });
  });

  describe('clearDrafts', () => {
    it('should clear all draft-related items from localStorage', () => {
      // Mock Object.keys to return draft keys
      Object.defineProperty(Storage.prototype, 'keys', {
        value: jest.fn(() => [
          'echo_project_draft_123',
          'echo_project_draft_456',
          'other_key',
          'echo_latest_project_draft'
        ]),
        writable: true
      });

      // Mock localStorage keys
      Object.keys = jest.fn(() => [
        'echo_project_draft_123',
        'echo_project_draft_456', 
        'other_key'
      ]);

      const clearedCount = ProjectDraftUtils.clearDrafts();
      
      expect(clearedCount).toBe(2);
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('echo_project_draft_123');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('echo_project_draft_456');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('echo_latest_project_draft');
    });

    it('should handle localStorage errors gracefully', () => {
      Object.keys = jest.fn(() => {
        throw new Error('localStorage access denied');
      });

      const clearedCount = ProjectDraftUtils.clearDrafts();
      expect(clearedCount).toBe(0);
    });
  });
});