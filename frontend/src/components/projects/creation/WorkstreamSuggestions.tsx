/**
 * WorkstreamSuggestions - Smart Workstream Recommendations
 * 
 * Analyzes project context and suggests relevant workstreams
 * with one-click addition, maintaining your clean design aesthetic.
 * 
 * Part of Phase 2: Workstream Suggestions
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { callWorkstreamAI } from '@/utils/workstreamAI';
import { 
  Plus, CheckCircle, X, Brain, RefreshCw,
  FileText, Cog, TestTube, BookOpen
} from 'lucide-react';

interface WorkstreamSuggestion {
  id: string;
  name: string;
  objective: string;
  category: 'research' | 'development' | 'testing' | 'documentation' | 'admin';
  confidence: number; // 0-1
  reasoning: string;
  icon: React.ComponentType<any>;
}

interface WorkstreamData {
  id: string;
  name: string;
  objective: string;
  notes: string;
  status: string;
}

interface WorkstreamSuggestionsProps {
  projectName: string;
  centralQuestion: string;
  whyItMatters: string;
  existingWorkstreams: WorkstreamData[];
  onAddWorkstream: (workstream: Omit<WorkstreamData, 'id'>) => void;
  onGenerateAISuggestions?: (projectData: any) => Promise<WorkstreamSuggestion[]>;
  isVisible?: boolean;
  onClose?: () => void;
}

// Predefined workstream templates based on common patterns
const WORKSTREAM_TEMPLATES: Record<string, WorkstreamSuggestion[]> = {
  research: [
    {
      id: 'lit-review',
      name: 'Literature Review',
      objective: 'Review existing research and identify knowledge gaps',
      category: 'research',
      confidence: 0.8,
      reasoning: 'Most research projects start with understanding what\'s already known',
      icon: BookOpen
    },
    {
      id: 'data-collection',
      name: 'Data Collection',
      objective: 'Gather primary data through experiments or surveys',
      category: 'research',
      confidence: 0.9,
      reasoning: 'Research projects typically require collecting new data',
      icon: FileText
    },
    {
      id: 'analysis',
      name: 'Data Analysis',
      objective: 'Process and analyze collected data',
      category: 'research',
      confidence: 0.9,
      reasoning: 'Data needs to be analyzed to draw conclusions',
      icon: Brain
    }
  ],
  testing: [
    {
      id: 'pilot-testing',
      name: 'Pilot Testing',
      objective: 'Small-scale testing before full implementation',
      category: 'testing',
      confidence: 0.8,
      reasoning: 'Testing new approaches reduces risk',
      icon: TestTube
    },
    {
      id: 'validation',
      name: 'Results Validation',
      objective: 'Verify results through independent testing',
      category: 'testing',
      confidence: 0.7,
      reasoning: 'Validation ensures reliable results',
      icon: CheckCircle
    }
  ],
  development: [
    {
      id: 'prototype',
      name: 'Prototype Development',
      objective: 'Build initial version for testing',
      category: 'development',
      confidence: 0.8,
      reasoning: 'Development projects need prototypes',
      icon: Cog
    },
    {
      id: 'implementation',
      name: 'Implementation',
      objective: 'Build the final system or solution',
      category: 'development',
      confidence: 0.9,
      reasoning: 'Core development work',
      icon: Cog
    }
  ],
  documentation: [
    {
      id: 'documentation',
      name: 'Documentation',
      objective: 'Document methods, results, and conclusions',
      category: 'documentation',
      confidence: 0.7,
      reasoning: 'Good documentation is essential for project success',
      icon: FileText
    },
    {
      id: 'reporting',
      name: 'Report Writing',
      objective: 'Prepare final reports and presentations',
      category: 'documentation',
      confidence: 0.8,
      reasoning: 'Projects need proper reporting',
      icon: FileText
    }
  ]
};

const CATEGORY_COLORS = {
  research: 'bg-blue-100 text-blue-700 border-blue-200',
  development: 'bg-green-100 text-green-700 border-green-200',
  testing: 'bg-purple-100 text-purple-700 border-purple-200',
  documentation: 'bg-orange-100 text-orange-700 border-orange-200',
  admin: 'bg-gray-100 text-gray-700 border-gray-200'
} as const;

export const WorkstreamSuggestions: React.FC<WorkstreamSuggestionsProps> = ({
  projectName,
  centralQuestion,
  whyItMatters,
  existingWorkstreams,
  onAddWorkstream,
  onGenerateAISuggestions,
  isVisible = false,
  onClose
}) => {
  const [selectedSuggestions, setSelectedSuggestions] = useState<Set<string>>(new Set());
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiSuggestions, setAISuggestions] = useState<WorkstreamSuggestion[]>([]);

  // Generate rule-based suggestions based on project context
  const ruleBasedSuggestions = useMemo((): WorkstreamSuggestion[] => {
    const suggestions: WorkstreamSuggestion[] = [];
    const projectText = `${projectName} ${centralQuestion} ${whyItMatters}`.toLowerCase();
    const existingNames = existingWorkstreams.map(w => w.name.toLowerCase());

    // Research project indicators
    const researchKeywords = ['study', 'research', 'analyze', 'investigate', 'data', 'experiment', 'test', 'measure'];
    const isResearchProject = researchKeywords.some(keyword => projectText.includes(keyword));

    // Development project indicators  
    const developmentKeywords = ['build', 'develop', 'create', 'implement', 'system', 'tool', 'app', 'platform'];
    const isDevelopmentProject = developmentKeywords.some(keyword => projectText.includes(keyword));

    // Add research workstreams if relevant
    if (isResearchProject) {
      WORKSTREAM_TEMPLATES.research.forEach(template => {
        if (!existingNames.includes(template.name.toLowerCase())) {
          suggestions.push({
            ...template,
            confidence: template.confidence * 0.9 // Slight reduction for rule-based
          });
        }
      });

      // Add testing workstreams for research
      WORKSTREAM_TEMPLATES.testing.forEach(template => {
        if (!existingNames.includes(template.name.toLowerCase())) {
          suggestions.push({
            ...template,
            confidence: template.confidence * 0.8
          });
        }
      });
    }

    // Add development workstreams if relevant
    if (isDevelopmentProject) {
      WORKSTREAM_TEMPLATES.development.forEach(template => {
        if (!existingNames.includes(template.name.toLowerCase())) {
          suggestions.push({
            ...template,
            confidence: template.confidence * 0.9
          });
        }
      });
    }

    // Always suggest documentation for non-trivial projects
    if (projectText.length > 50) {
      WORKSTREAM_TEMPLATES.documentation.forEach(template => {
        if (!existingNames.includes(template.name.toLowerCase())) {
          suggestions.push({
            ...template,
            confidence: template.confidence * 0.7
          });
        }
      });
    }

    // Sort by confidence and limit to top 5
    return suggestions
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);
  }, [projectName, centralQuestion, whyItMatters, existingWorkstreams]);

  const allSuggestions = useMemo(() => {
    const combined = [...ruleBasedSuggestions, ...aiSuggestions];
    
    // Remove duplicates by name, keeping higher confidence versions
    const uniqueSuggestions = combined.reduce((acc, current) => {
      const existing = acc.find(s => s.name.toLowerCase() === current.name.toLowerCase());
      if (!existing || current.confidence > existing.confidence) {
        return acc.filter(s => s.name.toLowerCase() !== current.name.toLowerCase()).concat(current);
      }
      return acc;
    }, [] as WorkstreamSuggestion[]);

    return uniqueSuggestions
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 6); // Limit to top 6 total
  }, [ruleBasedSuggestions, aiSuggestions]);

  const handleToggleSelection = useCallback((suggestionId: string) => {
    setSelectedSuggestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(suggestionId)) {
        newSet.delete(suggestionId);
      } else {
        newSet.add(suggestionId);
      }
      return newSet;
    });
  }, []);

  const handleAddSelected = useCallback(() => {
    const selectedSuggestionsData = allSuggestions.filter(s => selectedSuggestions.has(s.id));
    
    selectedSuggestionsData.forEach(suggestion => {
      onAddWorkstream({
        name: suggestion.name,
        objective: suggestion.objective,
        notes: `Suggested: ${suggestion.reasoning}`,
        status: 'planned'
      });
    });

    setSelectedSuggestions(new Set());
    onClose?.();
  }, [allSuggestions, selectedSuggestions, onAddWorkstream, onClose]);

  const handleGenerateAI = useCallback(async () => {
    setIsLoadingAI(true);
    try {
      const projectContext = {
        projectName,
        centralQuestion,
        whyItMatters,
        existingWorkstreams: existingWorkstreams.map(w => w.name)
      };
      
      // Use our AI-powered suggestion logic
      const suggestions = onGenerateAISuggestions 
        ? await onGenerateAISuggestions(projectContext)
        : await callWorkstreamAI(projectContext);
      
      setAISuggestions(suggestions);
    } catch (error) {
      console.error('Failed to generate AI suggestions:', error);
      // Fallback to empty suggestions on error
      setAISuggestions([]);
    } finally {
      setIsLoadingAI(false);
    }
  }, [projectName, centralQuestion, whyItMatters, existingWorkstreams, onGenerateAISuggestions]);

  // Automatically trigger AI suggestions when component becomes visible
  useEffect(() => {
    if (isVisible && aiSuggestions.length === 0 && !isLoadingAI) {
      // Small delay to let the UI render first
      const timer = setTimeout(() => {
        handleGenerateAI();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isVisible, aiSuggestions.length, isLoadingAI, handleGenerateAI]);

  if (!isVisible) return null;

  return (
    <Card className="border border-border">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Brain className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Suggested Workstreams</CardTitle>
            <Badge variant="secondary" className="text-xs">
              {allSuggestions.length} suggestions
            </Badge>
          </div>
          
          <div className="flex items-center space-x-2">
            {onGenerateAISuggestions && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGenerateAI}
                disabled={isLoadingAI}
                className="h-7 text-xs"
              >
                {isLoadingAI ? (
                  <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                ) : (
                  <Brain className="w-3 h-3 mr-1" />
                )}
                AI Suggestions
              </Button>
            )}
            
            {onClose && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-6 w-6 p-0"
              >
                <X className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {allSuggestions.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <Brain className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No workstream suggestions available</p>
            <p className="text-xs mt-1">Try adding more project details</p>
          </div>
        ) : (
          <div className="space-y-3">
            {allSuggestions.map(suggestion => {
              const isSelected = selectedSuggestions.has(suggestion.id);
              const Icon = suggestion.icon;
              
              return (
                <div
                  key={suggestion.id}
                  className={`
                    border rounded-lg p-3 cursor-pointer transition-all
                    ${isSelected 
                      ? 'border-primary bg-primary/5 shadow-sm' 
                      : 'border-border hover:border-primary/50 hover:bg-muted/30'
                    }
                  `}
                  onClick={() => handleToggleSelection(suggestion.id)}
                >
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0 mt-1">
                      <div className={`
                        w-8 h-8 rounded-lg flex items-center justify-center
                        ${isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted'}
                      `}>
                        {isSelected ? (
                          <CheckCircle className="w-4 h-4" />
                        ) : (
                          <Icon className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-medium text-sm">{suggestion.name}</h4>
                        <div className="flex items-center space-x-2">
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${CATEGORY_COLORS[suggestion.category]}`}
                          >
                            {suggestion.category}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {Math.round(suggestion.confidence * 100)}% match
                          </Badge>
                        </div>
                      </div>
                      
                      <p className="text-sm text-muted-foreground mb-2">
                        {suggestion.objective}
                      </p>
                      
                      <p className="text-xs text-muted-foreground italic">
                        Why: {suggestion.reasoning}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            {selectedSuggestions.size > 0 && (
              <div className="pt-3 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {selectedSuggestions.size} workstream{selectedSuggestions.size === 1 ? '' : 's'} selected
                  </span>
                  
                  <Button
                    onClick={handleAddSelected}
                    size="sm"
                    className="h-8"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add Selected
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};