"""
Session Intelligence Service

Service for analyzing work sessions with AI to extract insights, patterns,
and actionable intelligence for project management.
"""

import json
import logging
import asyncio
from datetime import datetime, date, timedelta
from typing import Dict, Any, List, Optional, Tuple
from uuid import uuid4

from pydantic import BaseModel, Field

from echo.claude_client import ClaudeClient
from echo.clean_database_schema import CleanProjectDatabase, SessionAnalysis
from echo.api.models.intelligence_models import SessionAnalysisResponse, SessionInsight


logger = logging.getLogger(__name__)


# Pydantic models for structured LLM output
class SessionIntelligenceAnalysis(BaseModel):
    """Structured session analysis from Claude."""
    summary: str = Field(description="Concise 2-3 sentence summary of the session")
    detailed_analysis: str = Field(description="Comprehensive analysis in markdown format")
    key_insights: List[Dict[str, Any]] = Field(description="List of key insights with type, content, confidence, tags")
    extracted_keywords: List[str] = Field(description="Important keywords and concepts")
    
    # Scoring metrics
    sentiment_score: float = Field(description="Sentiment from -1 (negative) to 1 (positive)", ge=-1, le=1)
    productivity_score: float = Field(description="Productivity assessment 0-1", ge=0, le=1) 
    focus_score: float = Field(description="Focus/distraction assessment 0-1", ge=0, le=1)
    
    # Technical analysis
    technical_decisions: List[Dict[str, str]] = Field(description="Technical decisions made")
    code_patterns_identified: List[str] = Field(description="Code patterns or methodologies used")
    bugs_resolved: List[Dict[str, str]] = Field(description="Bugs or issues resolved")
    features_implemented: List[Dict[str, str]] = Field(description="Features or functionality added")
    
    class Config:
        extra = "forbid"


class SessionIntelligenceService:
    """Service for AI-powered session analysis."""
    
    # Constants
    DEFAULT_MODEL = "claude-3-5-sonnet-latest"
    DEFAULT_TEMPERATURE = 0.3  # Lower temperature for more consistent analysis
    DEFAULT_MAX_TOKENS = 4000
    CONTEXT_WINDOW_DAYS = 7  # Days of context to consider
    
    def __init__(self, claude_client: ClaudeClient, database: CleanProjectDatabase):
        """Initialize the service."""
        self.client = claude_client
        self.db = database
        
    async def analyze_session(
        self,
        session_id: str,
        force_regenerate: bool = False,
        analysis_depth: str = "standard",
        include_technical: bool = True,
        model_override: Optional[str] = None
    ) -> SessionAnalysisResponse:
        """
        Analyze a session with AI to extract insights and intelligence.
        
        Args:
            session_id: ID of the session to analyze
            force_regenerate: Force new analysis even if one exists
            analysis_depth: "quick", "standard", or "comprehensive"
            include_technical: Include technical decision analysis
            model_override: Override default Claude model
            
        Returns:
            SessionAnalysisResponse with analysis results
        """
        logger.info(f"Starting session analysis: {session_id}")
        
        # Check for existing analysis
        if not force_regenerate:
            existing = self.db.get_session_analysis(session_id)
            if existing and not existing.is_stale:
                logger.info(f"Using existing analysis for session {session_id}")
                return self._convert_to_response(existing)
        
        # Get session data
        session = self._get_session_data(session_id)
        if not session:
            raise ValueError(f"Session {session_id} not found")
        
        # Get project context
        project_context = self._get_project_context(session['project_id'])
        
        # Get recent session context for pattern recognition
        recent_context = self._get_recent_session_context(session['project_id'])
        
        # Build analysis prompt
        prompt = self._build_analysis_prompt(
            session, project_context, recent_context,
            analysis_depth, include_technical
        )
        
        # Call Claude for analysis
        start_time = datetime.now()
        try:
            model = model_override or self.DEFAULT_MODEL
            
            response = self.client.beta.chat.completions.parse(
                model=model,
                messages=[{"role": "user", "content": prompt}],
                response_format=SessionIntelligenceAnalysis,
                temperature=self.DEFAULT_TEMPERATURE,
                max_tokens=self.DEFAULT_MAX_TOKENS
            )
            
            analysis_result = response.choices[0].message.parsed
            processing_time = int((datetime.now() - start_time).total_seconds() * 1000)
            
            logger.info(f"Claude analysis completed in {processing_time}ms")
            
        except Exception as e:
            logger.error(f"Claude API error for session {session_id}: {e}")
            raise RuntimeError(f"AI analysis failed: {str(e)}")
        
        # Calculate overall confidence score
        confidence_score = self._calculate_confidence_score(analysis_result)
        
        # Store analysis in database
        analysis_data = {
            'summary': analysis_result.summary,
            'detailed_analysis': analysis_result.detailed_analysis,
            'key_insights': analysis_result.key_insights,
            'extracted_keywords': analysis_result.extracted_keywords,
            'sentiment_score': analysis_result.sentiment_score,
            'productivity_score': analysis_result.productivity_score,
            'focus_score': analysis_result.focus_score,
            'technical_decisions': analysis_result.technical_decisions,
            'code_patterns_identified': analysis_result.code_patterns_identified,
            'bugs_resolved': analysis_result.bugs_resolved,
            'features_implemented': analysis_result.features_implemented,
            'model_version': model,
            'model_temperature': self.DEFAULT_TEMPERATURE,
            'confidence_score': confidence_score,
            'processing_time_ms': processing_time,
            'token_count': getattr(response, 'usage', {}).get('total_tokens')
        }
        
        analysis_id = self.db.create_session_analysis(session_id, analysis_data)
        
        # Get the stored analysis to return
        stored_analysis = self.db.get_session_analysis(session_id)
        if not stored_analysis:
            raise RuntimeError("Failed to retrieve stored analysis")
        
        logger.info(f"Session analysis completed and stored: {analysis_id}")
        return self._convert_to_response(stored_analysis)
    
    async def batch_analyze_sessions(
        self,
        session_ids: List[str],
        force_regenerate: bool = False,
        analysis_depth: str = "standard",
        parallel_processing: bool = True
    ) -> List[SessionAnalysisResponse]:
        """Analyze multiple sessions, optionally in parallel."""
        logger.info(f"Starting batch analysis of {len(session_ids)} sessions")
        
        if parallel_processing and len(session_ids) > 1:
            # Process in parallel with semaphore to limit concurrency
            semaphore = asyncio.Semaphore(3)  # Max 3 concurrent analyses
            
            async def analyze_with_semaphore(session_id: str):
                async with semaphore:
                    return await self.analyze_session(
                        session_id, force_regenerate, analysis_depth
                    )
            
            tasks = [analyze_with_semaphore(sid) for sid in session_ids]
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Filter out exceptions and log errors
            analyses = []
            for i, result in enumerate(results):
                if isinstance(result, Exception):
                    logger.error(f"Failed to analyze session {session_ids[i]}: {result}")
                else:
                    analyses.append(result)
            
            return analyses
        else:
            # Process sequentially
            analyses = []
            for session_id in session_ids:
                try:
                    analysis = await self.analyze_session(
                        session_id, force_regenerate, analysis_depth
                    )
                    analyses.append(analysis)
                except Exception as e:
                    logger.error(f"Failed to analyze session {session_id}: {e}")
            
            return analyses
    
    def _get_session_data(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get session data from database."""
        cursor = self.db.conn.cursor()
        cursor.execute("""
            SELECT s.*, p.name as project_name, pp.name as parent_name
            FROM sessions s
            LEFT JOIN projects p ON s.project_id = p.id
            LEFT JOIN projects pp ON p.parent_id = pp.id
            WHERE s.id = ?
        """, (session_id,))
        
        row = cursor.fetchone()
        if not row:
            return None
        
        return {
            'id': row['id'],
            'project_id': row['project_id'],
            'started_at': row['started_at'],
            'ended_at': row['ended_at'],
            'notes': row['notes'] or '',
            'duration_minutes': row['minutes'] if 'minutes' in row.keys() else 
                int((datetime.fromisoformat(row['ended_at']) - datetime.fromisoformat(row['started_at'])).total_seconds() / 60),
            'project_name': row['project_name'] or 'Unknown Project',
            'parent_name': row['parent_name']
        }
    
    def _get_project_context(self, project_id: str) -> Dict[str, Any]:
        """Get project context for analysis."""
        cursor = self.db.conn.cursor()
        cursor.execute("""
            SELECT p.*, pp.name as parent_name
            FROM projects p
            LEFT JOIN projects pp ON p.parent_id = pp.id
            WHERE p.id = ?
        """, (project_id,))
        
        project = cursor.fetchone()
        if not project:
            return {}
        
        return {
            'project_name': project['name'],
            'parent_name': project['parent_name'],
            'category': project['category'],
            'objective': project['objective'],
            'description': project['description'],
            'status': project['status']
        }
    
    def _get_recent_session_context(self, project_id: str) -> List[Dict[str, Any]]:
        """Get recent session context for pattern recognition."""
        cutoff_date = datetime.now() - timedelta(days=self.CONTEXT_WINDOW_DAYS)
        
        cursor = self.db.conn.cursor()
        cursor.execute("""
            SELECT sa.summary, sa.key_insights, sa.productivity_score, 
                   sa.focus_score, sa.analysis_date
            FROM session_analyses sa
            WHERE sa.project_id = ? 
            AND sa.analysis_date >= ?
            AND sa.is_stale = FALSE
            ORDER BY sa.analysis_date DESC
            LIMIT 5
        """, (project_id, cutoff_date.date()))
        
        recent_analyses = []
        for row in cursor.fetchall():
            recent_analyses.append({
                'summary': row['summary'],
                'key_insights': json.loads(row['key_insights']) if row['key_insights'] else [],
                'productivity_score': row['productivity_score'],
                'focus_score': row['focus_score'],
                'date': row['analysis_date']
            })
        
        return recent_analyses
    
    def _build_analysis_prompt(
        self,
        session: Dict[str, Any],
        project_context: Dict[str, Any],
        recent_context: List[Dict[str, Any]],
        analysis_depth: str,
        include_technical: bool
    ) -> str:
        """Build the analysis prompt for Claude."""
        
        # Format session duration
        duration_str = f"{session['duration_minutes']} minutes"
        if session['duration_minutes'] >= 60:
            hours = session['duration_minutes'] // 60
            mins = session['duration_minutes'] % 60
            duration_str = f"{hours}h {mins}m"
        
        # Build context sections
        project_section = f"""
PROJECT CONTEXT:
- Project: {project_context.get('project_name', 'Unknown')}
- Parent: {project_context.get('parent_name', 'None')}
- Category: {project_context.get('category', 'Unknown')}
- Objective: {project_context.get('objective', 'Not specified')}
- Status: {project_context.get('status', 'Unknown')}
"""
        
        recent_section = ""
        if recent_context:
            recent_section = "\\nRECENT SESSION PATTERNS:\\n"
            for ctx in recent_context[:3]:  # Limit to 3 most recent
                recent_section += f"- {ctx['date']}: {ctx['summary'][:100]}...\\n"
        
        # Analysis depth instructions
        depth_instructions = {
            "quick": "Provide a concise analysis focusing on key accomplishments and immediate insights.",
            "standard": "Provide a thorough analysis with detailed insights and actionable recommendations.",
            "comprehensive": "Provide an extensive analysis including deep patterns, strategic implications, and detailed technical review."
        }
        
        technical_instructions = ""
        if include_technical:
            technical_instructions = """
Focus on technical aspects including:
- Specific technical decisions made and their rationale
- Code patterns, methodologies, or frameworks used
- Problems solved and debugging approaches
- Features implemented with implementation details
- Quality improvements or optimizations
"""
        
        prompt = f"""
Analyze this work session to extract actionable project intelligence.

{project_section}

SESSION DETAILS:
- Duration: {duration_str}
- Started: {session['started_at']}
- Notes: {session['notes']}

{recent_section}

ANALYSIS REQUIREMENTS:
{depth_instructions[analysis_depth]}

{technical_instructions}

SCORING GUIDELINES:
- Sentiment: -1 (frustrated/blocked) to 1 (satisfied/energized)
- Productivity: 0 (no progress) to 1 (major breakthroughs)  
- Focus: 0 (highly distracted) to 1 (deep focus state)

Provide insights that help with:
1. Understanding project momentum and progress
2. Identifying patterns and recurring themes
3. Spotting potential blockers or opportunities
4. Making strategic decisions about resource allocation
5. Improving future work sessions

Be specific, actionable, and honest in your assessment.
"""
        
        return prompt
    
    def _calculate_confidence_score(self, analysis: SessionIntelligenceAnalysis) -> float:
        """Calculate overall confidence score for the analysis."""
        factors = []
        
        # Content quality factors
        if len(analysis.summary) > 50:
            factors.append(0.2)
        if len(analysis.key_insights) > 0:
            factors.append(0.3)
        if len(analysis.extracted_keywords) > 2:
            factors.append(0.2)
        
        # Score validity factors  
        if -1 <= analysis.sentiment_score <= 1:
            factors.append(0.1)
        if 0 <= analysis.productivity_score <= 1:
            factors.append(0.1)
        if 0 <= analysis.focus_score <= 1:
            factors.append(0.1)
        
        return min(1.0, sum(factors))
    
    def _convert_to_response(self, analysis: SessionAnalysis) -> SessionAnalysisResponse:
        """Convert database SessionAnalysis to API response model."""
        
        # Parse JSON fields safely
        key_insights = []
        if analysis.key_insights:
            try:
                insights_data = json.loads(analysis.key_insights)
                for insight in insights_data:
                    if isinstance(insight, dict):
                        key_insights.append(SessionInsight(
                            type=insight.get('type', 'general'),
                            insight=insight.get('insight', insight.get('content', '')),
                            confidence=insight.get('confidence', 0.7),
                            tags=insight.get('tags', [])
                        ))
            except json.JSONDecodeError:
                logger.warning(f"Failed to parse key_insights for analysis {analysis.id}")
        
        extracted_keywords = []
        if analysis.extracted_keywords:
            try:
                extracted_keywords = json.loads(analysis.extracted_keywords)
            except json.JSONDecodeError:
                logger.warning(f"Failed to parse keywords for analysis {analysis.id}")
        
        # Parse optional JSON fields
        def safe_json_parse(json_str: Optional[str], default: Any = None):
            if not json_str:
                return default or []
            try:
                return json.loads(json_str)
            except json.JSONDecodeError:
                return default or []
        
        return SessionAnalysisResponse(
            id=analysis.id,
            session_id=analysis.session_id,
            project_id=analysis.project_id,
            parent_project_id=analysis.parent_project_id,
            summary=analysis.summary,
            detailed_analysis=analysis.detailed_analysis,
            key_insights=key_insights,
            extracted_keywords=extracted_keywords,
            sentiment_score=analysis.sentiment_score,
            productivity_score=analysis.productivity_score,
            focus_score=analysis.focus_score,
            technical_decisions=safe_json_parse(analysis.technical_decisions),
            code_patterns_identified=safe_json_parse(analysis.code_patterns_identified),
            bugs_resolved=safe_json_parse(analysis.bugs_resolved),
            features_implemented=safe_json_parse(analysis.features_implemented),
            model_version=analysis.model_version,
            confidence_score=analysis.confidence_score,
            analysis_date=analysis.analysis_date,
            is_stale=analysis.is_stale,
            generated_at=analysis.generated_at
        )