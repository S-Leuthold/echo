/**
 * Comprehensive E2E Tests for Conversation Flow
 * 
 * Tests the complete user journey:
 * 1. Navigate to project creation
 * 2. Interact with the conversation UI
 * 3. Send messages and receive AI responses
 * 4. Verify stage transitions (discovery → confirmation → expert coaching)
 * 5. Complete project creation
 */

import { test, expect } from '@playwright/test';

test.describe('Conversation Flow E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Set up API interception for more reliable testing
    await page.route('**/conversations', async route => {
      // Mock conversation creation
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'test-conversation-123',
          conversation_id: 'test-conversation-123',
          stage: 'discovery',
          created_at: new Date().toISOString(),
          message: "Hello! I'm here to help you create a structured project plan. Tell me about what you're planning to work on - what's the project about and what do you hope to achieve?"
        })
      });
    });

    // Navigate to projects page first
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000); // Allow any animations to complete
  });

  test('should navigate from projects page to project creation', async ({ page }) => {
    console.log('Testing navigation from projects to creation...');
    
    // Wait for projects page to fully load
    await page.waitForSelector('h1:has-text("Projects")', { timeout: 10000 });
    
    // Take initial screenshot
    await expect(page).toHaveScreenshot('01-projects-page-loaded.png');
    
    // Click on the Create New Project button (this might be a dropdown)
    const createButton = page.locator('button:has-text("Create New Project")');
    await expect(createButton).toBeVisible();
    await createButton.click();
    await page.waitForTimeout(500);
    
    // Check if there's a dropdown menu or direct navigation
    const dropdown = page.locator('[role="menu"], .dropdown-menu');
    const isDropdownVisible = await dropdown.isVisible().catch(() => false);
    
    if (isDropdownVisible) {
      console.log('Dropdown detected, looking for creation option...');
      await page.screenshot({ path: 'debug-dropdown.png' });
      
      // Look for various possible dropdown options
      const aiOption = page.locator('text="New with AI", text="AI Project", text="Create with AI"');
      const newOption = page.locator('text="New Project", text="Create New"');
      
      const hasAiOption = await aiOption.count() > 0;
      const hasNewOption = await newOption.count() > 0;
      
      if (hasAiOption) {
        await aiOption.first().click();
      } else if (hasNewOption) {
        await newOption.first().click();
      } else {
        // Try clicking outside dropdown and navigate directly
        await page.keyboard.press('Escape');
        await page.goto('/projects/new');
      }
    } else {
      // Direct navigation - might already be on the creation page
      console.log('No dropdown, checking if already navigated...');
      const currentUrl = page.url();
      if (!currentUrl.includes('/projects/new')) {
        await page.goto('/projects/new');
      }
    }
    
    // Wait for project creation page to load
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000); // Allow for component rendering
    
    // Verify we're on the project creation page
    await expect(page).toHaveURL(/\/projects\/new/);
    await expect(page.locator('h1:has-text("Create New Project")')).toBeVisible();
    
    await expect(page).toHaveScreenshot('02-project-creation-page-loaded.png');
  });

  test('should load conversation interface and handle first message', async ({ page }) => {
    console.log('Testing conversation interface loading...');
    
    // Navigate directly to project creation
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000); // Allow for all components to render
    
    // Take screenshot of initial state
    await expect(page).toHaveScreenshot('03-conversation-interface-initial.png');
    
    // Look for conversation elements - be flexible with selectors
    const conversationArea = page.locator(
      '[data-testid="conversation"], .conversation, .chat, .messages, textarea'
    ).first();
    
    // Wait for conversation interface to appear (might load async)
    await conversationArea.waitFor({ timeout: 10000 });
    
    // Look for input field
    const messageInput = page.locator('textarea, input[type="text"], [contenteditable="true"]').first();
    await expect(messageInput).toBeVisible();
    
    // Type a test message
    const testMessage = "I want to build a mobile app for fitness tracking with social features";
    await messageInput.fill(testMessage);
    
    await expect(page).toHaveScreenshot('04-message-typed.png');
    
    // Look for send button
    const sendButton = page.locator(
      'button:has-text("Send"), button[type="submit"], button:has(svg), [data-testid="send-button"]'
    ).first();
    
    await expect(sendButton).toBeVisible();
    await sendButton.click();
    
    // Wait for response
    await page.waitForTimeout(2000);
    
    await expect(page).toHaveScreenshot('05-message-sent.png');
  });

  test('should handle conversation flow with mocked responses', async ({ page }) => {
    console.log('Testing full conversation flow...');
    
    // Set up more detailed API mocking
    await page.route('**/conversations/*/message', async route => {
      const postData = await route.request().postDataJSON();
      const message = postData?.message || '';
      
      let response;
      if (message.includes('fitness') || message.includes('mobile app')) {
        response = {
          message: "Great! A fitness tracking app with social features sounds exciting. Let me help you structure this. What are the core fitness tracking features you want to include?",
          stage: "discovery",
          confidence: 0.6,
          should_transition: false
        };
      } else if (message.includes('tracking features')) {
        response = {
          message: "Perfect! Based on our conversation, I can see you want to build a comprehensive fitness app. Let me summarize what we've discussed...",
          stage: "confirmation", 
          confidence: 0.8,
          should_transition: true
        };
      } else {
        response = {
          message: "I understand. Let me provide some expert guidance on building successful fitness applications...",
          stage: "expert_coaching",
          confidence: 0.9
        };
      }
      
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(response)
      });
    });
    
    // Navigate to project creation
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    
    // Find input and send first message
    const messageInput = page.locator('textarea, input[type="text"]').first();
    await messageInput.waitFor({ timeout: 10000 });
    
    await messageInput.fill("I want to build a mobile app for fitness tracking");
    
    const sendButton = page.locator('button:has-text("Send"), button[type="submit"]').first();
    await sendButton.click();
    
    // Wait for and verify response
    await page.waitForTimeout(3000);
    await expect(page.locator('text="fitness tracking app"')).toBeVisible();
    
    await expect(page).toHaveScreenshot('06-first-response.png');
    
    // Send follow-up message
    await messageInput.fill("workout logging, progress charts, goal setting, and social features");
    await sendButton.click();
    
    await page.waitForTimeout(3000);
    await expect(page).toHaveScreenshot('07-conversation-progress.png');
    
    // Check for stage indicators if they exist
    const stageIndicator = page.locator('[data-testid="stage"], .stage, .progress');
    const hasStageIndicator = await stageIndicator.count() > 0;
    
    if (hasStageIndicator) {
      console.log('Stage indicators found');
      await expect(page).toHaveScreenshot('08-stage-indicators.png');
    }
  });

  test('should handle API errors gracefully', async ({ page }) => {
    console.log('Testing error handling...');
    
    // Mock API failures
    await page.route('**/conversations', async route => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Server error' })
      });
    });
    
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    
    // Try to interact with the interface
    const messageInput = page.locator('textarea, input').first();
    const inputExists = await messageInput.count() > 0;
    
    if (inputExists) {
      await messageInput.fill("Test message");
      
      const sendButton = page.locator('button:has-text("Send"), button[type="submit"]').first();
      if (await sendButton.count() > 0) {
        await sendButton.click();
        await page.waitForTimeout(2000);
      }
    }
    
    // Look for error states
    await expect(page).toHaveScreenshot('09-error-handling.png');
  });

  test('should be responsive and work in different viewport sizes', async ({ page }) => {
    console.log('Testing responsive behavior...');
    
    // Test desktop size
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    await expect(page).toHaveScreenshot('10-desktop-view.png');
    
    // Test tablet size
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(1000);
    await expect(page).toHaveScreenshot('11-tablet-view.png');
    
    // Test mobile size
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(1000);
    await expect(page).toHaveScreenshot('12-mobile-view.png');
  });
});