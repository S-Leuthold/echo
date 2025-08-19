/**
 * AI-Powered Workstream Suggestion Logic
 * 
 * Analyzes project context and generates intelligent workstream suggestions
 * based on project type, domain, and complexity.
 */

import type { WorkstreamSuggestion } from '@/components/projects/creation/WorkstreamSuggestions';
import { 
  BookOpen, FileText, Cog, TestTube, Brain, 
  Target, Users, Calendar, Database, BarChart
} from 'lucide-react';

interface ProjectContext {
  projectName: string;
  centralQuestion: string;
  whyItMatters: string;
  existingWorkstreams: string[];
}

interface DomainPattern {
  keywords: string[];
  domain: string;
  workstreams: Omit<WorkstreamSuggestion, 'id' | 'confidence'>[];
}

// Domain-specific workstream patterns
const DOMAIN_PATTERNS: DomainPattern[] = [
  {
    domain: 'Research & Analysis',
    keywords: [
      'research', 'study', 'analyze', 'investigation', 'experiment', 
      'data', 'survey', 'hypothesis', 'findings', 'evidence',
      'literature', 'methodology', 'statistical', 'correlation'
    ],
    workstreams: [
      {
        name: 'Literature Review',
        objective: 'Review existing research and identify knowledge gaps',
        category: 'research',
        reasoning: 'Research projects need to understand current knowledge',
        icon: BookOpen
      },
      {
        name: 'Methodology Design',
        objective: 'Design research methods and data collection protocols',
        category: 'research',
        reasoning: 'Systematic approach ensures reliable results',
        icon: Target
      },
      {
        name: 'Data Collection',
        objective: 'Gather primary data through experiments or surveys',
        category: 'research',
        reasoning: 'Primary data is essential for new insights',
        icon: Database
      },
      {
        name: 'Statistical Analysis',
        objective: 'Process and analyze collected data',
        category: 'research',
        reasoning: 'Data analysis reveals patterns and conclusions',
        icon: BarChart
      },
      {
        name: 'Results Validation',
        objective: 'Verify findings through independent validation',
        category: 'testing',
        reasoning: 'Validation ensures research reliability',
        icon: TestTube
      }
    ]
  },
  {
    domain: 'Software Development',
    keywords: [
      'develop', 'build', 'code', 'software', 'app', 'system',
      'api', 'database', 'frontend', 'backend', 'testing',
      'deployment', 'architecture', 'programming', 'framework'
    ],
    workstreams: [
      {
        name: 'Architecture Design',
        objective: 'Design system architecture and technical specifications',
        category: 'development',
        reasoning: 'Good architecture is the foundation of successful software',
        icon: Brain
      },
      {
        name: 'Core Development',
        objective: 'Implement main functionality and features',
        category: 'development',
        reasoning: 'Core implementation delivers the primary value',
        icon: Cog
      },
      {
        name: 'Testing & QA',
        objective: 'Comprehensive testing including unit, integration, and E2E tests',
        category: 'testing',
        reasoning: 'Testing ensures software quality and reliability',
        icon: TestTube
      },
      {
        name: 'Documentation',
        objective: 'Create technical documentation and user guides',
        category: 'documentation',
        reasoning: 'Documentation enables maintenance and user adoption',
        icon: FileText
      },
      {
        name: 'Deployment & DevOps',
        objective: 'Set up deployment pipeline and production infrastructure',
        category: 'development',
        reasoning: 'Deployment infrastructure enables reliable releases',
        icon: Target
      }
    ]
  },
  {
    domain: 'Product Development',
    keywords: [
      'product', 'feature', 'user', 'customer', 'market',
      'design', 'prototype', 'iteration', 'feedback', 'launch',
      'marketing', 'brand', 'strategy', 'competitive'
    ],
    workstreams: [
      {
        name: 'Market Research',
        objective: 'Analyze market needs and competitive landscape',
        category: 'research',
        reasoning: 'Market research guides product-market fit',
        icon: BarChart
      },
      {
        name: 'User Research',
        objective: 'Conduct user interviews and gather feedback',
        category: 'research',
        reasoning: 'User insights drive product decisions',
        icon: Users
      },
      {
        name: 'Prototype Development',
        objective: 'Build and iterate on product prototypes',
        category: 'development',
        reasoning: 'Prototypes validate concepts quickly',
        icon: Cog
      },
      {
        name: 'User Testing',
        objective: 'Test prototypes with real users',
        category: 'testing',
        reasoning: 'User testing validates usability and value',
        icon: TestTube
      },
      {
        name: 'Go-to-Market Strategy',
        objective: 'Plan product launch and marketing approach',
        category: 'admin',
        reasoning: 'Launch strategy determines market success',
        icon: Target
      }
    ]
  },
  {
    domain: 'Business Strategy',
    keywords: [
      'strategy', 'business', 'planning', 'growth', 'revenue',
      'operations', 'process', 'efficiency', 'optimization',
      'stakeholder', 'budget', 'roi', 'metrics', 'kpi'
    ],
    workstreams: [
      {
        name: 'Strategic Planning',
        objective: 'Define goals, objectives, and key strategies',
        category: 'admin',
        reasoning: 'Strategic planning provides direction and focus',
        icon: Target
      },
      {
        name: 'Stakeholder Alignment',
        objective: 'Engage stakeholders and build consensus',
        category: 'admin',
        reasoning: 'Stakeholder buy-in ensures successful execution',
        icon: Users
      },
      {
        name: 'Process Analysis',
        objective: 'Analyze current processes and identify improvements',
        category: 'research',
        reasoning: 'Process optimization drives efficiency',
        icon: BarChart
      },
      {
        name: 'Implementation Planning',
        objective: 'Create detailed implementation roadmap',
        category: 'admin',
        reasoning: 'Clear implementation plan ensures execution',
        icon: Calendar
      },
      {
        name: 'Performance Monitoring',
        objective: 'Track metrics and measure success',
        category: 'admin',
        reasoning: 'Monitoring enables continuous improvement',
        icon: BarChart
      }
    ]
  }
];

// Complexity-based workstreams that apply to most projects
const COMPLEXITY_WORKSTREAMS = [
  {
    name: 'Risk Assessment',
    objective: 'Identify and mitigate project risks',
    category: 'admin' as const,
    reasoning: 'Risk management prevents project failures',
    icon: Brain,
    minComplexity: 'medium'
  },
  {
    name: 'Stakeholder Communication',
    objective: 'Regular updates and communication with stakeholders',
    category: 'admin' as const,
    reasoning: 'Communication keeps stakeholders informed',
    icon: Users,
    minComplexity: 'medium'
  },
  {
    name: 'Quality Assurance',
    objective: 'Ensure deliverables meet quality standards',
    category: 'testing' as const,
    reasoning: 'Quality assurance maintains standards',
    icon: TestTube,
    minComplexity: 'high'
  },
  {
    name: 'Final Documentation',
    objective: 'Comprehensive project documentation and handover',
    category: 'documentation' as const,
    reasoning: 'Documentation preserves knowledge',
    icon: FileText,
    minComplexity: 'low'
  }
];

/**
 * Calculate project complexity based on description length and domain keywords
 */
function calculateProjectComplexity(context: ProjectContext): 'low' | 'medium' | 'high' {
  const totalText = `${context.projectName} ${context.centralQuestion} ${context.whyItMatters}`.toLowerCase();
  
  // Length-based complexity
  const totalLength = totalText.length;
  let complexityScore = 0;
  
  if (totalLength > 200) complexityScore += 2;
  else if (totalLength > 100) complexityScore += 1;
  
  // Domain complexity indicators
  const complexityKeywords = [
    'integration', 'scalability', 'security', 'performance',
    'multiple', 'stakeholders', 'phases', 'distributed',
    'complex', 'sophisticated', 'advanced', 'comprehensive'
  ];
  
  const complexityMatches = complexityKeywords.filter(keyword => 
    totalText.includes(keyword)
  ).length;
  
  complexityScore += Math.min(complexityMatches, 3);
  
  // Existing workstreams indicate complexity
  if (context.existingWorkstreams.length > 2) complexityScore += 1;
  
  if (complexityScore >= 4) return 'high';
  if (complexityScore >= 2) return 'medium';
  return 'low';
}

/**
 * Identify the most relevant domain for the project
 */
function identifyProjectDomain(context: ProjectContext): DomainPattern | null {
  const totalText = `${context.projectName} ${context.centralQuestion} ${context.whyItMatters}`.toLowerCase();
  
  let bestMatch: { domain: DomainPattern; score: number } | null = null;
  
  for (const domain of DOMAIN_PATTERNS) {
    const matchCount = domain.keywords.filter(keyword => 
      totalText.includes(keyword)
    ).length;
    
    const score = matchCount / domain.keywords.length;
    
    if (score > 0.1 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { domain, score };
    }
  }
  
  return bestMatch ? bestMatch.domain : null;
}

/**
 * Filter out workstreams that are too similar to existing ones
 */
function filterDuplicates(
  suggestions: WorkstreamSuggestion[],
  existingWorkstreams: string[]
): WorkstreamSuggestion[] {
  const existingNames = existingWorkstreams.map(name => name.toLowerCase());
  
  return suggestions.filter(suggestion => {
    const suggestionName = suggestion.name.toLowerCase();
    
    // Exact match
    if (existingNames.includes(suggestionName)) {
      return false;
    }
    
    // Similar match (check for key words)
    const suggestionWords = suggestionName.split(' ');
    const hasSimilar = existingNames.some(existing => {
      const existingWords = existing.split(' ');
      return suggestionWords.some(word => 
        word.length > 3 && existingWords.some(existingWord =>
          existingWord.includes(word) || word.includes(existingWord)
        )
      );
    });
    
    return !hasSimilar;
  });
}

/**
 * Generate AI-powered workstream suggestions based on project context
 */
export async function generateWorkstreamSuggestions(
  context: ProjectContext
): Promise<WorkstreamSuggestion[]> {
  const suggestions: WorkstreamSuggestion[] = [];
  
  // Identify project domain and complexity
  const projectDomain = identifyProjectDomain(context);
  const complexity = calculateProjectComplexity(context);
  
  // Add domain-specific workstreams
  if (projectDomain) {
    projectDomain.workstreams.forEach((workstream, index) => {
      suggestions.push({
        ...workstream,
        id: `ai-domain-${index}`,
        confidence: 0.8 + (Math.random() * 0.15), // 80-95% confidence for domain matches
      });
    });
  }
  
  // Add complexity-based workstreams
  COMPLEXITY_WORKSTREAMS.forEach((workstream, index) => {
    const meetsComplexity = (
      complexity === 'high' ||
      (complexity === 'medium' && workstream.minComplexity !== 'high') ||
      (complexity === 'low' && workstream.minComplexity === 'low')
    );
    
    if (meetsComplexity) {
      suggestions.push({
        ...workstream,
        id: `ai-complexity-${index}`,
        confidence: 0.6 + (Math.random() * 0.2), // 60-80% confidence for complexity-based
      });
    }
  });
  
  // Filter out duplicates with existing workstreams
  const filteredSuggestions = filterDuplicates(suggestions, context.existingWorkstreams);
  
  // Sort by confidence and return top 4
  return filteredSuggestions
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 4);
}

/**
 * Simple mock implementation for API call
 * In production, this would call the backend AI service
 */
export async function callWorkstreamAI(context: ProjectContext): Promise<WorkstreamSuggestion[]> {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 400));
  
  // For now, use the rule-based system as AI fallback
  return generateWorkstreamSuggestions(context);
}