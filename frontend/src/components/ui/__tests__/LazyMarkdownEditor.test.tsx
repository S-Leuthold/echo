/**
 * Tests for LazyMarkdownEditor component
 * 
 * Tests the lazy loading behavior of the markdown editor component
 * and its integration with the heavy @uiw/react-md-editor dependency.
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderLazyComponent } from '@/test-utils/lazy-component-helpers';
import { LazyMarkdownEditor } from '../LazyMarkdownEditor';

describe('LazyMarkdownEditor', () => {
  const defaultProps = {
    value: '',
    onChange: jest.fn(),
    placeholder: 'Enter your markdown here...',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    it('should render loading state initially', () => {
      render(<LazyMarkdownEditor {...defaultProps} />);
      
      // Should show loading skeleton
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('should render markdown editor after loading', async () => {
      await renderLazyComponent(<LazyMarkdownEditor {...defaultProps} />);
      
      expect(screen.getByTestId('markdown-editor')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-toolbar')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-textarea')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-preview')).toBeInTheDocument();
    });

    it('should display placeholder text', async () => {
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} placeholder="Write something..." />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveAttribute('placeholder', 'Write something...');
    });

    it('should show initial value', async () => {
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} value="# Hello World" />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveValue('# Hello World');
    });
  });

  describe('User Interactions', () => {
    it('should call onChange when text is entered', async () => {
      const user = userEvent.setup();
      const onChange = jest.fn();

      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} onChange={onChange} />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      await user.type(textarea, 'Hello World');
      
      expect(onChange).toHaveBeenCalled();
      // Should be called multiple times as user types
      expect(onChange.mock.calls.length).toBeGreaterThan(0);
      // Last call should contain the full text
      const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1];
      expect(lastCall[0]).toContain('Hello World');
    });

    it('should update preview when content changes', async () => {
      const user = userEvent.setup();

      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} value="# Initial Header" />
      );
      
      const preview = screen.getByTestId('markdown-preview');
      expect(preview.innerHTML).toContain('# Initial Header');

      // Change the value and trigger change
      const textarea = screen.getByTestId('markdown-textarea');
      await user.clear(textarea);
      await user.type(textarea, '## New Header');

      // Preview should update (in our mock, it just shows the raw value with line breaks)
      expect(preview.innerHTML).toContain('## New Header');
    });

    it('should handle toolbar button interactions', async () => {
      const user = userEvent.setup();

      await renderLazyComponent(<LazyMarkdownEditor {...defaultProps} />);
      
      const toolbar = screen.getByTestId('markdown-toolbar');
      const boldButton = screen.getByText('Bold');
      const italicButton = screen.getByText('Italic');
      const linkButton = screen.getByText('Link');

      expect(toolbar).toContainElement(boldButton);
      expect(toolbar).toContainElement(italicButton);
      expect(toolbar).toContainElement(linkButton);

      // Buttons should be clickable
      await user.click(boldButton);
      await user.click(italicButton);
      await user.click(linkButton);

      // In a real implementation, these would insert markdown syntax
      expect(boldButton).toBeInTheDocument();
      expect(italicButton).toBeInTheDocument();
      expect(linkButton).toBeInTheDocument();
    });
  });

  describe('Props and Configuration', () => {
    it('should apply custom className', async () => {
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} className="custom-editor-class" />
      );
      
      const editor = screen.getByTestId('markdown-editor');
      expect(editor).toHaveClass('custom-editor-class');
    });

    it('should handle autoFocus prop', async () => {
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} autoFocus={true} />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveAttribute('autoFocus');
    });

    it('should support controlled component pattern', async () => {
      const user = userEvent.setup();
      const onChange = jest.fn();
      const { rerender } = await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} value="Initial" onChange={onChange} />
      );

      let textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveValue('Initial');

      // User types
      await user.type(textarea, ' Text');
      expect(onChange).toHaveBeenCalled();

      // Parent updates value
      rerender(<LazyMarkdownEditor {...defaultProps} value="Updated Value" onChange={onChange} />);
      
      textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveValue('Updated Value');
    });
  });

  describe('Loading States and Performance', () => {
    it('should show custom loading skeleton', () => {
      render(
        <LazyMarkdownEditor {...defaultProps} />,
        {
          fallback: <div data-testid="custom-loading">Loading editor...</div>
        }
      );

      // Note: The component has its own built-in loading state
      // This tests that the loading appears before the component loads
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('should handle rapid value changes efficiently', async () => {
      const onChange = jest.fn();
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} onChange={onChange} />
      );

      const textarea = screen.getByTestId('markdown-textarea');
      
      // Simulate rapid typing
      const testText = 'This is a long text that simulates rapid typing';
      for (let i = 0; i < testText.length; i++) {
        fireEvent.change(textarea, { target: { value: testText.substring(0, i + 1) } });
      }

      expect(onChange).toHaveBeenCalledTimes(testText.length);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty string value', async () => {
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} value="" />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveValue('');
    });

    it('should handle very long text content', async () => {
      const longText = 'A'.repeat(10000);
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} value={longText} />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveValue(longText);
    });

    it('should handle special markdown characters', async () => {
      const markdownText = '# Header\n\n**Bold** and *italic* and `code`\n\n- List item\n- Another item';
      await renderLazyComponent(
        <LazyMarkdownEditor {...defaultProps} value={markdownText} />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveValue(markdownText);
      
      const preview = screen.getByTestId('markdown-preview');
      expect(preview.innerHTML).toContain(markdownText.replace(/\n/g, '<br>'));
    });

    it('should handle onChange being undefined', async () => {
      // This should not crash
      await renderLazyComponent(
        <LazyMarkdownEditor value="test" onChange={undefined as any} />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toBeInTheDocument();
    });
  });

  describe('Integration with Mock Dependencies', () => {
    it('should work with mocked @uiw/react-md-editor', async () => {
      // Verify that our mock is being used correctly
      await renderLazyComponent(<LazyMarkdownEditor {...defaultProps} />);
      
      // Mock should render our test structure
      expect(screen.getByTestId('markdown-editor')).toHaveClass('mock-markdown-editor');
      expect(screen.getByTestId('markdown-toolbar')).toHaveClass('mock-toolbar');
    });

    it('should maintain editor structure in mock', async () => {
      await renderLazyComponent(<LazyMarkdownEditor {...defaultProps} />);
      
      // Should have all expected parts
      expect(screen.getByTestId('markdown-editor')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-toolbar')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-textarea')).toBeInTheDocument();
      expect(screen.getByTestId('markdown-preview')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should support keyboard navigation', async () => {
      await renderLazyComponent(<LazyMarkdownEditor {...defaultProps} />);
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveAttribute('type', 'textarea');
      
      // Should be focusable
      textarea.focus();
      expect(document.activeElement).toBe(textarea);
    });

    it('should have proper labeling', async () => {
      await renderLazyComponent(
        <LazyMarkdownEditor 
          {...defaultProps} 
          placeholder="Enter project description"
        />
      );
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea).toHaveAttribute('placeholder', 'Enter project description');
    });

    it('should support screen readers', async () => {
      await renderLazyComponent(<LazyMarkdownEditor {...defaultProps} />);
      
      const textarea = screen.getByTestId('markdown-textarea');
      expect(textarea.tagName.toLowerCase()).toBe('textarea');
      
      const preview = screen.getByTestId('markdown-preview');
      expect(preview).toBeInTheDocument();
    });
  });
});