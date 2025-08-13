"""
Project Summary Prompt System - Versioned AI Enhancement

This module provides versioned prompts for enhancing project descriptions and workstream purposes.
Follows the established patterns from unified_planning.py with structured output and style variations.
"""

from __future__ import annotations

import logging
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


# ===== RESPONSE MODELS =====

class WorkstreamEnhancement(BaseModel):
    """Enhanced workstream with rewritten purpose."""
    name: str = Field(..., description="Original workstream name")
    purpose_rewrite: str = Field(..., max_length=200, description="Enhanced purpose description")
    status: str = Field(..., description="Workstream status")


class ProjectSummaryResponse(BaseModel):
    """Structured response for project summary enhancement."""
    summary: str = Field(..., max_length=500, description="Enhanced project summary")
    workstreams: List[WorkstreamEnhancement] = Field(..., description="Enhanced workstreams")
    reasoning: str = Field(..., max_length=800, description="Brief explanation of enhancement decisions")


# ===== STYLE CONFIGURATIONS =====

STYLE_CONFIGURATIONS = {
    "crisp": {
        "tone": "Direct, specific, and action-oriented",
        "sentence_structure": "Clear, concise sentences with active voice", 
        "vocabulary": "Precise technical terms when appropriate, no fluff words",
        "example_transform": {
            "input": "Study soil carbon",
            "output": "Quantify soil carbon sequestration rates across agricultural systems"
        }
    },
    "casual": {
        "tone": "Conversational, approachable, and relatable",
        "sentence_structure": "Natural flow with contractions and varied length",
        "vocabulary": "Accessible language, minimal jargon, everyday terms", 
        "example_transform": {
            "input": "Study soil carbon",
            "output": "Figure out how much carbon different farming practices actually store in soil"
        }
    },
    "formal": {
        "tone": "Professional, authoritative, and detailed",
        "sentence_structure": "Well-structured complete sentences with proper grammar",
        "vocabulary": "Domain-specific terminology, comprehensive descriptions",
        "example_transform": {
            "input": "Study soil carbon", 
            "output": "Investigate soil organic carbon dynamics and sequestration potential in agricultural ecosystems"
        }
    }
}


# ===== PROMPT BUILDERS =====

def build_project_summary_prompt(
    project_name: str,
    central_focus: str, 
    why_this_matters: str = "",
    workstreams: List[Dict[str, Any]] = None,
    style: str = "crisp",
    max_summary_words: int = 120
) -> str:
    """
    Build versioned prompt for project summary enhancement.
    
    Args:
        project_name: Name of the project
        central_focus: Main question or focus
        why_this_matters: Impact/importance explanation
        workstreams: List of workstream data with name, objective, status
        style: Output style (crisp, casual, formal)
        max_summary_words: Maximum words for summary
        
    Returns:
        Formatted prompt string for LLM
    """
    
    workstreams = workstreams or []
    style_config = STYLE_CONFIGURATIONS.get(style, STYLE_CONFIGURATIONS["crisp"])
    
    # Format workstreams section
    workstreams_section = "No workstreams defined yet."
    if workstreams:
        workstreams_section = "**Current Workstreams:**"
        for i, ws in enumerate(workstreams, 1):
            name = ws.get('name', f'Workstream {i}')
            objective = ws.get('objective', 'No objective specified')
            status = ws.get('status', 'planned')
            workstreams_section += f"\n{i}. **{name}** ({status}): {objective}"
    
    # Format why it matters section
    why_section = ""
    if why_this_matters and why_this_matters.strip():
        why_section = f"""

**Why This Matters:**
{why_this_matters.strip()}"""
    
    # Build the comprehensive prompt
    prompt = f"""# Project Enhancement Task

You are an expert project strategist specializing in creating compelling, action-oriented project descriptions. Your task is to enhance project summaries and workstream purposes to be more engaging and specific while preserving all user-provided facts.

## Style Guidelines: {style.title()} Style

**Tone:** {style_config['tone']}
**Sentence Structure:** {style_config['sentence_structure']}  
**Vocabulary:** {style_config['vocabulary']}

**Style Example:**
- Input: "{style_config['example_transform']['input']}"
- Enhanced: "{style_config['example_transform']['output']}"

## Project Information

**Project Name:** {project_name}
**Central Focus:** {central_focus}{why_section}

{workstreams_section}

## Enhancement Instructions

### For Project Summary:
1. Create a compelling {max_summary_words}-word summary that captures the project's essence
2. Lead with what this project **accomplishes** or **investigates**, not just what it "is about"
3. Include why it matters (if provided) and what kind of work is involved
4. Make it specific to this project - avoid generic language
5. Use {style} style as defined above

### For Workstream Purposes:
1. Rewrite each workstream's objective to be clearer and more outcome-focused
2. Keep user's meaning and facts intact - never invent new information
3. Maximum 20 words per workstream purpose
4. Focus on what will be **delivered** or **achieved**, not just activities
5. Match the {style} style consistently

## Critical Rules:
- **NEVER** invent facts, dates, collaborators, or commitments not provided
- **PRESERVE** all user-provided information exactly
- **ENHANCE** clarity and engagement, not content
- Use only information given in the project details above
- If information is vague, enhance the language but don't add specifics

## Required Output Format

You must respond with valid JSON in exactly this structure:

```json
{{
  "summary": "Enhanced project summary (≤{max_summary_words} words)",
  "workstreams": [
    {{
      "name": "Original workstream name",
      "purpose_rewrite": "Enhanced purpose (≤20 words)",
      "status": "original status"
    }}
  ],
  "reasoning": "Brief explanation of your enhancement decisions (≤200 words)"
}}
```

**IMPORTANT:** Return ONLY the JSON object, no additional text or explanation outside the JSON structure."""

    return prompt


def build_workstream_enhancement_prompt(
    workstream_name: str,
    current_objective: str,
    project_context: str = "",
    style: str = "crisp"
) -> str:
    """
    Build prompt for enhancing a single workstream purpose.
    
    Args:
        workstream_name: Name of the workstream to enhance
        current_objective: Current objective text
        project_context: Parent project context for better enhancement
        style: Output style
        
    Returns:
        Formatted prompt for single workstream enhancement
    """
    
    style_config = STYLE_CONFIGURATIONS.get(style, STYLE_CONFIGURATIONS["crisp"])
    
    context_section = ""
    if project_context:
        context_section = f"""

**Project Context:** {project_context}"""
    
    prompt = f"""# Workstream Purpose Enhancement

You are enhancing the purpose description for a single workstream to be more specific and outcome-focused.

## Style: {style.title()}
**Approach:** {style_config['tone']}
**Language:** {style_config['vocabulary']}

## Workstream Details

**Workstream Name:** {workstream_name}
**Current Objective:** {current_objective}{context_section}

## Enhancement Task

Rewrite the objective to be:
1. **Outcome-focused** - what will be achieved or delivered
2. **Specific** - avoid vague terms like "work on" or "handle"
3. **Concise** - maximum 20 words
4. **Factually accurate** - preserve all user-provided information
5. **Stylistically consistent** with {style} style

## Rules:
- Keep the user's intended meaning exactly
- Never invent new facts or commitments
- Focus on deliverables and outcomes
- Use active language

## Required Output Format

Return only a JSON object:

```json
{{
  "enhanced_purpose": "Rewritten purpose (≤20 words)",
  "reasoning": "Brief explanation of changes made"
}}
```"""

    return prompt


# ===== VALIDATION HELPERS =====

def validate_project_summary_response(response_data: Dict[str, Any]) -> ProjectSummaryResponse:
    """Validate and parse project summary response from LLM."""
    try:
        return ProjectSummaryResponse(**response_data)
    except Exception as e:
        logger.error(f"Failed to validate project summary response: {e}")
        raise ValueError(f"Invalid response format: {str(e)}")


def extract_word_count(text: str) -> int:
    """Extract word count from text for validation."""
    return len(text.split()) if text else 0


def validate_summary_length(summary: str, max_words: int) -> bool:
    """Validate that summary meets word count requirements."""
    word_count = extract_word_count(summary)
    return word_count <= max_words


def validate_workstream_purposes(workstreams: List[WorkstreamEnhancement]) -> List[str]:
    """Validate workstream purposes meet length requirements. Returns list of errors."""
    errors = []
    
    for i, ws in enumerate(workstreams):
        word_count = extract_word_count(ws.purpose_rewrite)
        if word_count > 20:
            errors.append(f"Workstream '{ws.name}' purpose is {word_count} words (max 20)")
        
        if not ws.purpose_rewrite.strip():
            errors.append(f"Workstream '{ws.name}' purpose is empty")
    
    return errors


# ===== PROMPT METADATA =====

PROMPT_VERSION = "1.0.0"
SUPPORTED_JOB_TYPES = ["project_summary", "workstream_enhance"]
SUPPORTED_STYLES = list(STYLE_CONFIGURATIONS.keys())

def get_prompt_metadata(job_type: str) -> Dict[str, Any]:
    """Get metadata about prompt version and capabilities."""
    return {
        "version": PROMPT_VERSION,
        "job_type": job_type,
        "supported_styles": SUPPORTED_STYLES,
        "max_summary_words": 300,
        "max_workstream_purpose_words": 20,
        "created_date": "2025-08-12"
    }