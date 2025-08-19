/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable experimental optimizations
  experimental: {
    // Optimize package imports to reduce bundle size
    optimizePackageImports: [
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-collapsible',
      'lucide-react',
      'recharts'
    ],
  },
  
  // Server external packages
  serverExternalPackages: [
    'sqlite3'
  ],

  // Webpack optimizations
  webpack: (config, { isServer, dev }) => {
    // Production optimizations
    if (!dev && !isServer) {
      // Split heavy libraries into separate chunks
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          ...config.optimization.splitChunks,
          cacheGroups: {
            ...config.optimization.splitChunks.cacheGroups,
            // Charts library (recharts)
            charts: {
              name: 'charts',
              test: /[\\/]node_modules[\\/](recharts|d3-.*)[\\/]/,
              chunks: 'all',
              priority: 30,
            },
            // Markdown editor
            markdown: {
              name: 'markdown',
              test: /[\\/]node_modules[\\/](@uiw\/react-md-editor|react-markdown)[\\/]/,
              chunks: 'all',
              priority: 30,
            },
            // Radix UI components
            radix: {
              name: 'radix-ui',
              test: /[\\/]node_modules[\\/]@radix-ui[\\/]/,
              chunks: 'all',
              priority: 25,
            },
            // Icons
            icons: {
              name: 'icons',
              test: /[\\/]node_modules[\\/](lucide-react)[\\/]/,
              chunks: 'all',
              priority: 20,
            },
            // React and core libraries
            react: {
              name: 'react',
              test: /[\\/]node_modules[\\/](react|react-dom)[\\/]/,
              chunks: 'all',
              priority: 40,
            }
          }
        }
      };
    }

    return config;
  },

  // Bundle analyzer (optional - uncomment to analyze bundle size)
  // bundlePagesAnalyzer: process.env.ANALYZE === 'true',

  // ESLint configuration for build process
  eslint: {
    // Only check critical files during build to avoid failing on legacy code
    dirs: ['src/app', 'src/components/projects', 'src/components/ui'], 
    ignoreDuringBuilds: false, // Keep linting but with limited scope
  },
  
  // TypeScript configuration
  typescript: {
    ignoreBuildErrors: false, // Keep TypeScript checking enabled
  },

  // Performance optimizations
  poweredByHeader: false,
  compress: true,

  // Image optimization
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
  }
};

module.exports = nextConfig;