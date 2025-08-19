/**
 * UnifiedProjectCreatorModal Component
 * 
 * Modal wrapper that manages the category selection and project creation flow.
 * First shows category selection, then transitions to category-specific conversation.
 */

import React from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CategorySelection } from './CategorySelection';
import { UnifiedProjectCreator } from './UnifiedProjectCreator';
import { ArrowLeft, Sparkles } from 'lucide-react';

interface UnifiedProjectCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (projectId: string) => void;
  initialCategory?: string; // Optional pre-selection
}

export const UnifiedProjectCreatorModal: React.FC<UnifiedProjectCreatorModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialCategory
}) => {
  const [selectedCategory, setSelectedCategory] = React.useState<string | null>(initialCategory || null);
  const [isCreating, setIsCreating] = React.useState(false);

  // Reset state when modal opens/closes
  React.useEffect(() => {
    if (!isOpen) {
      setSelectedCategory(initialCategory || null);
      setIsCreating(false);
    }
  }, [isOpen, initialCategory]);

  const handleCategorySelect = (categoryId: string) => {
    setSelectedCategory(categoryId);
  };

  const handleBackToCategories = () => {
    setSelectedCategory(null);
  };

  const handleProjectCreated = (project: any) => {
    onSuccess(project.id || project);
    onClose();
  };

  // Get category display name for breadcrumb
  const getCategoryDisplayName = (categoryId: string) => {
    const categoryNames: Record<string, string> = {
      'presentations': 'Presentations',
      'data-analysis': 'Data Analysis',
      'writing-projects': 'Writing Projects',
      'software-development': 'Software Development',
      'general-project-management': 'General Project Management',
      'creative-projects': 'Creative Projects'
    };
    return categoryNames[categoryId] || categoryId;
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[90vw] max-w-[90vw] w-full h-[85vh] max-h-[85vh] p-0 overflow-y-auto" showCloseButton={false}>
        <DialogTitle className="sr-only">
          {!selectedCategory ? 'Select Project Category' : `AI Project Consultant - ${getCategoryDisplayName(selectedCategory)}`}
        </DialogTitle>
        {!selectedCategory ? (
          // Category Selection Phase
          <div className="h-full flex flex-col">
            {/* Header */}
            <div className="border-b border-border/50 bg-card/50 backdrop-blur">
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-foreground">AI Project Consultant</h2>
                    <p className="text-sm text-muted-foreground">Choose your project type to get started</p>
                  </div>
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Category Selection */}
            <div className="flex-1 overflow-y-auto">
              <CategorySelection onCategorySelect={handleCategorySelect} />
            </div>
          </div>
        ) : (
          // Project Creation Phase
          <div className="h-full flex flex-col">
            {/* Header with Breadcrumb */}
            <div className="border-b border-border/50 bg-card/50 backdrop-blur">
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-foreground">AI Project Consultant</h2>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <button 
                        onClick={handleBackToCategories}
                        className="hover:text-accent transition-colors"
                      >
                        Categories
                      </button>
                      <span>→</span>
                      <span className="text-accent">{getCategoryDisplayName(selectedCategory)}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleBackToCategories}
                    className="gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClose}
                    className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Project Creator */}
            <div className="flex-1">
              <UnifiedProjectCreator
                selectedCategory={selectedCategory}
                onProjectCreated={handleProjectCreated}
                onCancel={handleBackToCategories}
                isCreating={isCreating}
                onCreatingChange={setIsCreating}
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default UnifiedProjectCreatorModal;