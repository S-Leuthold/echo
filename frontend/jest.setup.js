import '@testing-library/jest-dom'
import React from 'react'

// Mock heavy dependencies before any tests run
jest.mock('recharts', () => ({
  ResponsiveContainer: ({ children, ...props }) => React.createElement('div', { 'data-testid': 'responsive-container', ...props }, children),
  LineChart: ({ data, children, ...props }) => React.createElement('div', { 'data-testid': 'line-chart', 'data-chart-data': JSON.stringify(data), ...props }, children),
  BarChart: ({ data, children, ...props }) => React.createElement('div', { 'data-testid': 'bar-chart', 'data-chart-data': JSON.stringify(data), ...props }, children),
  AreaChart: ({ data, children, ...props }) => React.createElement('div', { 'data-testid': 'area-chart', 'data-chart-data': JSON.stringify(data), ...props }, children),
  PieChart: ({ data, children, ...props }) => React.createElement('div', { 'data-testid': 'pie-chart', 'data-chart-data': JSON.stringify(data), ...props }, children),
  XAxis: (props) => React.createElement('div', { 'data-testid': 'x-axis', ...props }),
  YAxis: (props) => React.createElement('div', { 'data-testid': 'y-axis', ...props }),
  CartesianGrid: (props) => React.createElement('div', { 'data-testid': 'cartesian-grid', ...props }),
  Tooltip: (props) => React.createElement('div', { 'data-testid': 'chart-tooltip', ...props }),
  Legend: (props) => React.createElement('div', { 'data-testid': 'chart-legend', ...props }),
  Line: (props) => React.createElement('div', { 'data-testid': 'line', ...props }),
  Bar: (props) => React.createElement('div', { 'data-testid': 'bar', ...props }),
  Area: (props) => React.createElement('div', { 'data-testid': 'area', ...props }),
  Cell: (props) => React.createElement('div', { 'data-testid': 'cell', ...props }),
}));

jest.mock('@uiw/react-md-editor', () => ({
  __esModule: true,
  default: ({ value, onChange, placeholder, className = '', autoFocus = false, ...props }) => {
    return React.createElement('div', { className: `mock-markdown-editor ${className}`, 'data-testid': 'markdown-editor' },
      React.createElement('div', { className: 'mock-toolbar', 'data-testid': 'markdown-toolbar' },
        React.createElement('button', { type: 'button' }, 'Bold'),
        React.createElement('button', { type: 'button' }, 'Italic'),
        React.createElement('button', { type: 'button' }, 'Link')
      ),
      React.createElement('textarea', {
        value,
        onChange: (e) => onChange && onChange(e.target.value),
        placeholder,
        autoFocus,
        'data-testid': 'markdown-textarea',
        className: 'w-full h-32 p-2 border rounded',
        ...props
      }),
      React.createElement('div', { className: 'mock-preview', 'data-testid': 'markdown-preview' },
        React.createElement('div', { dangerouslySetInnerHTML: { __html: value ? value.replace(/\n/g, '<br>') : '' } })
      )
    );
  },
}));

jest.mock('novel', () => ({
  Editor: ({ value, onChange, placeholder, className = '', autoFocus = false }) => {
    return React.createElement('div', { className: `mock-novel-editor ${className}`, 'data-testid': 'novel-editor' },
      React.createElement('div', { className: 'mock-editor-toolbar', 'data-testid': 'novel-toolbar' },
        React.createElement('button', { type: 'button' }, 'Format'),
        React.createElement('button', { type: 'button' }, 'Insert')
      ),
      React.createElement('div', {
        contentEditable: true,
        'data-testid': 'novel-content',
        className: 'min-h-[100px] p-3 border rounded',
        onInput: (e) => onChange && onChange(e.currentTarget.textContent || ''),
        suppressContentEditableWarning: true
      }, value || placeholder)
    );
  },
}));

// Mock Next.js dynamic imports
jest.mock('next/dynamic', () => {
  return jest.fn((importFunction, options = {}) => {
    // Create a mock component that simulates the dynamic import behavior
    const MockComponent = (props) => {
      // For tests, we want to simulate that the component has loaded
      // In real usage, this would be the actual component after lazy loading
      
      // Try to get the actual component synchronously for tests
      try {
        const module = importFunction();
        if (module && module.then) {
          // It's a promise, return loading state for now
          if (options.loading && options.ssr === false) {
            return options.loading(props);
          }
          return React.createElement('div', { 'data-testid': 'loading-component' }, 'Loading...');
        } else {
          // Synchronous module, render it
          const Component = module.default || module;
          return React.createElement(Component, props);
        }
      } catch (error) {
        // Fallback to mock component
        if (options.loading && options.ssr === false) {
          return options.loading(props);
        }
        return React.createElement('div', { 'data-testid': 'mock-dynamic-component' }, 'Dynamic Component');
      }
    };
    
    MockComponent.displayName = 'MockDynamicComponent';
    return MockComponent;
  });
});

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
    }
  },
  useSearchParams() {
    return new URLSearchParams()
  },
  usePathname() {
    return ''
  },
}))

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}))

// Mock IntersectionObserver  
global.IntersectionObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}))

// Mock fetch for API tests
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve({}),
    text: () => Promise.resolve(''),
    headers: new Headers(),
    body: null,
    bodyUsed: false,
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    blob: () => Promise.resolve(new Blob()),
    formData: () => Promise.resolve(new FormData()),
    clone: jest.fn(),
    url: '',
    redirected: false,
    statusText: 'OK',
    type: 'default',
  })
);

// Mock performance API for performance monitoring tests
Object.defineProperty(window, 'performance', {
  writable: true,
  value: {
    mark: jest.fn(),
    measure: jest.fn(),
    getEntriesByName: jest.fn(() => []),
    getEntriesByType: jest.fn(() => []),
    now: jest.fn(() => Date.now()),
    clearMarks: jest.fn(),
    clearMeasures: jest.fn(),
  },
});

// Mock SWR
jest.mock('swr', () => ({
  default: jest.fn(() => ({
    data: null,
    error: null,
    isLoading: false,
    mutate: jest.fn(),
  })),
  mutate: jest.fn(),
}));

// Setup console warnings/errors suppression for expected test scenarios
const originalError = console.error;
const originalWarn = console.warn;

beforeAll(() => {
  console.error = (...args) => {
    // Suppress specific warnings that are expected in tests
    if (typeof args[0] === 'string') {
      if (args[0].includes('ReactDOM.render is no longer supported')) return;
      if (args[0].includes('Warning: componentWillReceiveProps')) return;
      if (args[0].includes('Warning: React.createFactory()')) return;
    }
    originalError.call(console, ...args);
  };

  console.warn = (...args) => {
    // Suppress specific warnings
    if (typeof args[0] === 'string') {
      if (args[0].includes('componentWillMount has been renamed')) return;
    }
    originalWarn.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
  console.warn = originalWarn;
});