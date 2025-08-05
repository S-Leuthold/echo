"""
Conversation Context Builder

Builds unified ConversationContext objects from conversation state and metadata.
Handles context preparation for the dual LLM orchestrator.
"""

import logging
from typing import Dict, Any, List, Optional

from .models import (
    ConversationContext,
    ConversationMessage, 
    ConversationState,
    ConversationStage,
    ExtractionResult,
    DomainDetection
)
from .conversation_state_manager import ConversationStateManager

logger = logging.getLogger(__name__)


class ConversationContextBuilder:
    """
    Builds unified context objects for dual LLM processing.
    
    Consolidates conversation history, extraction history, and whiteboard state
    into a unified context that both LLMs can use for mutual awareness.
    """
    
    def __init__(self, conversation_manager: ConversationStateManager):
        """Initialize the context builder with conversation manager."""
        self.conversation_manager = conversation_manager
    
    async def build_context(
        self, 
        conversation_id: str, 
        user_message: str, 
        metadata: Dict[str, Any] = None
    ) -> ConversationContext:
        """
        Build a unified conversation context for dual LLM processing.
        
        Args:
            conversation_id: Unique conversation identifier
            user_message: The user's current message
            metadata: Optional metadata from the request
            
        Returns:
            ConversationContext with all necessary information for both LLMs
        """
        try:
            # Get conversation state
            conversation_state = self.conversation_manager.get_conversation(conversation_id)
            if not conversation_state:
                raise ValueError(f"Conversation {conversation_id} not found")
            
            # Build extraction history from conversation metadata
            extraction_history = self._build_extraction_history(conversation_state)
            
            # Get current whiteboard state from latest extraction
            current_whiteboard_state = self._build_whiteboard_state(extraction_history)
            
            # Build confidence scores
            confidence_scores = self._build_confidence_scores(conversation_state, extraction_history)
            
            # Build mutual awareness context
            mutual_awareness = self._build_mutual_awareness(conversation_state, extraction_history)
            
            context = ConversationContext(
                conversation_history=conversation_state.messages.copy(),
                current_whiteboard_state=current_whiteboard_state,
                extraction_history=extraction_history,
                conversation_stage=conversation_state.current_stage,
                current_user_message=user_message,
                domain_detection=conversation_state.domain_detection,
                confidence_scores=confidence_scores,
                mutual_awareness=mutual_awareness,
                conversation_id=conversation_id
            )
            
            logger.info(f"Built context for conversation {conversation_id} with {len(context.conversation_history)} messages")
            return context
            
        except Exception as e:
            logger.error(f"Error building conversation context: {e}", exc_info=True)
            raise
    
    def _build_extraction_history(self, conversation_state: ConversationState) -> List[ExtractionResult]:
        """
        Build extraction history from conversation message metadata.
        
        Args:
            conversation_state: Current conversation state
            
        Returns:
            List of previous extraction results
        """
        extraction_history = []
        
        # Look for extraction data in assistant message metadata
        for message in conversation_state.messages:
            if message.role == "assistant" and hasattr(message, 'metadata') and message.metadata:
                extraction_data = message.metadata.get('extraction_data')
                if extraction_data:
                    # Convert dictionary back to ExtractionResult
                    extraction_result = ExtractionResult(
                        project_name=extraction_data.get('project_name'),
                        project_type=extraction_data.get('project_type'),
                        description=extraction_data.get('description'),
                        key_deliverables=extraction_data.get('key_deliverables', []),
                        requirements=extraction_data.get('requirements', []),
                        estimated_duration_days=extraction_data.get('estimated_duration_days'),
                        objectives=extraction_data.get('objectives', []),
                        timeline=extraction_data.get('timeline'),
                        confidence_scores=extraction_data.get('confidence_scores', {}),
                        conflicts_detected=extraction_data.get('conflicts_detected', [])
                    )
                    extraction_history.append(extraction_result)
        
        # Also check conversation state extracted_data
        if hasattr(conversation_state, 'extracted_data') and conversation_state.extracted_data:
            state_extraction = ExtractionResult(
                project_name=conversation_state.extracted_data.get('project_name'),
                project_type=conversation_state.extracted_data.get('project_type'), 
                description=conversation_state.extracted_data.get('description'),
                key_deliverables=conversation_state.extracted_data.get('key_deliverables', []),
                requirements=conversation_state.extracted_data.get('requirements', []),
                estimated_duration_days=conversation_state.extracted_data.get('estimated_duration_days'),
                objectives=conversation_state.extracted_data.get('objectives', []),
                timeline=conversation_state.extracted_data.get('timeline'),
                confidence_scores={},
                conflicts_detected=[]
            )
            # Only add if we have meaningful data
            if state_extraction.project_name or state_extraction.description or state_extraction.key_deliverables:
                extraction_history.append(state_extraction)
        
        return extraction_history
    
    def _build_whiteboard_state(self, extraction_history: List[ExtractionResult]) -> Dict[str, Any]:
        """
        Build current whiteboard state from extraction history.
        
        Args:
            extraction_history: List of previous extractions
            
        Returns:
            Current whiteboard state dictionary
        """
        if not extraction_history:
            return {
                "project_name": "",
                "project_type": "other",
                "description": "",
                "key_deliverables": [],
                "requirements": [],
                "estimated_duration_days": None,
                "objectives": [],
                "timeline": ""
            }
        
        # Use the most recent extraction as current state
        latest = extraction_history[-1]
        return {
            "project_name": latest.project_name or "",
            "project_type": latest.project_type or "other",
            "description": latest.description or "",
            "key_deliverables": latest.key_deliverables or [],
            "requirements": latest.requirements or [],
            "estimated_duration_days": latest.estimated_duration_days,
            "objectives": latest.objectives or [],
            "timeline": latest.timeline or ""
        }
    
    def _build_confidence_scores(
        self, 
        conversation_state: ConversationState, 
        extraction_history: List[ExtractionResult]
    ) -> Dict[str, float]:
        """
        Build confidence scores from conversation and extraction history.
        
        Args:
            conversation_state: Current conversation state
            extraction_history: List of extraction results
            
        Returns:
            Dictionary of confidence scores
        """
        confidence_scores = {
            "conversation": conversation_state.confidence_score,
            "extraction": 0.5,  # Default
            "overall": conversation_state.confidence_score
        }
        
        if extraction_history:
            latest_extraction = extraction_history[-1]
            if latest_extraction.confidence_scores:
                extraction_confidence = sum(latest_extraction.confidence_scores.values()) / len(latest_extraction.confidence_scores)
                confidence_scores["extraction"] = extraction_confidence
                confidence_scores["overall"] = (conversation_state.confidence_score + extraction_confidence) / 2
        
        return confidence_scores
    
    def _build_mutual_awareness(
        self, 
        conversation_state: ConversationState, 
        extraction_history: List[ExtractionResult]
    ) -> Dict[str, Any]:
        """
        Build mutual awareness context for cross-LLM understanding.
        
        Args:
            conversation_state: Current conversation state
            extraction_history: List of extraction results
            
        Returns:
            Mutual awareness context dictionary
        """
        awareness = {
            "conversation_length": len(conversation_state.messages),
            "stage_transitions": len(conversation_state.stage_transitions) if hasattr(conversation_state, 'stage_transitions') else 0,
            "extractions_performed": len(extraction_history),
            "current_confidence": conversation_state.confidence_score,
            "missing_information": conversation_state.missing_information if hasattr(conversation_state, 'missing_information') else [],
            "domain_detected": conversation_state.domain_detection.domain if conversation_state.domain_detection else None
        }
        
        # Add extraction evolution tracking
        if len(extraction_history) > 1:
            awareness["extraction_evolution"] = {
                "name_changes": len(set([e.project_name for e in extraction_history if e.project_name])),
                "type_changes": len(set([e.project_type for e in extraction_history if e.project_type])),
                "deliverables_growth": len(extraction_history[-1].key_deliverables) - len(extraction_history[0].key_deliverables) if extraction_history else 0
            }
        
        return awareness