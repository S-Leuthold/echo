/**
 * ConfirmationModal Component
 * 
 * A reusable modal for confirming dangerous actions with various confirmation methods.
 * Supports simple confirmation, typing confirmation, and countdown timers.
 */

"use client";

import React, { useState, useEffect } from 'react';
import { AlertTriangle, Trash2, Archive, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type ConfirmationType = 'simple' | 'typing' | 'countdown';
export type ConfirmationVariant = 'danger' | 'warning' | 'info';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  type?: ConfirmationType;
  variant?: ConfirmationVariant;
  requiredText?: string; // For typing confirmation
  countdown?: number; // For countdown confirmation (in seconds)
  icon?: React.ComponentType<{ className?: string }>;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'simple',
  variant = 'danger',
  requiredText,
  countdown = 5,
  icon
}) => {
  const [inputValue, setInputValue] = useState('');
  const [timeLeft, setTimeLeft] = useState(countdown);
  const [isConfirming, setIsConfirming] = useState(false);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setInputValue('');
      setTimeLeft(countdown);
      setIsConfirming(false);
    }
  }, [isOpen, countdown]);

  // Countdown timer
  useEffect(() => {
    if (type === 'countdown' && isOpen && timeLeft > 0) {
      const timer = setTimeout(() => {
        setTimeLeft(timeLeft - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [type, isOpen, timeLeft]);

  const variantStyles = {
    danger: {
      icon: Trash2,
      iconColor: 'text-red-600 dark:text-red-400',
      bgColor: 'bg-red-50 dark:bg-red-950/20',
      borderColor: 'border-red-200 dark:border-red-800',
      buttonColor: 'bg-red-600 hover:bg-red-700 text-white'
    },
    warning: {
      icon: AlertTriangle,
      iconColor: 'text-yellow-600 dark:text-yellow-400',
      bgColor: 'bg-yellow-50 dark:bg-yellow-950/20',
      borderColor: 'border-yellow-200 dark:border-yellow-800',
      buttonColor: 'bg-yellow-600 hover:bg-yellow-700 text-white'
    },
    info: {
      icon: Archive,
      iconColor: 'text-blue-600 dark:text-blue-400',
      bgColor: 'bg-blue-50 dark:bg-blue-950/20',
      borderColor: 'border-blue-200 dark:border-blue-800',
      buttonColor: 'bg-blue-600 hover:bg-blue-700 text-white'
    }
  };

  const currentVariant = variantStyles[variant];
  const IconComponent = icon || currentVariant.icon;

  const canConfirm = () => {
    if (type === 'simple') return true;
    if (type === 'typing') return inputValue.trim() === requiredText?.trim();
    if (type === 'countdown') return timeLeft === 0;
    return false;
  };

  const handleConfirm = async () => {
    if (!canConfirm()) return;
    
    setIsConfirming(true);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      console.error('Confirmation action failed:', error);
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className={cn(
        'max-w-md border-2',
        currentVariant.borderColor
      )}>
        {/* Header */}
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className={cn(
              'p-2 rounded-full',
              currentVariant.bgColor
            )}>
              <IconComponent className={cn(
                'w-5 h-5',
                currentVariant.iconColor
              )} />
            </div>
            <DialogTitle className="text-lg font-semibold text-foreground">
              {title}
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="space-y-4 pt-2">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>

          {/* Typing Confirmation */}
          {type === 'typing' && requiredText && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                Type "<span className="font-mono text-accent">{requiredText}</span>" to confirm:
              </p>
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={`Type "${requiredText}"`}
                className="font-mono"
                autoFocus
              />
            </div>
          )}

          {/* Countdown Confirmation */}
          {type === 'countdown' && (
            <div className={cn(
              'p-3 rounded-lg border text-center',
              currentVariant.bgColor,
              currentVariant.borderColor
            )}>
              {timeLeft > 0 ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Please wait {timeLeft} seconds before confirming
                  </p>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div 
                      className={cn(
                        'h-2 rounded-full transition-all duration-1000',
                        variant === 'danger' ? 'bg-red-500' :
                        variant === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'
                      )}
                      style={{ 
                        width: `${((countdown - timeLeft) / countdown) * 100}%` 
                      }}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-sm font-medium text-green-600 dark:text-green-400">
                  ✓ You can now confirm this action
                </p>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-4">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            disabled={isConfirming}
          >
            {cancelText}
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!canConfirm() || isConfirming}
            className={cn(
              'flex-1 transition-all duration-200',
              canConfirm() ? currentVariant.buttonColor : 'opacity-50 cursor-not-allowed'
            )}
          >
            {isConfirming ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing...
              </div>
            ) : (
              confirmText
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};