/**
 * CategorySelection Component
 * 
 * Project category selection grid for the AI Project Consultant.
 * Replaces the generic conversation with focused category-specific workflows.
 */

import React from 'react';
import { CategoryCard } from '../cards/CategoryCard';
import { 
  Presentation,
  BarChart3,
  BookOpen,
  Code,
  Target,
  Palette
} from 'lucide-react';

export interface ProjectCategory {
  id: string;
  title: string;
  description: string;
  icon: typeof Presentation;
}

const PROJECT_CATEGORIES: ProjectCategory[] = [
  {
    id: 'presentations',
    title: 'Presentations',
    description: 'Conference talks, seminars, course lectures, and academic presentations',
    icon: Presentation
  },
  {
    id: 'data-analysis',
    title: 'Data Analysis',
    description: 'Statistical analysis, research data processing, and computational studies',
    icon: BarChart3
  },
  {
    id: 'writing-projects',
    title: 'Writing Projects',
    description: 'Papers, proposals, reports, grant applications, and manuscripts',
    icon: BookOpen
  },
  {
    id: 'software-development',
    title: 'Software Development',
    description: 'R packages, analysis tools, apps, and personal coding projects',
    icon: Code
  },
  {
    id: 'general-project-management',
    title: 'General Project Management',
    description: 'Committee work, reviews, administrative tasks, and organizational projects',
    icon: Target
  },
  {
    id: 'creative-projects',
    title: 'Creative Projects',
    description: 'Side projects, course development, media creation, and design work',
    icon: Palette
  }
];

interface CategorySelectionProps {
  onCategorySelect: (categoryId: string) => void;
}

export const CategorySelection: React.FC<CategorySelectionProps> = ({
  onCategorySelect
}) => {
  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-foreground mb-3">
          What type of project are you planning?
        </h2>
        <p className="text-muted-foreground leading-relaxed max-w-2xl mx-auto">
          Choose a category to get focused planning assistance tailored to your specific project type.
          Each category provides specialized guidance and relevant milestone templates.
        </p>
      </div>

      {/* Category Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {PROJECT_CATEGORIES.map((category) => (
          <CategoryCard
            key={category.id}
            id={category.id}
            icon={category.icon}
            title={category.title}
            description={category.description}
            onClick={onCategorySelect}
          />
        ))}
      </div>

      {/* Footer Note */}
      <div className="text-center mt-8 pt-6 border-t border-border/30">
        <p className="text-xs text-muted-foreground">
          Not sure which category fits? Choose "General Project Management" for a flexible approach.
        </p>
      </div>
    </div>
  );
};

export default CategorySelection;