/**
 * Mock implementations for heavy dependencies
 * 
 * These mocks replace expensive libraries during testing to improve
 * performance and eliminate external dependencies.
 */

import { ComponentProps, ReactElement } from 'react';

// Mock recharts components
export const mockRechartsComponents = {
  ResponsiveContainer: ({ children, ...props }: any) => (
    <div data-testid="responsive-container" {...props}>
      {children}
    </div>
  ),
  
  LineChart: ({ data, children, ...props }: any) => (
    <div data-testid="line-chart" data-chart-data={JSON.stringify(data)} {...props}>
      {children}
    </div>
  ),
  
  BarChart: ({ data, children, ...props }: any) => (
    <div data-testid="bar-chart" data-chart-data={JSON.stringify(data)} {...props}>
      {children}
    </div>
  ),
  
  AreaChart: ({ data, children, ...props }: any) => (
    <div data-testid="area-chart" data-chart-data={JSON.stringify(data)} {...props}>
      {children}
    </div>
  ),
  
  PieChart: ({ data, children, ...props }: any) => (
    <div data-testid="pie-chart" data-chart-data={JSON.stringify(data)} {...props}>
      {children}
    </div>
  ),
  
  XAxis: (props: any) => <div data-testid="x-axis" {...props} />,
  YAxis: (props: any) => <div data-testid="y-axis" {...props} />,
  CartesianGrid: (props: any) => <div data-testid="cartesian-grid" {...props} />,
  Tooltip: (props: any) => <div data-testid="chart-tooltip" {...props} />,
  Legend: (props: any) => <div data-testid="chart-legend" {...props} />,
  Line: (props: any) => <div data-testid="line" {...props} />,
  Bar: (props: any) => <div data-testid="bar" {...props} />,
  Area: (props: any) => <div data-testid="area" {...props} />,
  Cell: (props: any) => <div data-testid="cell" {...props} />,
};

// Mock @uiw/react-md-editor
export const MockMarkdownEditor = ({ 
  value, 
  onChange, 
  placeholder,
  className = '',
  autoFocus = false,
  ...props 
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}) => {
  return (
    <div className={`mock-markdown-editor ${className}`} data-testid="markdown-editor">
      <div className="mock-toolbar" data-testid="markdown-toolbar">
        <button type="button">Bold</button>
        <button type="button">Italic</button>
        <button type="button">Link</button>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        data-testid="markdown-textarea"
        className="w-full h-32 p-2 border rounded"
        {...props}
      />
      <div className="mock-preview" data-testid="markdown-preview">
        <div dangerouslySetInnerHTML={{ __html: value.replace(/\n/g, '<br>') }} />
      </div>
    </div>
  );
};

// Mock Novel editor
export const MockNovelEditor = ({
  value,
  onChange,
  placeholder,
  className = '',
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}) => (
  <div className={`mock-novel-editor ${className}`} data-testid="novel-editor">
    <div className="mock-editor-toolbar" data-testid="novel-toolbar">
      <button type="button">Format</button>
      <button type="button">Insert</button>
    </div>
    <div 
      contentEditable
      data-testid="novel-content"
      className="min-h-[100px] p-3 border rounded"
      onInput={(e) => onChange(e.currentTarget.textContent || '')}
      suppressContentEditableWarning
    >
      {value || placeholder}
    </div>
  </div>
);

// Mock Dialog components for testing modals
export const MockDialog = ({ 
  open, 
  onOpenChange, 
  children 
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void; 
  children: React.ReactNode;
}) => {
  if (!open) return null;
  
  return (
    <div data-testid="dialog-overlay" className="fixed inset-0 bg-black/50">
      <div data-testid="dialog-content" className="fixed inset-4 bg-white rounded-lg p-4">
        <button 
          data-testid="dialog-close"
          onClick={() => onOpenChange(false)}
          className="absolute top-2 right-2"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
};

export const MockDialogContent = ({ 
  children, 
  className = '' 
}: { 
  children: React.ReactNode; 
  className?: string;
}) => (
  <div className={`mock-dialog-content ${className}`} data-testid="dialog-inner-content">
    {children}
  </div>
);

// Mock chart utility functions
export const mockChartUtils = {
  // Mock color palette generator
  generateColorPalette: (count: number) => 
    Array.from({ length: count }, (_, i) => `#${(i * 1234567).toString(16).substr(0, 6)}`),
  
  // Mock data transformation
  transformDataForChart: (data: any[]) => data,
  
  // Mock responsive breakpoint detection
  getResponsiveConfig: () => ({
    width: 800,
    height: 400,
    margin: { top: 5, right: 30, left: 20, bottom: 5 }
  })
};

// Performance testing mocks
export const mockPerformanceMetrics = {
  componentLoadTime: 150,
  bundleSize: 1024,
  renderTime: 16.7,
  memoryUsage: 5120000,
};

// Mock SWR for API testing
export const mockSWR = {
  useSWR: jest.fn(() => ({
    data: null,
    error: null,
    isLoading: false,
    mutate: jest.fn(),
  })),
  mutate: jest.fn(),
  cache: new Map(),
};

// Export all mocks as a single object for easy importing
export const heavyDependencyMocks = {
  recharts: mockRechartsComponents,
  markdownEditor: MockMarkdownEditor,
  novelEditor: MockNovelEditor,
  dialog: { Dialog: MockDialog, DialogContent: MockDialogContent },
  chartUtils: mockChartUtils,
  performance: mockPerformanceMetrics,
  swr: mockSWR,
};