"""
Weekly Report Generator Service

Service for generating AI-powered weekly project status reports and workstream summaries.
Aggregates session analyses into executive-level project intelligence.
"""

import json
import logging
from datetime import datetime, date, timedelta
from typing import Dict, Any, List, Optional, Tuple
from uuid import uuid4

from pydantic import BaseModel, Field

from echo.claude_client import ClaudeClient
from echo.clean_database_schema import CleanProjectDatabase, ProjectReport, SessionAnalysis
from echo.api.models.intelligence_models import ProjectReportResponse, ReportMetrics, ReportType


logger = logging.getLogger(__name__)


# Pydantic models for structured LLM output
class WorkstreamSummaryOutput(BaseModel):
    """Structured workstream summary from Claude."""
    executive_summary: str = Field(description="Executive summary of workstream progress")
    key_accomplishments: List[Dict[str, str]] = Field(description="Major accomplishments this period")
    progress_metrics: Dict[str, Any] = Field(description="Progress indicators and metrics")
    current_focus: str = Field(description="Current focus areas and activities")
    blockers_challenges: List[Dict[str, str]] = Field(description="Blockers and challenges encountered")
    technical_decisions: List[Dict[str, str]] = Field(description="Key technical decisions made")
    next_period_priorities: List[str] = Field(description="Priorities for next period")
    momentum_assessment: str = Field(description="Overall momentum: accelerating, steady, slowing, stalled")
    
    class Config:
        extra = "forbid"


class ProjectStatusOutput(BaseModel):
    """Structured project status report from Claude."""
    executive_summary: str = Field(description="High-level executive summary")
    project_health: str = Field(description="Overall project health: excellent, good, fair, at-risk, critical")
    progress_overview: str = Field(description="Overview of progress this period") 
    key_achievements: List[Dict[str, str]] = Field(description="Major achievements across workstreams")
    strategic_insights: List[str] = Field(description="Strategic insights and patterns")
    resource_utilization: Dict[str, Any] = Field(description="Resource allocation and utilization")
    risks_concerns: List[Dict[str, str]] = Field(description="Risks and concerns")
    decisions_needed: List[Dict[str, str]] = Field(description="Decisions required from leadership")
    next_period_focus: List[str] = Field(description="Focus areas for next period")
    success_metrics: Dict[str, Any] = Field(description="Key success metrics and KPIs")
    
    class Config:
        extra = "forbid"


class WeeklyReportGenerator:
    """Service for generating AI-powered weekly reports."""
    
    # Constants
    DEFAULT_MODEL = "claude-opus-4-20250514"  # Use Opus for strategic thinking
    DEFAULT_TEMPERATURE = 0.4
    DEFAULT_MAX_TOKENS = 6000  # Longer context for comprehensive reports
    
    def __init__(self, claude_client: ClaudeClient, database: CleanProjectDatabase):
        """Initialize the report generator."""
        self.client = claude_client
        self.db = database
        
    async def generate_workstream_summary(
        self,
        workstream_id: str,
        period_start: date,
        period_end: date,
        force_regenerate: bool = False
    ) -> ProjectReportResponse:
        """
        Generate a weekly summary for a specific workstream.
        
        Args:
            workstream_id: ID of the workstream
            period_start: Start date of the reporting period
            period_end: End date of the reporting period
            force_regenerate: Force regeneration even if report exists
            
        Returns:
            ProjectReportResponse with workstream summary
        """
        logger.info(f"Generating workstream summary: {workstream_id} ({period_start} to {period_end})")
        
        # Check for existing report
        if not force_regenerate:
            existing_reports = self.db.get_project_reports(
                workstream_id, "workstream_summary", period_start, period_end
            )
            if existing_reports and not existing_reports[0].is_stale:
                logger.info(f"Using existing workstream summary for {workstream_id}")
                return self._convert_report_to_response(existing_reports[0])
        
        # Get workstream context
        workstream_context = self._get_project_context(workstream_id)
        if not workstream_context:
            raise ValueError(f"Workstream {workstream_id} not found")
        
        if workstream_context.get('parent_id') is None:
            raise ValueError(f"Project {workstream_id} is not a workstream (no parent project)")
        
        # Get session analyses for the period
        analyses = self.db.get_project_session_analyses(
            workstream_id, period_start, period_end
        )
        
        if not analyses:
            logger.warning(f"No session analyses found for workstream {workstream_id} in period")
            # Create minimal report for inactive workstream
            return await self._create_minimal_workstream_report(
                workstream_id, period_start, period_end
            )
        
        # Get metrics for the period
        metrics = self._calculate_workstream_metrics(analyses)
        
        # Build generation prompt
        prompt = self._build_workstream_prompt(
            workstream_context, analyses, metrics, period_start, period_end
        )
        
        # Generate summary with Claude
        start_time = datetime.now()
        try:
            response = self.client.beta.chat.completions.parse(
                model=self.DEFAULT_MODEL,
                messages=[{"role": "user", "content": prompt}],
                response_format=WorkstreamSummaryOutput,
                temperature=self.DEFAULT_TEMPERATURE,
                max_tokens=self.DEFAULT_MAX_TOKENS
            )
            
            summary_result = response.choices[0].message.parsed
            processing_time = int((datetime.now() - start_time).total_seconds() * 1000)
            
        except Exception as e:
            logger.error(f"Claude API error for workstream {workstream_id}: {e}")
            raise RuntimeError(f"Report generation failed: {str(e)}")
        
        # Create report data structure
        period_label = self._create_period_label(period_start, period_end)
        confidence_score = self._calculate_report_confidence(summary_result, analyses)
        data_completeness = len(analyses) / max(1, (period_end - period_start).days)  # rough estimate
        
        report_data = {
            'report_type': 'workstream_summary',
            'period_start': period_start,
            'period_end': period_end,
            'period_label': period_label,
            'executive_summary': summary_result.executive_summary,
            'detailed_report': self._format_detailed_workstream_report(summary_result),
            'metrics_snapshot': metrics,
            'accomplishments': summary_result.key_accomplishments,
            'blockers': summary_result.blockers_challenges,
            'decisions_required': [],  # Workstreams typically don't require executive decisions
            'next_period_priorities': summary_result.next_period_priorities,
            'model_version': self.DEFAULT_MODEL,
            'confidence_score': confidence_score,
            'data_completeness': min(1.0, data_completeness),
            'generation_context': {
                'analyses_count': len(analyses),
                'period_days': (period_end - period_start).days,
                'momentum': summary_result.momentum_assessment
            },
            'source_session_count': len(analyses),
            'source_data_hours': sum(a.processing_time_ms or 0 for a in analyses) / 1000 / 3600
        }
        
        # Store report
        report_id = self.db.create_project_report(workstream_id, report_data)
        
        # Get stored report and convert to response
        stored_report = self.db.get_project_reports(workstream_id, "workstream_summary", period_start, period_end)[0]
        
        logger.info(f"Workstream summary generated and stored: {report_id}")
        return self._convert_report_to_response(stored_report)
    
    async def generate_project_report(
        self,
        project_id: str,
        period_start: date,
        period_end: date,
        force_regenerate: bool = False
    ) -> ProjectReportResponse:
        """
        Generate a weekly status report for a parent project.
        Aggregates workstream summaries into executive-level intelligence.
        """
        logger.info(f"Generating project report: {project_id} ({period_start} to {period_end})")
        
        # Check for existing report
        if not force_regenerate:
            existing_reports = self.db.get_project_reports(
                project_id, "weekly_status", period_start, period_end
            )
            if existing_reports and not existing_reports[0].is_stale:
                logger.info(f"Using existing project report for {project_id}")
                return self._convert_report_to_response(existing_reports[0])
        
        # Get project context
        project_context = self._get_project_context(project_id)
        if not project_context:
            raise ValueError(f"Project {project_id} not found")
        
        if project_context.get('parent_id') is not None:
            raise ValueError(f"Project {project_id} is a workstream, not a parent project")
        
        # Get workstreams for this project
        workstreams = self._get_project_workstreams(project_id)
        if not workstreams:
            logger.warning(f"No workstreams found for project {project_id}")
        
        # Generate/get workstream summaries first
        workstream_summaries = []
        for workstream in workstreams:
            try:
                summary = await self.generate_workstream_summary(
                    workstream['id'], period_start, period_end, force_regenerate
                )
                workstream_summaries.append({
                    'workstream_id': workstream['id'],
                    'workstream_name': workstream['name'],
                    'summary': summary
                })
            except Exception as e:
                logger.error(f"Failed to generate summary for workstream {workstream['id']}: {e}")
        
        # Calculate project-level metrics
        project_metrics = self._calculate_project_metrics(project_id, period_start, period_end)
        
        # Build generation prompt
        prompt = self._build_project_prompt(
            project_context, workstream_summaries, project_metrics, period_start, period_end
        )
        
        # Generate report with Claude
        start_time = datetime.now()
        try:
            response = self.client.beta.chat.completions.parse(
                model=self.DEFAULT_MODEL,
                messages=[{"role": "user", "content": prompt}],
                response_format=ProjectStatusOutput,
                temperature=self.DEFAULT_TEMPERATURE,
                max_tokens=self.DEFAULT_MAX_TOKENS
            )
            
            report_result = response.choices[0].message.parsed
            processing_time = int((datetime.now() - start_time).total_seconds() * 1000)
            
        except Exception as e:
            logger.error(f"Claude API error for project {project_id}: {e}")
            raise RuntimeError(f"Project report generation failed: {str(e)}")
        
        # Create report data structure
        period_label = self._create_period_label(period_start, period_end)
        confidence_score = self._calculate_project_report_confidence(report_result, workstream_summaries)
        
        report_data = {
            'report_type': 'weekly_status',
            'period_start': period_start,
            'period_end': period_end,
            'period_label': period_label,
            'executive_summary': report_result.executive_summary,
            'detailed_report': self._format_detailed_project_report(report_result),
            'metrics_snapshot': project_metrics,
            'accomplishments': report_result.key_achievements,
            'blockers': report_result.risks_concerns,
            'decisions_required': report_result.decisions_needed,
            'next_period_priorities': report_result.next_period_focus,
            'workstream_contributions': self._calculate_workstream_contributions(workstream_summaries),
            'child_report_ids': [ws['summary'].id for ws in workstream_summaries],
            'rollup_metrics': report_result.success_metrics,
            'model_version': self.DEFAULT_MODEL,
            'confidence_score': confidence_score,
            'data_completeness': min(1.0, len(workstream_summaries) / max(1, len(workstreams))),
            'generation_context': {
                'workstream_count': len(workstreams),
                'active_workstreams': len(workstream_summaries),
                'project_health': report_result.project_health
            },
            'source_session_count': sum(ws['summary'].source_session_count for ws in workstream_summaries),
            'source_data_hours': sum(ws['summary'].source_data_hours for ws in workstream_summaries)
        }
        
        # Store report
        report_id = self.db.create_project_report(project_id, report_data)
        
        # Get stored report and convert to response
        stored_report = self.db.get_project_reports(project_id, "weekly_status", period_start, period_end)[0]
        
        logger.info(f"Project report generated and stored: {report_id}")
        return self._convert_report_to_response(stored_report)
    
    def _get_project_context(self, project_id: str) -> Optional[Dict[str, Any]]:
        """Get project context from database."""
        cursor = self.db.conn.cursor()
        cursor.execute("""
            SELECT p.*, pp.name as parent_name
            FROM projects p
            LEFT JOIN projects pp ON p.parent_id = pp.id
            WHERE p.id = ?
        """, (project_id,))
        
        row = cursor.fetchone()
        if not row:
            return None
        
        return {
            'id': row['id'],
            'name': row['name'],
            'parent_id': row['parent_id'],
            'parent_name': row['parent_name'],
            'category': row['category'],
            'objective': row['objective'],
            'description': row['description'],
            'status': row['status']
        }
    
    def _get_project_workstreams(self, project_id: str) -> List[Dict[str, Any]]:
        """Get workstreams for a parent project."""
        cursor = self.db.conn.cursor()
        cursor.execute("""
            SELECT id, name, category, objective, status
            FROM projects
            WHERE parent_id = ? AND status = 'active'
            ORDER BY name
        """, (project_id,))
        
        workstreams = []
        for row in cursor.fetchall():
            workstreams.append({
                'id': row['id'],
                'name': row['name'],
                'category': row['category'],
                'objective': row['objective'],
                'status': row['status']
            })
        
        return workstreams
    
    def _calculate_workstream_metrics(self, analyses: List[SessionAnalysis]) -> Dict[str, Any]:
        """Calculate metrics from session analyses."""
        if not analyses:
            return {
                'total_sessions': 0,
                'total_hours': 0.0,
                'productivity_avg': None,
                'focus_avg': None,
                'active_days': 0
            }
        
        total_sessions = len(analyses)
        total_minutes = sum(a.processing_time_ms or 0 for a in analyses) / 1000 / 60
        
        productivity_scores = [a.productivity_score for a in analyses if a.productivity_score is not None]
        focus_scores = [a.focus_score for a in analyses if a.focus_score is not None]
        
        active_days = len(set(a.analysis_date for a in analyses))
        
        return {
            'total_sessions': total_sessions,
            'total_hours': round(total_minutes / 60, 1),
            'productivity_avg': round(sum(productivity_scores) / len(productivity_scores), 2) if productivity_scores else None,
            'focus_avg': round(sum(focus_scores) / len(focus_scores), 2) if focus_scores else None,
            'active_days': active_days
        }
    
    def _calculate_project_metrics(self, project_id: str, start_date: date, end_date: date) -> Dict[str, Any]:
        """Calculate project-level metrics from all workstreams."""
        cursor = self.db.conn.cursor()
        cursor.execute("""
            SELECT sa.* FROM session_analyses sa
            JOIN projects p ON sa.project_id = p.id
            WHERE p.parent_id = ? 
            AND sa.analysis_date >= ? 
            AND sa.analysis_date <= ?
            AND sa.is_stale = FALSE
        """, (project_id, start_date, end_date))
        
        all_analyses = []
        for row in cursor.fetchall():
            # Convert row to SessionAnalysis-like object for metrics calculation
            all_analyses.append(type('Analysis', (), {
                'processing_time_ms': row['processing_time_ms'],
                'productivity_score': row['productivity_score'],
                'focus_score': row['focus_score'],
                'analysis_date': date.fromisoformat(row['analysis_date']) if isinstance(row['analysis_date'], str) else row['analysis_date']
            }))
        
        return self._calculate_workstream_metrics(all_analyses)
    
    def _build_workstream_prompt(
        self,
        context: Dict[str, Any],
        analyses: List[SessionAnalysis],
        metrics: Dict[str, Any],
        start_date: date,
        end_date: date
    ) -> str:
        """Build prompt for workstream summary generation."""
        
        # Extract key insights from analyses
        insights_text = ""
        for analysis in analyses[-5:]:  # Last 5 analyses
            try:
                insights = json.loads(analysis.key_insights) if analysis.key_insights else []
                for insight in insights:
                    if isinstance(insight, dict):
                        insights_text += f"- {insight.get('insight', insight.get('content', ''))}\n"
            except json.JSONDecodeError:
                continue
        
        period_days = (end_date - start_date).days + 1
        
        prompt = f"""
Generate a comprehensive weekly summary for this workstream.

WORKSTREAM CONTEXT:
- Name: {context['name']}
- Parent Project: {context.get('parent_name', 'Unknown')}
- Category: {context.get('category', 'General')}
- Objective: {context.get('objective', 'Not specified')}
- Status: {context.get('status', 'Unknown')}

PERIOD: {start_date} to {end_date} ({period_days} days)

METRICS THIS PERIOD:
- Sessions: {metrics['total_sessions']}
- Hours invested: {metrics['total_hours']}
- Active days: {metrics['active_days']}/{period_days}
- Avg productivity: {metrics['productivity_avg'] or 'N/A'}
- Avg focus: {metrics['focus_avg'] or 'N/A'}

KEY INSIGHTS FROM SESSIONS:
{insights_text or 'No detailed insights available'}

REQUIREMENTS:
1. Provide an executive summary suitable for leadership review
2. Highlight key accomplishments with specific examples
3. Identify current momentum and trajectory
4. Surface any blockers or challenges that need attention
5. Recommend priorities for next period
6. Include technical decisions if relevant
7. Assess overall workstream health and progress

Focus on actionable intelligence that helps with strategic decision-making.
Be concise but comprehensive, highlighting what matters most for project success.
"""
        
        return prompt
    
    def _build_project_prompt(
        self,
        context: Dict[str, Any],
        workstream_summaries: List[Dict[str, Any]],
        metrics: Dict[str, Any],
        start_date: date,
        end_date: date
    ) -> str:
        """Build prompt for project status report generation."""
        
        # Aggregate workstream information
        workstream_info = ""
        for ws in workstream_summaries:
            summary = ws['summary']
            workstream_info += f"""
WORKSTREAM: {ws['workstream_name']}
- Executive Summary: {summary.executive_summary[:200]}...
- Sessions: {summary.source_session_count}, Hours: {summary.source_data_hours:.1f}
- Key Accomplishments: {len(summary.accomplishments)}
- Blockers: {len(summary.blockers)}

"""
        
        period_days = (end_date - start_date).days + 1
        
        prompt = f"""
Generate a comprehensive weekly status report for this project.

PROJECT CONTEXT:
- Name: {context['name']}
- Objective: {context.get('objective', 'Not specified')}
- Description: {context.get('description', 'No description')}
- Status: {context.get('status', 'Unknown')}

PERIOD: {start_date} to {end_date} ({period_days} days)

PROJECT METRICS:
- Total Sessions: {metrics['total_sessions']}
- Total Hours: {metrics['total_hours']}
- Active Days: {metrics['active_days']}/{period_days}
- Workstreams Active: {len(workstream_summaries)}

WORKSTREAM SUMMARIES:
{workstream_info}

REQUIREMENTS:
1. Provide executive-level insights suitable for leadership review
2. Synthesize cross-workstream patterns and themes
3. Assess overall project health and trajectory
4. Identify strategic risks and opportunities
5. Highlight resource utilization and allocation
6. Recommend decisions needed from leadership
7. Set clear priorities for next period
8. Include quantitative success metrics

Focus on strategic intelligence that enables informed decision-making at the project level.
Synthesize information across workstreams to identify broader patterns and implications.
"""
        
        return prompt
    
    def _create_period_label(self, start_date: date, end_date: date) -> str:
        """Create human-readable period label."""
        if (end_date - start_date).days <= 7:
            week_num = start_date.isocalendar()[1]
            return f"Week {week_num}, {start_date.year}"
        else:
            return f"{start_date.strftime('%b %d')} - {end_date.strftime('%b %d, %Y')}"
    
    def _calculate_report_confidence(self, result: WorkstreamSummaryOutput, analyses: List[SessionAnalysis]) -> float:
        """Calculate confidence score for workstream report."""
        factors = []
        
        # Content quality
        if len(result.executive_summary) > 100:
            factors.append(0.3)
        if len(result.key_accomplishments) > 0:
            factors.append(0.2)
        if len(result.next_period_priorities) > 0:
            factors.append(0.2)
        
        # Data quality
        if len(analyses) > 3:
            factors.append(0.2)
        
        # Average confidence from source analyses
        if analyses:
            avg_analysis_confidence = sum(a.confidence_score for a in analyses) / len(analyses)
            factors.append(avg_analysis_confidence * 0.1)
        
        return min(1.0, sum(factors))
    
    def _calculate_project_report_confidence(self, result: ProjectStatusOutput, summaries: List[Dict]) -> float:
        """Calculate confidence score for project report."""
        factors = []
        
        # Content quality
        if len(result.executive_summary) > 150:
            factors.append(0.3)
        if len(result.key_achievements) > 0:
            factors.append(0.2)
        if result.project_health in ['excellent', 'good', 'fair']:
            factors.append(0.2)
        
        # Data completeness
        if len(summaries) > 1:
            factors.append(0.2)
        
        # Average confidence from workstream summaries
        if summaries:
            avg_summary_confidence = sum(ws['summary'].confidence_score for ws in summaries) / len(summaries)
            factors.append(avg_summary_confidence * 0.1)
        
        return min(1.0, sum(factors))
    
    def _format_detailed_workstream_report(self, result: WorkstreamSummaryOutput) -> str:
        """Format detailed workstream report in markdown."""
        return f"""# Workstream Summary

## Executive Summary
{result.executive_summary}

## Key Accomplishments
{self._format_list_section(result.key_accomplishments)}

## Current Focus
{result.current_focus}

## Technical Decisions
{self._format_list_section(result.technical_decisions)}

## Blockers & Challenges
{self._format_list_section(result.blockers_challenges)}

## Next Period Priorities
{self._format_simple_list(result.next_period_priorities)}

## Momentum Assessment
**Status:** {result.momentum_assessment}
"""
    
    def _format_detailed_project_report(self, result: ProjectStatusOutput) -> str:
        """Format detailed project report in markdown."""
        return f"""# Project Status Report

## Executive Summary
{result.executive_summary}

## Project Health: {result.project_health.upper()}

## Progress Overview
{result.progress_overview}

## Key Achievements
{self._format_list_section(result.key_achievements)}

## Strategic Insights
{self._format_simple_list(result.strategic_insights)}

## Risks & Concerns
{self._format_list_section(result.risks_concerns)}

## Decisions Needed
{self._format_list_section(result.decisions_needed)}

## Next Period Focus
{self._format_simple_list(result.next_period_focus)}

## Resource Utilization
{json.dumps(result.resource_utilization, indent=2)}
"""
    
    def _format_list_section(self, items: List[Dict[str, str]]) -> str:
        """Format list of dict items for markdown."""
        if not items:
            return "_No items_"
        
        formatted = ""
        for item in items:
            if isinstance(item, dict):
                title = item.get('title', item.get('name', 'Item'))
                description = item.get('description', item.get('detail', ''))
                formatted += f"- **{title}**: {description}\n"
            else:
                formatted += f"- {str(item)}\n"
        
        return formatted
    
    def _format_simple_list(self, items: List[str]) -> str:
        """Format simple list for markdown."""
        if not items:
            return "_No items_"
        
        return "\n".join(f"- {item}" for item in items)
    
    def _calculate_workstream_contributions(self, summaries: List[Dict]) -> Dict[str, Any]:
        """Calculate workstream contributions for project rollup."""
        contributions = {}
        
        for ws in summaries:
            summary = ws['summary']
            contributions[ws['workstream_id']] = {
                'name': ws['workstream_name'],
                'hours': summary.source_data_hours,
                'sessions': summary.source_session_count,
                'accomplishments': len(summary.accomplishments),
                'confidence': summary.confidence_score
            }
        
        return contributions
    
    async def _create_minimal_workstream_report(self, workstream_id: str, start_date: date, end_date: date) -> ProjectReportResponse:
        """Create minimal report for workstream with no activity."""
        context = self._get_project_context(workstream_id)
        period_label = self._create_period_label(start_date, end_date)
        
        report_data = {
            'report_type': 'workstream_summary',
            'period_start': start_date,
            'period_end': end_date,
            'period_label': period_label,
            'executive_summary': f"No activity recorded for {context['name']} during {period_label}.",
            'detailed_report': f"# {context['name']} Summary\n\nNo work sessions were recorded for this workstream during the reporting period.",
            'metrics_snapshot': {'total_sessions': 0, 'total_hours': 0.0},
            'accomplishments': [],
            'blockers': [],
            'decisions_required': [],
            'next_period_priorities': [],
            'model_version': self.DEFAULT_MODEL,
            'confidence_score': 1.0,  # High confidence in "no activity"
            'data_completeness': 1.0,
            'generation_context': {'no_activity': True},
            'source_session_count': 0,
            'source_data_hours': 0.0
        }
        
        report_id = self.db.create_project_report(workstream_id, report_data)
        stored_report = self.db.get_project_reports(workstream_id, "workstream_summary", start_date, end_date)[0]
        
        return self._convert_report_to_response(stored_report)
    
    def _convert_report_to_response(self, report: ProjectReport) -> ProjectReportResponse:
        """Convert database ProjectReport to API response."""
        
        # Parse JSON fields safely
        def safe_parse_json(json_str: Optional[str], default: Any = None):
            if not json_str:
                return default
            try:
                return json.loads(json_str)
            except json.JSONDecodeError:
                return default or {}
        
        metrics_data = safe_parse_json(report.metrics_snapshot, {})
        metrics = ReportMetrics(
            total_sessions=metrics_data.get('total_sessions', 0),
            total_hours=metrics_data.get('total_hours', 0.0),
            productivity_avg=metrics_data.get('productivity_avg'),
            focus_avg=metrics_data.get('focus_avg'),
            active_days=metrics_data.get('active_days', 0)
        )
        
        return ProjectReportResponse(
            id=report.id,
            project_id=report.project_id,
            parent_project_id=report.parent_project_id,
            report_type=ReportType(report.report_type),
            period_start=report.period_start,
            period_end=report.period_end,
            period_label=report.period_label,
            executive_summary=report.executive_summary,
            detailed_report=report.detailed_report,
            metrics_snapshot=metrics,
            accomplishments=safe_parse_json(report.accomplishments, []),
            blockers=safe_parse_json(report.blockers, []),
            decisions_required=safe_parse_json(report.decisions_required, []),
            next_period_priorities=safe_parse_json(report.next_period_priorities, []),
            workstream_contributions=safe_parse_json(report.workstream_contributions),
            rollup_metrics=safe_parse_json(report.rollup_metrics),
            model_version=report.model_version,
            confidence_score=report.confidence_score,
            data_completeness=report.data_completeness,
            source_session_count=report.source_session_count,
            source_data_hours=report.source_data_hours,
            is_draft=report.is_draft,
            is_stale=report.is_stale,
            view_count=report.view_count,
            user_feedback_score=report.user_feedback_score,
            generated_at=report.generated_at,
            published_at=report.published_at
        )