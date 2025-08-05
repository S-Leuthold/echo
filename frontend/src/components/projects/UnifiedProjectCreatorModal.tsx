/**
 * UnifiedProjectCreatorModal Component
 * 
 * Modal wrapper for the UnifiedProjectCreator component
 * Provides the modal interface expected by the projects page
 */

import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { UnifiedProjectCreator } from './UnifiedProjectCreator';

interface UnifiedProjectCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (projectId: string) => void;
}

export const UnifiedProjectCreatorModal: React.FC<UnifiedProjectCreatorModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [isCreating, setIsCreating] = React.useState(false);

  const handleProjectCreated = (project: any) => {
    onSuccess(project.id || project);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[90vw] max-w-[90vw] w-full h-[90vh] p-0" showCloseButton={false}>
        <UnifiedProjectCreator
          onProjectCreated={handleProjectCreated}
          onCancel={onClose}
          isCreating={isCreating}
          onCreatingChange={setIsCreating}
        />
      </DialogContent>
    </Dialog>
  );
};

export default UnifiedProjectCreatorModal;