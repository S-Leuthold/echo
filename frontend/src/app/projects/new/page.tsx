/**
 * New Project Page
 * 
 * Page for creating new projects using the UnifiedProjectCreator component
 * which supports both traditional form-based creation and adaptive coaching conversation.
 */

"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UnifiedProjectCreator } from '@/components/projects/UnifiedProjectCreator';
import { Project } from '@/types/projects';
import { Button } from '@/components/ui/button';
import { ArrowLeft, X } from 'lucide-react';

export default function NewProjectPage() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);

  const handleProjectCreated = (project: Project) => {
    // Navigate back to projects page after successful creation
    router.push(`/projects?created=${project.id}`);
  };

  const handleCancel = () => {
    // Navigate back to projects page
    router.back();
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => router.back()}
                className="px-2"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Create New Project</h1>
                <p className="text-sm text-muted-foreground mt-1">
                  Start a conversation to create a structured project plan
                </p>
              </div>
            </div>
            
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleCancel}
              className="px-2"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8 flex-1 flex flex-col">
        <div className="max-w-4xl mx-auto flex-1 flex flex-col">
          <UnifiedProjectCreator
            onProjectCreated={handleProjectCreated}
            onCancel={handleCancel}
            isCreating={isCreating}
            onCreatingChange={setIsCreating}
          />
        </div>
      </div>
    </div>
  );
}