/**
 * CategoryCard Component
 * 
 * Individual category card for project type selection.
 * Follows the design system with consistent styling and hover states.
 */

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface CategoryCardProps {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: (categoryId: string) => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({
  id,
  icon: Icon,
  title,
  description,
  onClick
}) => {
  return (
    <div
      onClick={() => onClick(id)}
      className="bg-card border border-border rounded-lg p-6 hover:bg-accent/5 transition-colors cursor-pointer group focus:outline-none focus:ring-2 focus:ring-accent/50"
      tabIndex={0}
      role="button"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(id);
        }
      }}
    >
      <Icon className="w-8 h-8 text-accent mb-4 group-hover:scale-110 transition-transform" />
      <h3 className="text-lg font-semibold text-foreground mb-2">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground leading-relaxed">
        {description}
      </p>
    </div>
  );
};

export default CategoryCard;