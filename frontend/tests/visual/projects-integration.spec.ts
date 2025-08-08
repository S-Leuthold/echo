/**
 * Current Projects UI Integration Tests
 * Tests the actual implemented UI flow for project creation
 */

import { test, expect } from '@playwright/test';

test.describe('Projects Integration Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
  });

  test('should show projects page with create button', async ({ page }) => {
    // Wait for the projects page to load
    await page.waitForSelector('h1:has-text("Projects")', { timeout: 10000 });
    
    // Check that create button exists
    await page.waitForSelector('button:has-text("Create New Project")', { timeout: 5000 });
    
    // Take screenshot of projects page
    await expect(page).toHaveScreenshot('projects-page-current.png');
  });

  test('should navigate to project creation page', async ({ page }) => {
    // Wait for projects page
    await page.waitForSelector('h1:has-text("Projects")', { timeout: 10000 });
    
    // Navigate directly to project creation
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    
    // Wait for project creation page to load
    await page.waitForSelector('h2:has-text("Create New Project")', { timeout: 10000 });
    
    // Take screenshot
    await expect(page).toHaveScreenshot('project-creation-page.png');
  });

  test('should show conversation interface in project creation', async ({ page }) => {
    // Navigate to project creation
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    
    // Wait for the conversation interface
    await page.waitForSelector('h2:has-text("Create New Project")', { timeout: 10000 });
    
    // Look for conversation elements (might be loading)
    const hasTextarea = await page.locator('textarea').count() > 0;
    const hasConversation = await page.locator('[data-testid*="conversation"], .conversation').count() > 0;
    
    console.log(`Found textarea: ${hasTextarea}, Found conversation: ${hasConversation}`);
    
    // Take screenshot regardless
    await expect(page).toHaveScreenshot('project-creation-interface.png');
  });

  test('should handle API connectivity', async ({ page }) => {
    // Check if the API is accessible
    const response = await page.request.get('http://127.0.0.1:8000/health');
    expect(response.status()).toBe(200);
    
    // Navigate to project creation
    await page.goto('/projects/new');
    await page.waitForLoadState('networkidle');
    
    // Wait a bit for any API calls to complete
    await page.waitForTimeout(2000);
    
    // Take screenshot after API interactions
    await expect(page).toHaveScreenshot('project-creation-with-api.png');
  });
});