/**
 * AdaptiveConversationPanel Component
 * 
 * Enhanced conversation panel that intelligently parses AI responses
 * to provide structure without constraining the AI's natural flow.
 */

import React, { useState, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { parseAIResponse, formatAnswers, QuestionGroup } from '@/utils/questionParser';
import { QuestionGroups } from './QuestionGroups';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { 
  MessageSquare, 
  Send, 
  Sparkles,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  questionGroups?: QuestionGroup[];
  isStructured?: boolean;
}

interface AdaptiveConversationPanelProps {
  messages: Message[];
  onSendMessage: (message: string) => void;
  isProcessing?: boolean;
  className?: string;
}

export const AdaptiveConversationPanel: React.FC<AdaptiveConversationPanelProps> = ({
  messages,
  onSendMessage,
  isProcessing = false,
  className = ''
}) => {
  const [inputValue, setInputValue] = useState('');
  const [structuredMode, setStructuredMode] = useState(true);
  const [parsedMessages, setParsedMessages] = useState<Message[]>([]);
  const [pendingQuestions, setPendingQuestions] = useState<QuestionGroup[]>([]);
  
  // Parse AI messages to extract question structure
  useEffect(() => {
    const enhanced = messages.map(msg => {
      if (msg.role === 'assistant' && structuredMode) {
        const parsed = parseAIResponse(msg.content);
        if (parsed.hasQuestions) {
          return {
            ...msg,
            questionGroups: parsed.questionGroups,
            isStructured: true
          };
        }
      }
      return msg;
    });
    
    // Only update if actually changed
    setParsedMessages(prev => {
      // Simple length check first
      if (prev.length !== enhanced.length) return enhanced;
      
      // Deep check if content changed
      const hasChanged = enhanced.some((msg, idx) => 
        msg.id !== prev[idx]?.id || 
        msg.content !== prev[idx]?.content
      );
      
      return hasChanged ? enhanced : prev;
    });
    
    // Get the latest unanswered questions
    const lastAssistantMsg = enhanced.filter(m => m.role === 'assistant').pop();
    if (lastAssistantMsg?.questionGroups) {
      setPendingQuestions(lastAssistantMsg.questionGroups);
    }
  }, [messages, structuredMode]);

  const handleQuestionAnswer = useCallback((groupId: string, questionId: string, answer: string) => {
    // Update local state for the question
    setPendingQuestions(prev => prev.map(group => {
      if (group.id === groupId) {
        return {
          ...group,
          questions: group.questions.map(q => 
            q.id === questionId ? { ...q, answer, answered: true } : q
          )
        };
      }
      return group;
    }));
  }, []);

  const handleSubmitAnswers = useCallback((answeredGroups: QuestionGroup[]) => {
    // Format the answers into a natural response
    const formattedResponse = formatAnswers(answeredGroups);
    onSendMessage(formattedResponse);
    
    // Clear pending questions that were answered
    const answeredIds = new Set(answeredGroups.map(g => g.id));
    setPendingQuestions(prev => prev.filter(g => !answeredIds.has(g.id)));
  }, [onSendMessage]);

  const handleConversationalSubmit = useCallback(() => {
    if (inputValue.trim()) {
      onSendMessage(inputValue);
      setInputValue('');
    }
  }, [inputValue, onSendMessage]);

  return (
    <div className={`adaptive-conversation-panel relative h-full min-h-0 ${className}`}>
      {/* Mode Toggle */}
      <div className="flex items-center justify-between p-3 border-b bg-muted/30">
        <div className="flex items-center gap-2 text-sm">
          <MessageSquare className="w-4 h-4" />
          <span>Conversation</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setStructuredMode(!structuredMode)}
          className="gap-2 text-xs"
        >
          {structuredMode ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
          {structuredMode ? 'Structured' : 'Natural'}
        </Button>
      </div>

      {/* Messages - with padding bottom to leave space for input */}
      <div className="absolute top-[57px] bottom-[160px] left-0 right-0 overflow-y-auto p-6 space-y-6">
        {parsedMessages.map((message, idx) => (
          <div key={message.id} className={`message ${message.role} ${idx > 0 ? 'pt-4 border-t border-border/20' : ''}`}>
            <div className={`flex items-start gap-4 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                message.role === 'assistant' ? 'bg-accent/10' : 'bg-muted'
              }`}>
                {message.role === 'assistant' ? (
                  <Sparkles className="w-4 h-4 text-accent" />
                ) : (
                  <MessageSquare className="w-4 h-4" />
                )}
              </div>
              
              <div className="flex-1">
                {message.isStructured && message.questionGroups ? (
                  <>
                    {/* Show the main content */}
                    {parseAIResponse(message.content).mainContent && (
                      <div className="mb-6">
                        <ReactMarkdown 
                          components={{
                            // Style the markdown content with Tailwind classes
                            p: ({node, ...props}) => <p className="text-sm leading-relaxed mb-2" {...props} />,
                            strong: ({node, ...props}) => <strong className="font-semibold text-foreground" {...props} />,
                            ul: ({node, ...props}) => <ul className="list-disc list-inside text-sm space-y-1 ml-2" {...props} />,
                            ol: ({node, ...props}) => <ol className="list-decimal list-inside text-sm space-y-1 ml-2" {...props} />,
                            li: ({node, ...props}) => <li className="text-sm" {...props} />,
                            h1: ({node, ...props}) => <h1 className="text-lg font-bold mb-2" {...props} />,
                            h2: ({node, ...props}) => <h2 className="text-base font-semibold mb-2" {...props} />,
                            h3: ({node, ...props}) => <h3 className="text-sm font-medium mb-1" {...props} />,
                          }}
                        >
                          {parseAIResponse(message.content).mainContent}
                        </ReactMarkdown>
                      </div>
                    )}
                    
                    {/* Show structured questions only for the latest message */}
                    {idx === parsedMessages.length - 1 && (
                      <div className="mt-6 pt-6 border-t border-border/30">
                        <QuestionGroups
                          groups={pendingQuestions}
                          onSubmitAnswers={handleSubmitAnswers}
                          onQuestionAnswer={handleQuestionAnswer}
                          isProcessing={isProcessing}
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <ReactMarkdown 
                    components={{
                      // Style the markdown content with Tailwind classes
                      p: ({node, ...props}) => <p className="text-sm leading-relaxed mb-2" {...props} />,
                      strong: ({node, ...props}) => <strong className="font-semibold text-foreground" {...props} />,
                      ul: ({node, ...props}) => <ul className="list-disc list-inside text-sm space-y-1 ml-2" {...props} />,
                      ol: ({node, ...props}) => <ol className="list-decimal list-inside text-sm space-y-1 ml-2" {...props} />,
                      li: ({node, ...props}) => <li className="text-sm" {...props} />,
                      h1: ({node, ...props}) => <h1 className="text-lg font-bold mb-2" {...props} />,
                      h2: ({node, ...props}) => <h2 className="text-base font-semibold mb-2" {...props} />,
                      h3: ({node, ...props}) => <h3 className="text-sm font-medium mb-1" {...props} />,
                    }}
                  >
                    {message.content}
                  </ReactMarkdown>
                )}
                
                <div className="text-xs text-muted-foreground mt-3">
                  {new Date(message.timestamp).toLocaleTimeString()}
                </div>
              </div>
            </div>
          </div>
        ))}
        
        {/* Thinking Indicator */}
        {isProcessing && (
          <div className="flex items-center gap-2 p-4">
            <div className="flex gap-1">
              <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-sm text-muted-foreground">AI is thinking...</span>
          </div>
        )}
      </div>

      {/* Input Area - Absolutely positioned at bottom */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t bg-background shadow-lg z-10">
        <div className="space-y-2">
          {/* Show hint if there are pending questions */}
          {pendingQuestions.length > 0 && structuredMode && (
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Answer the questions above or continue the conversation below
            </div>
          )}
          
          <div className="flex gap-2 items-end">
            <Textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleConversationalSubmit();
                }
              }}
              placeholder="Type your response..."
              className="flex-1 min-h-[60px] max-h-[120px]"
              disabled={isProcessing}
            />
            <Button
              onClick={handleConversationalSubmit}
              disabled={!inputValue.trim() || isProcessing}
              className="mb-0 min-w-[48px] h-[48px] shrink-0"
              size="sm"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
          
          {/* Debug info to help with UI issues */}
          {process.env.NODE_ENV === 'development' && (
            <div className="text-xs text-muted-foreground bg-red-500/20 p-2 rounded">
              🐛 INPUT AREA RENDERED | Input value: "{inputValue}" | Processing: {isProcessing ? 'Yes' : 'No'} | Button disabled: {(!inputValue.trim() || isProcessing) ? 'Yes' : 'No'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdaptiveConversationPanel;