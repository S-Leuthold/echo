"""
Dual LLM Orchestrator Service

Coordinates two specialized LLMs for conversational project creation:
1. Conversation LLM: Handles natural dialogue and coaching
2. Extraction LLM: Extracts structured data for whiteboard updates

Both LLMs maintain full mutual awareness and context consistency.
"""

import asyncio
import logging
from datetime import datetime
from typing import Dict, Any, List, Optional

from .models import (
    ConversationContext, 
    ConversationLLMResult,
    ExtractionResult,
    DualLLMResponse,
    ConversationMessage,
    ConversationStage,
    DomainDetection
)
from .claude_client import get_claude_client

logger = logging.getLogger(__name__)


class DualLLMOrchestrator:
    """
    Orchestrates two specialized LLMs with full contextual awareness.
    
    Manages parallel processing, context enrichment, and consistency validation
    to provide high-quality conversation and data extraction.
    """
    
    def __init__(self):
        """Initialize the dual LLM orchestrator."""
        self.claude_client = get_claude_client()
        self.conversation_model = "claude-sonnet-4-20250514"  # Good for conversation
        self.extraction_model = "claude-sonnet-4-20250514"    # Fast/accurate for extraction
        
    async def process_message(self, context: ConversationContext) -> DualLLMResponse:
        """
        Process a user message using both conversation and extraction LLMs.
        
        Args:
            context: Unified context with conversation history and whiteboard state
            
        Returns:
            DualLLMResponse with both conversation message and extracted data
        """
        try:
            logger.info(f"Processing message with dual LLM for conversation {context.conversation_id}")
            
            # Phase 1: Prepare enriched contexts for both LLMs
            conversation_context = self._enrich_conversation_context(context)
            extraction_context = self._enrich_extraction_context(context)
            
            # Phase 2: Execute both LLMs in parallel
            logger.info("Executing conversation and extraction LLMs in parallel")
            conversation_task = self._generate_conversation_response(conversation_context)
            extraction_task = self._extract_structured_data(extraction_context)
            
            # Phase 3: Await both results with error handling
            results = await asyncio.gather(
                conversation_task, extraction_task, return_exceptions=True
            )
            conversation_result, extraction_result = results
            
            # Phase 4: Handle errors and validate consistency
            validated_response = await self._validate_and_harmonize(
                conversation_result, extraction_result, context
            )
            
            logger.info(f"Successfully processed dual LLM response for conversation {context.conversation_id}")
            return validated_response
            
        except Exception as e:
            logger.error(f"Error in dual LLM processing: {e}", exc_info=True)
            return self._generate_error_response(str(e))
    
    def _enrich_conversation_context(self, context: ConversationContext) -> Dict[str, Any]:
        """
        Enrich context for the conversation LLM with whiteboard awareness.
        
        Args:
            context: Base conversation context
            
        Returns:
            Enriched context dictionary for conversation LLM
        """
        # Get latest extraction for context
        latest_extraction = context.extraction_history[-1] if context.extraction_history else None
        
        # Build whiteboard summary
        whiteboard_summary = "No project structure yet"
        if latest_extraction:
            parts = []
            if latest_extraction.project_name:
                parts.append(f"Project: {latest_extraction.project_name}")
            if latest_extraction.project_type:
                parts.append(f"Type: {latest_extraction.project_type}")
            if latest_extraction.key_deliverables:
                parts.append(f"Key deliverables: {', '.join(latest_extraction.key_deliverables[:3])}")
            if latest_extraction.timeline:
                parts.append(f"Timeline: {latest_extraction.timeline}")
            
            whiteboard_summary = "; ".join(parts) if parts else "Project structure being developed"
        
        return {
            "conversation_history": context.conversation_history,
            "current_stage": context.conversation_stage,
            "user_message": context.current_user_message,
            "whiteboard_summary": whiteboard_summary,
            "domain_detection": context.domain_detection,
            "extraction_gaps": self._identify_extraction_gaps(latest_extraction),
            "conversation_id": context.conversation_id
        }
    
    def _enrich_extraction_context(self, context: ConversationContext) -> Dict[str, Any]:
        """
        Enrich context for the extraction LLM with conversation flow awareness.
        
        Args:
            context: Base conversation context
            
        Returns:
            Enriched context dictionary for extraction LLM
        """
        # Build conversation summary for extraction
        conversation_text = ""
        for msg in context.conversation_history:
            role_prefix = "User:" if msg.role == "user" else "Assistant:"
            conversation_text += f"{role_prefix} {msg.content}\n"
        
        # Add current message
        conversation_text += f"User: {context.current_user_message}\n"
        
        # Get previous extraction for consistency
        previous_extraction = context.extraction_history[-1] if context.extraction_history else None
        
        # NEW: Extract category and metadata from context
        selected_category = getattr(context, 'selected_category', None)
        category_metadata = getattr(context, 'category_metadata', {})
        
        return {
            "conversation_text": conversation_text,
            "conversation_stage": context.conversation_stage,
            "previous_extraction": previous_extraction,
            "current_whiteboard_state": context.current_whiteboard_state,
            "domain_detection": context.domain_detection,
            "conversation_id": context.conversation_id,
            "selected_category": selected_category,  # NEW
            "category_metadata": category_metadata  # NEW
        }
    
    async def _generate_conversation_response(self, enriched_context: Dict[str, Any]) -> ConversationLLMResult:
        """
        Generate conversation response using the conversation LLM.
        
        Args:
            enriched_context: Context enriched for conversation generation
            
        Returns:
            ConversationLLMResult with AI response and metadata
        """
        try:
            prompt = self._build_conversation_prompt(enriched_context)
            
            response = self.claude_client.messages.create(
                model=self.conversation_model,
                max_tokens=2000,
                temperature=0.7,
                messages=[{"role": "user", "content": prompt}]
            )
            
            message_content = response.content[0].text if response.content else "I apologize, but I'm having trouble responding right now."
            
            # Analyze response for stage transitions and confidence
            confidence = self._analyze_conversation_confidence(message_content, enriched_context)
            should_transition = self._should_transition_stage(message_content, enriched_context)
            
            return ConversationLLMResult(
                message=message_content,
                stage=enriched_context["current_stage"],
                confidence=confidence,
                should_transition=should_transition,
                detected_domain=enriched_context.get("domain_detection").domain if enriched_context.get("domain_detection") else None
            )
            
        except Exception as e:
            logger.error(f"Error generating conversation response: {e}")
            raise
    
    async def _extract_structured_data(self, enriched_context: Dict[str, Any]) -> ExtractionResult:
        """
        Extract structured project data using the extraction LLM.
        
        Args:
            enriched_context: Context enriched for data extraction
            
        Returns:
            ExtractionResult with structured project data
        """
        try:
            prompt = self._build_extraction_prompt(enriched_context)
            
            response = self.claude_client.messages.create(
                model=self.extraction_model,
                max_tokens=1500,
                temperature=0.1,  # Lower temperature for structured extraction
                messages=[{"role": "user", "content": prompt}]
            )
            
            extraction_text = response.content[0].text if response.content else "{}"
            
            # Parse the structured response
            parsed_data = self._parse_extraction_response(extraction_text, enriched_context)
            
            return parsed_data
            
        except Exception as e:
            logger.error(f"Error extracting structured data: {e}")
            raise
    
    def _build_conversation_prompt(self, context: Dict[str, Any]) -> str:
        """Build the prompt for the conversation LLM with category-aware coaching."""
        stage_descriptions = {
            ConversationStage.DISCOVERY: "discovery - learning about the user's project through natural conversation",
            ConversationStage.CONFIRMATION: "confirmation - summarizing understanding and getting user validation", 
            ConversationStage.EXPERT_COACHING: "expert coaching - providing domain-specific guidance and advice"
        }
        
        stage_desc = stage_descriptions.get(context["current_stage"], "discovery")
        
        # NEW: Get category-specific prompt integration
        selected_category = context.get("selected_category")
        category_guidance = self._get_category_conversation_guidance(selected_category) if selected_category else ""
        
        prompt = f"""You are an expert project coach having a natural conversation with a user to help them create a structured project plan.

CURRENT STAGE: {stage_desc}
PROJECT CATEGORY: {selected_category or 'General'}

{category_guidance}

CURRENT PROJECT UNDERSTANDING (from extraction system):
{context["whiteboard_summary"]}

CONVERSATION HISTORY:
"""
        
        # Add conversation history
        for msg in context["conversation_history"]:
            role = "You" if msg.role == "assistant" else "User"
            prompt += f"{role}: {msg.content}\n"
        
        prompt += f"""
USER'S LATEST MESSAGE: {context["user_message"]}

YOUR ROLE:
- Continue the natural conversation while being aware of what project structure information should be extracted for the whiteboard
- Ask questions that help clarify missing project elements: {', '.join(context.get('extraction_gaps', []))}
- Be helpful, engaging, and focused on understanding their project needs
- Follow the category-specific guidance above to ask the most relevant questions
- Use a 90% information threshold - when you have enough core information, naturally transition toward confirmation
- If uncertain about details, ask for clarification instead of making assumptions

RESPOND NATURALLY AND HELPFULLY:"""
        
        return prompt
    
    def _get_category_conversation_guidance(self, category: str) -> str:
        """Get category-specific conversation guidance using existing CLEAR prompts."""
        guidance_map = {
            'presentations': """
CATEGORY GUIDANCE: PRESENTATIONS
Focus on these core planning areas:
1. **Topic & Audience**: What topic and who is the target audience?
2. **Timeline & Constraints**: When is the presentation and how much prep time?
3. **Deliverables**: What materials need to be created (slides, handouts, demos)?
4. **Starting Point**: What content or materials already exist?

Key questions to explore:
- What's the main message you want to convey?
- Who will be in your audience and what's their background?
- What's the venue/format (in-person, virtual, conference, class)?
- How long is the presentation slot?
- What supporting materials do you need?
""",
            'data-analysis': """
CATEGORY GUIDANCE: DATA ANALYSIS
Focus on these core planning areas:
1. **Research Question**: What specific question or hypothesis are you investigating?
2. **Data & Timeline**: What data sources and when is the analysis due?
3. **Outputs**: What analysis results and reports do you need to produce?
4. **Status**: What data or analysis work has already been done?

Key questions to explore:
- What research question are you trying to answer?
- What data sources do you have access to?
- What analysis methods or tools will you use?
- What format should the final results take?
- Who is the audience for your findings?
""",
            'writing-projects': """
CATEGORY GUIDANCE: WRITING PROJECTS
Focus on these core planning areas:
1. **Writing Goal**: What are you writing and for what purpose?
2. **Timeline & Length**: When is it due and what's the target length?
3. **Stages**: What are the key phases (research, drafting, revision)?
4. **Progress**: What work has already been completed?

Key questions to explore:
- What type of writing project is this (paper, article, book, report)?
- Who is your target audience?
- What's the main argument or narrative?
- What research or preparation is needed?
- What's your revision and feedback process?
""",
            'software-development': """
CATEGORY GUIDANCE: SOFTWARE DEVELOPMENT
Focus on these core planning areas:
1. **Requirements**: What functionality and constraints define the project?
2. **Timeline**: When is the target completion and what are key milestones?
3. **Deliverables**: What code, documentation, and deployment artifacts?
4. **Starting Point**: What existing code, frameworks, or infrastructure?

Key questions to explore:
- What problem is the software solving?
- Who are the end users?
- What are the key features and functionality?
- What technology stack and tools will you use?
- What are the testing and deployment requirements?
""",
            'general-project-management': """
CATEGORY GUIDANCE: GENERAL PROJECT MANAGEMENT
Focus on these core planning areas:
1. **Objectives**: What are the project goals and success criteria?
2. **Timeline**: What's the deadline and what are key milestones?
3. **Resources**: What people, budget, and materials are needed?
4. **Status**: What foundation or prior work exists?

Key questions to explore:
- What specific outcomes define project success?
- What are the main phases or workstreams?
- Who are the key stakeholders and decision-makers?
- What resources and constraints affect the project?
- What risks or dependencies should be planned for?
""",
            'creative-projects': """
CATEGORY GUIDANCE: CREATIVE PROJECTS
Focus on these core planning areas:
1. **Creative Vision**: What's the artistic concept and desired outcome?
2. **Timeline**: When should the project be completed and key milestones?
3. **Resources**: What tools, materials, and feedback process are needed?
4. **Progress**: What creative work or inspiration already exists?

Key questions to explore:
- What's the core creative vision or concept?
- What medium and format will you use?
- Who is the intended audience?
- What resources and tools do you need?
- How will you iterate and get feedback?
"""
        }
        
        return guidance_map.get(category, "")
    
    def _generate_category_milestones(self, category: Optional[str], extraction_result: ExtractionResult, category_metadata: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Generate category-specific milestone templates based on extracted project data."""
        if not category:
            return []
        
        duration_weeks = category_metadata.get('expected_duration_weeks', 8)
        project_name = extraction_result.project_name or "Project"
        
        milestone_templates = {
            'presentations': [
                {
                    "title": "Topic Refinement & Audience Analysis",
                    "description": f"Define the core message and analyze target audience for {project_name}",
                    "estimated_days": max(3, duration_weeks // 6),
                    "deliverables": ["Presentation outline", "Audience analysis", "Key messages"],
                    "is_current": True
                },
                {
                    "title": "Content Development & Structure",
                    "description": "Create detailed content and logical flow for the presentation",
                    "estimated_days": max(7, duration_weeks // 3),
                    "deliverables": ["Detailed outline", "Supporting materials", "Visual concepts"],
                    "is_current": False
                },
                {
                    "title": "Slide Creation & Design",
                    "description": "Design and build the actual presentation slides",
                    "estimated_days": max(5, duration_weeks // 4),
                    "deliverables": ["Slide deck", "Speaker notes", "Handouts"],
                    "is_current": False
                },
                {
                    "title": "Practice & Refinement",
                    "description": "Rehearse presentation and incorporate feedback",
                    "estimated_days": max(3, duration_weeks // 6),
                    "deliverables": ["Practice sessions", "Feedback incorporation", "Final delivery"],
                    "is_current": False
                }
            ],
            'data-analysis': [
                {
                    "title": "Data Collection & Validation",
                    "description": f"Gather and validate data sources for {project_name}",
                    "estimated_days": max(5, duration_weeks // 5),
                    "deliverables": ["Clean dataset", "Data quality report", "Collection methodology"],
                    "is_current": True
                },
                {
                    "title": "Exploratory Analysis",
                    "description": "Initial data exploration and pattern identification",
                    "estimated_days": max(7, duration_weeks // 3),
                    "deliverables": ["Summary statistics", "Initial visualizations", "Hypothesis refinement"],
                    "is_current": False
                },
                {
                    "title": "Statistical Analysis & Modeling",
                    "description": "Conduct detailed analysis and build models",
                    "estimated_days": max(10, duration_weeks // 2),
                    "deliverables": ["Analysis scripts", "Model results", "Statistical tests"],
                    "is_current": False
                },
                {
                    "title": "Results Documentation & Reporting",
                    "description": "Document findings and create final reports",
                    "estimated_days": max(5, duration_weeks // 5),
                    "deliverables": ["Final report", "Visualizations", "Methodology documentation"],
                    "is_current": False
                }
            ],
            'writing-projects': [
                {
                    "title": "Research & Planning",
                    "description": f"Research and plan the structure for {project_name}",
                    "estimated_days": max(7, duration_weeks // 4),
                    "deliverables": ["Research notes", "Detailed outline", "Source materials"],
                    "is_current": True
                },
                {
                    "title": "First Draft",
                    "description": "Write the initial complete draft",
                    "estimated_days": max(14, duration_weeks // 2),
                    "deliverables": ["Complete first draft", "Section outlines", "Initial content"],
                    "is_current": False
                },
                {
                    "title": "Revision & Editing",
                    "description": "Revise structure, content, and style",
                    "estimated_days": max(7, duration_weeks // 4),
                    "deliverables": ["Revised draft", "Content improvements", "Style consistency"],
                    "is_current": False
                },
                {
                    "title": "Final Polish & Submission",
                    "description": "Final editing, proofreading, and preparation for submission",
                    "estimated_days": max(3, duration_weeks // 8),
                    "deliverables": ["Final manuscript", "Formatting", "Submission materials"],
                    "is_current": False
                }
            ],
            'software-development': [
                {
                    "title": "Requirements & Architecture",
                    "description": f"Define requirements and system architecture for {project_name}",
                    "estimated_days": max(5, duration_weeks // 6),
                    "deliverables": ["Requirements doc", "Architecture design", "Tech stack selection"],
                    "is_current": True
                },
                {
                    "title": "Core Development",
                    "description": "Implement core functionality and features",
                    "estimated_days": max(14, duration_weeks // 2),
                    "deliverables": ["Core features", "Basic functionality", "Initial testing"],
                    "is_current": False
                },
                {
                    "title": "Testing & Integration",
                    "description": "Comprehensive testing and integration",
                    "estimated_days": max(7, duration_weeks // 4),
                    "deliverables": ["Test suite", "Bug fixes", "Integration testing"],
                    "is_current": False
                },
                {
                    "title": "Documentation & Deployment",
                    "description": "Create documentation and deploy the application",
                    "estimated_days": max(3, duration_weeks // 8),
                    "deliverables": ["Documentation", "Deployment setup", "User guide"],
                    "is_current": False
                }
            ],
            'general-project-management': [
                {
                    "title": "Project Initiation & Planning",
                    "description": f"Initialize and plan the execution of {project_name}",
                    "estimated_days": max(5, duration_weeks // 6),
                    "deliverables": ["Project charter", "Work breakdown", "Resource allocation"],
                    "is_current": True
                },
                {
                    "title": "Execution Phase 1",
                    "description": "Execute the first major phase of work",
                    "estimated_days": max(10, duration_weeks // 3),
                    "deliverables": ["Phase 1 outcomes", "Progress reports", "Stakeholder updates"],
                    "is_current": False
                },
                {
                    "title": "Execution Phase 2",
                    "description": "Execute the second major phase of work",
                    "estimated_days": max(10, duration_weeks // 3),
                    "deliverables": ["Phase 2 outcomes", "Quality reviews", "Risk mitigation"],
                    "is_current": False
                },
                {
                    "title": "Project Closure",
                    "description": "Complete project deliverables and close out",
                    "estimated_days": max(3, duration_weeks // 8),
                    "deliverables": ["Final deliverables", "Project retrospective", "Handover documentation"],
                    "is_current": False
                }
            ],
            'creative-projects': [
                {
                    "title": "Concept Development",
                    "description": f"Develop and refine the creative concept for {project_name}",
                    "estimated_days": max(5, duration_weeks // 6),
                    "deliverables": ["Concept sketches", "Vision statement", "Style guide"],
                    "is_current": True
                },
                {
                    "title": "Initial Creation",
                    "description": "Create the first iteration of the creative work",
                    "estimated_days": max(10, duration_weeks // 3),
                    "deliverables": ["First prototype", "Initial creation", "Concept validation"],
                    "is_current": False
                },
                {
                    "title": "Iteration & Refinement",
                    "description": "Iterate based on feedback and refine the work",
                    "estimated_days": max(10, duration_weeks // 3),
                    "deliverables": ["Refined version", "Feedback integration", "Quality improvements"],
                    "is_current": False
                },
                {
                    "title": "Final Production",
                    "description": "Complete final production and prepare for release",
                    "estimated_days": max(3, duration_weeks // 8),
                    "deliverables": ["Final product", "Production materials", "Release preparation"],
                    "is_current": False
                }
            ]
        }
        
        return milestone_templates.get(category, [])
    
    def _build_extraction_prompt(self, context: Dict[str, Any]) -> str:
        """Build the prompt for the extraction LLM with category-specific templates."""
        previous_data = ""
        if context["previous_extraction"]:
            prev = context["previous_extraction"]
            previous_data = f"""
PREVIOUS EXTRACTION (for consistency):
- Project Name: {prev.project_name or 'Not determined'}
- Project Type: {prev.project_type or 'Not determined'}  
- Description: {prev.description or 'Not provided'}
- Key Deliverables: {prev.key_deliverables or []}
- Timeline: {prev.timeline or 'Not specified'}
"""

        # NEW: Category-specific extraction templates
        category = context.get("selected_category")
        category_metadata = context.get("category_metadata", {})
        
        category_template = self._get_category_extraction_template(category, category_metadata)
        
        prompt = f"""You are a structured data extraction specialist. Extract project information from this conversation using category-specific templates.

CONVERSATION STAGE: {context["conversation_stage"].value}
PROJECT CATEGORY: {category or 'General'}
{previous_data}

FULL CONVERSATION:
{context["conversation_text"]}

{category_template}

EXTRACTION RULES:
- Only extract information explicitly mentioned or clearly implied in the conversation
- Maintain consistency with previous extractions unless conversation contradicts them
- If conversation contradicts previous data, note conflicts but update based on latest information
- Mark confidence levels for each field (0.0 to 1.0)
- Use "Not determined" for unclear fields
- Focus on category-specific fields and deliverables

EXTRACT THE FOLLOWING in JSON format:
{{
    "project_name": "string or null",
    "project_type": "string or null", 
    "description": "string or null",
    "key_deliverables": ["list", "of", "deliverables"],
    "requirements": ["list", "of", "requirements"],
    "estimated_duration_days": number or null,
    "objectives": ["list", "of", "objectives"],
    "timeline": "string description or null",
    "category_specific_data": {{}},
    "confidence_scores": {{
        "project_name": 0.0-1.0,
        "project_type": 0.0-1.0,
        "description": 0.0-1.0,
        "deliverables": 0.0-1.0,
        "timeline": 0.0-1.0,
        "category_specific": 0.0-1.0
    }},
    "conflicts_detected": ["list of any conflicts with previous extraction"]
}}

RESPOND WITH ONLY THE JSON:"""
        
        return prompt
    
    def _get_category_extraction_template(self, category: Optional[str], category_metadata: Dict[str, Any]) -> str:
        """Generate category-specific extraction templates with focused deliverables and milestones."""
        if not category:
            return "CATEGORY: General project planning"
        
        templates = {
            'presentations': """
CATEGORY TEMPLATE: PRESENTATIONS
Expected Duration: {expected_duration_weeks} weeks
Typical Deliverables: {typical_deliverables}
Key Planning Areas: {key_planning_areas}

CATEGORY-SPECIFIC EXTRACTION FOCUS:
- Target audience and presentation context
- Presentation topic and key messages
- Required materials (slides, handouts, demos)
- Practice and rehearsal timeline
- Venue/platform requirements
- Q&A preparation needs
""",
            'data-analysis': """
CATEGORY TEMPLATE: DATA ANALYSIS
Expected Duration: {expected_duration_weeks} weeks
Typical Deliverables: {typical_deliverables}
Key Planning Areas: {key_planning_areas}

CATEGORY-SPECIFIC EXTRACTION FOCUS:
- Research question or hypothesis
- Data sources and accessibility
- Analysis methods and tools
- Expected outputs (reports, visualizations)
- Data validation requirements
- Computational resources needed
""",
            'writing-projects': """
CATEGORY TEMPLATE: WRITING PROJECTS
Expected Duration: {expected_duration_weeks} weeks
Typical Deliverables: {typical_deliverables}
Key Planning Areas: {key_planning_areas}

CATEGORY-SPECIFIC EXTRACTION FOCUS:
- Writing goal and target audience
- Scope and word count/length
- Research requirements
- Draft and revision stages
- Review and feedback process
- Publication or submission plans
""",
            'software-development': """
CATEGORY TEMPLATE: SOFTWARE DEVELOPMENT
Expected Duration: {expected_duration_weeks} weeks
Typical Deliverables: {typical_deliverables}
Key Planning Areas: {key_planning_areas}

CATEGORY-SPECIFIC EXTRACTION FOCUS:
- Technical requirements and constraints
- Architecture and technology stack
- Development environment setup
- Testing and deployment strategy
- Documentation requirements
- User interface and experience needs
""",
            'general-project-management': """
CATEGORY TEMPLATE: GENERAL PROJECT MANAGEMENT
Expected Duration: {expected_duration_weeks} weeks
Typical Deliverables: {typical_deliverables}
Key Planning Areas: {key_planning_areas}

CATEGORY-SPECIFIC EXTRACTION FOCUS:
- Project objectives and success criteria
- Resource requirements and constraints
- Stakeholder identification
- Risk assessment and mitigation
- Communication and reporting needs
- Quality assurance requirements
""",
            'creative-projects': """
CATEGORY TEMPLATE: CREATIVE PROJECTS
Expected Duration: {expected_duration_weeks} weeks
Typical Deliverables: {typical_deliverables}
Key Planning Areas: {key_planning_areas}

CATEGORY-SPECIFIC EXTRACTION FOCUS:
- Creative vision and concept
- Medium and format requirements
- Inspiration and reference materials
- Iteration and feedback cycles
- Production resources and tools
- Distribution or showcase plans
"""
        }
        
        template = templates.get(category, "CATEGORY: General project planning")
        
        # Format template with category metadata
        try:
            return template.format(
                expected_duration_weeks=category_metadata.get('expected_duration_weeks', 'variable'),
                typical_deliverables=', '.join(category_metadata.get('typical_deliverables', [])),
                key_planning_areas=', '.join(category_metadata.get('key_planning_areas', []))
            )
        except KeyError:
            # Fallback if metadata is incomplete
            return template
    
    def _parse_extraction_response(self, response_text: str, context: Dict[str, Any]) -> ExtractionResult:
        """Parse the JSON response from the extraction LLM."""
        try:
            import json
            
            # Clean up the response
            cleaned_response = response_text.strip()
            if cleaned_response.startswith('```json'):
                cleaned_response = cleaned_response[7:]
            if cleaned_response.endswith('```'):
                cleaned_response = cleaned_response[:-3]
            
            data = json.loads(cleaned_response.strip())
            
            return ExtractionResult(
                project_name=data.get("project_name"),
                project_type=data.get("project_type"),
                description=data.get("description"),
                key_deliverables=data.get("key_deliverables", []),
                requirements=data.get("requirements", []),
                estimated_duration_days=data.get("estimated_duration_days"),
                objectives=data.get("objectives", []),
                timeline=data.get("timeline"),
                confidence_scores=data.get("confidence_scores", {}),
                conflicts_detected=data.get("conflicts_detected", []),
                category_specific_data=data.get("category_specific_data", {})  # NEW
            )
            
        except (json.JSONDecodeError, KeyError) as e:
            logger.warning(f"Error parsing extraction response: {e}. Response: {response_text[:200]}")
            # Return empty extraction result as fallback
            return ExtractionResult()
    
    def _identify_extraction_gaps(self, extraction: Optional[ExtractionResult]) -> List[str]:
        """Identify what information is still missing from extraction."""
        if not extraction:
            return ["project name", "project type", "key objectives", "deliverables", "timeline"]
        
        gaps = []
        if not extraction.project_name:
            gaps.append("project name")
        if not extraction.project_type:
            gaps.append("project type")
        if not extraction.objectives:
            gaps.append("project objectives")
        if not extraction.key_deliverables:
            gaps.append("key deliverables")
        if not extraction.timeline:
            gaps.append("timeline")
            
        return gaps
    
    def _analyze_conversation_confidence(self, message: str, context: Dict[str, Any]) -> float:
        """Analyze confidence level of conversation response."""
        # Simple heuristic - can be improved with more sophisticated analysis
        confidence = 0.8  # Base confidence
        
        # Reduce confidence if lots of gaps remain
        gaps = context.get("extraction_gaps", [])
        if len(gaps) > 3:
            confidence -= 0.2
        elif len(gaps) > 1:
            confidence -= 0.1
            
        return max(0.3, min(1.0, confidence))
    
    def _should_transition_stage(self, message: str, context: Dict[str, Any]) -> bool:
        """Determine if conversation should transition to next stage."""
        current_stage = context["current_stage"]
        
        if current_stage == ConversationStage.DISCOVERY:
            # Transition if we have reasonable project understanding
            gaps = context.get("extraction_gaps", [])
            return len(gaps) <= 2  # Only minor gaps remain
        elif current_stage == ConversationStage.CONFIRMATION:
            # Transition if user confirms or provides corrections
            return "yes" in message.lower() or "correct" in message.lower() or "that's right" in message.lower()
        
        return False
    
    async def _validate_and_harmonize(self, conversation_result, extraction_result, context: ConversationContext) -> DualLLMResponse:
        """
        Validate consistency between conversation and extraction results.
        
        Args:
            conversation_result: Result from conversation LLM (or exception)
            extraction_result: Result from extraction LLM (or exception)
            context: Original conversation context
            
        Returns:
            Validated and harmonized dual LLM response
        """
        # Handle failures gracefully
        if isinstance(conversation_result, Exception) or isinstance(extraction_result, Exception):
            return await self._handle_partial_failures(conversation_result, extraction_result, context)
        
        # Check for conflicts between conversation and extraction
        conflicts = self._detect_conflicts(conversation_result, extraction_result)
        
        # Convert extraction result to dictionary format expected by frontend
        # NEW: Generate category-specific milestones
        category_milestones = self._generate_category_milestones(
            context.selected_category if hasattr(context, 'selected_category') else None,
            extraction_result,
            context.category_metadata if hasattr(context, 'category_metadata') else {}
        )
        
        extracted_data = {
            "project_name": extraction_result.project_name or "",
            "project_type": extraction_result.project_type or "other",
            "description": extraction_result.description or conversation_result.message[:200] + "...",
            "key_deliverables": extraction_result.key_deliverables,
            "requirements": extraction_result.requirements,
            "estimated_duration_days": extraction_result.estimated_duration_days,
            "objectives": extraction_result.objectives,
            "timeline": extraction_result.timeline,
            "category_milestones": category_milestones  # NEW
        }
        
        # Merge confidence scores
        confidence_scores = {
            "conversation": conversation_result.confidence,
            "extraction": sum(extraction_result.confidence_scores.values()) / max(1, len(extraction_result.confidence_scores)),
            "overall": (conversation_result.confidence + sum(extraction_result.confidence_scores.values()) / max(1, len(extraction_result.confidence_scores))) / 2
        }
        
        return DualLLMResponse(
            conversation_message=conversation_result.message,
            extracted_data=extracted_data,
            stage=conversation_result.stage,
            confidence_scores=confidence_scores,
            validation_notes=conflicts,
            conversation_result=conversation_result,
            extraction_result=extraction_result
        )
    
    def _detect_conflicts(self, conversation_result: ConversationLLMResult, extraction_result: ExtractionResult) -> List[str]:
        """Detect conflicts between conversation and extraction results."""
        conflicts = []
        
        # Check if extraction conflicts were detected
        if extraction_result.conflicts_detected:
            conflicts.extend(extraction_result.conflicts_detected)
        
        # Add other consistency checks here as needed
        # For now, we trust both LLMs are working with the same context
        
        return conflicts
    
    async def _handle_partial_failures(self, conversation_result, extraction_result, context: ConversationContext) -> DualLLMResponse:
        """Handle cases where one or both LLMs failed."""
        if isinstance(conversation_result, Exception) and isinstance(extraction_result, Exception):
            # Both failed - return error response
            logger.error(f"Both LLMs failed: conversation={conversation_result}, extraction={extraction_result}")
            return self._generate_error_response("Both conversation and extraction systems are temporarily unavailable")
        
        elif isinstance(conversation_result, Exception):
            # Conversation failed - generate basic response from extraction
            logger.warning(f"Conversation LLM failed: {conversation_result}")
            if hasattr(extraction_result, 'description') and extraction_result.description:
                fallback_message = f"I understand you're working on: {extraction_result.description}. Could you tell me more about what you'd like to focus on?"
            else:
                fallback_message = "I'm having trouble generating a response right now, but I'm still listening. Could you tell me more about your project?"
            
            return DualLLMResponse(
                conversation_message=fallback_message,
                extracted_data=self._extraction_to_dict(extraction_result),
                stage=context.conversation_stage,
                confidence_scores={"overall": 0.5, "extraction": 0.7, "conversation": 0.3},
                fallback_mode=True
            )
        
        elif isinstance(extraction_result, Exception):
            # Extraction failed - use conversation with basic extraction
            logger.warning(f"Extraction LLM failed: {extraction_result}")
            basic_extraction = self._basic_keyword_extraction(conversation_result.message)
            
            return DualLLMResponse(
                conversation_message=conversation_result.message,
                extracted_data=basic_extraction,
                stage=conversation_result.stage,
                confidence_scores={"overall": 0.6, "conversation": 0.8, "extraction": 0.3},
                fallback_mode=True
            )
        
        # Should not reach here, but handle gracefully
        return self._generate_error_response("Unexpected error in dual LLM processing")
    
    def _extraction_to_dict(self, extraction: ExtractionResult) -> Dict[str, Any]:
        """Convert ExtractionResult to dictionary format."""
        return {
            "project_name": extraction.project_name or "",
            "project_type": extraction.project_type or "other",
            "description": extraction.description or "",
            "key_deliverables": extraction.key_deliverables,
            "requirements": extraction.requirements,
            "estimated_duration_days": extraction.estimated_duration_days,
            "objectives": extraction.objectives,
            "timeline": extraction.timeline
        }
    
    def _basic_keyword_extraction(self, message: str) -> Dict[str, Any]:
        """Basic keyword-based extraction as fallback."""
        message_lower = message.lower()
        
        # Simple project type detection
        project_type = "other"
        if any(word in message_lower for word in ["research", "study", "paper", "academic"]):
            project_type = "research"
        elif any(word in message_lower for word in ["app", "software", "code", "programming"]):
            project_type = "software"
        elif any(word in message_lower for word in ["book", "write", "article", "blog"]):
            project_type = "writing"
        elif any(word in message_lower for word in ["business", "startup", "company"]):
            project_type = "business"
        
        return {
            "project_name": "",
            "project_type": project_type,
            "description": message[:200] + "..." if len(message) > 200 else message,
            "key_deliverables": [],
            "requirements": [],
            "estimated_duration_days": None,
            "objectives": [],
            "timeline": ""
        }
    
    def _generate_error_response(self, error_message: str) -> DualLLMResponse:
        """Generate error response when both systems fail."""
        return DualLLMResponse(
            conversation_message="I apologize, but I'm experiencing technical difficulties right now. Please try again in a moment.",
            extracted_data={
                "project_name": "",
                "project_type": "other", 
                "description": "",
                "key_deliverables": [],
                "requirements": [],
                "estimated_duration_days": None,
                "objectives": [],
                "timeline": ""
            },
            stage=ConversationStage.DISCOVERY,
            confidence_scores={"overall": 0.0},
            validation_notes=[f"System error: {error_message}"],
            fallback_mode=True
        )