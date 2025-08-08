/**
 * End-to-End Project Creation Test in Safari
 * Tests complete flow: Category Selection → Conversation → Project Creation
 */

import { test, expect } from '@playwright/test';

test.describe('End-to-End Project Creation in Safari', () => {
  test.beforeEach(async ({ page }) => {
    // Mock the complete conversation flow
    await page.route('**/conversations', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'test-conv-123',
          conversation_id: 'test-conv-123',
          stage: 'discovery',
          message: "I'll help you create a structured presentation project. What's your topic and target audience?"
        })
      });
    });

    await page.route('**/conversations/*/message', async route => {
      const postData = await route.request().postDataJSON();
      const message = postData?.message || '';
      
      let response;
      if (message.includes('SOM fractions')) {
        response = {
          message: "Great! A SOM fractions prediction presentation for December 12th. Who is your target audience - researchers, industry professionals, or students?",
          stage: "discovery",
          confidence: 0.4,
          should_transition: false
        };
      } else if (message.includes('researchers') || message.includes('audience')) {
        response = {
          message: "Perfect! Let me summarize what we've discussed: You're presenting SOM fractions prediction research to researchers at a December 12th conference. The key components will be methodology, results, and implications. Should I create this project structure?",
          stage: "confirmation", 
          confidence: 0.9,
          should_transition: true,
          extracted_data: {
            title: "SOM Fractions Prediction Conference Presentation",
            category: "presentations",
            deadline: "2024-12-12",
            audience: "researchers",
            key_components: ["methodology", "results", "implications"]
          }
        };
      } else if (message.includes('yes') || message.includes('create')) {
        response = {
          message: "Excellent! I've created your presentation project with a structured timeline leading to December 12th. Here are your key milestones and next steps.",
          stage: "expert_coaching",
          confidence: 1.0,
          project_created: true,
          project_data: {
            id: "som-presentation-2024",
            title: "SOM Fractions Prediction Conference Presentation",
            category: "presentations",
            milestones: [
              { title: "Research Organization", due: "2024-11-15", status: "pending" },
              { title: "Slide Development", due: "2024-11-30", status: "pending" },
              { title: "Practice & Refinement", due: "2024-12-10", status: "pending" },
              { title: "Conference Presentation", due: "2024-12-12", status: "pending" }
            ]
          }
        };
      } else {
        response = {
          message: "I understand. Let me help you develop this further.",
          stage: "discovery",
          confidence: 0.3
        };
      }
      
      await route.fulfill({
        status: 200,
        contentType: 'application/json', 
        body: JSON.stringify(response)
      });
    });

    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
  });

  test('complete end-to-end project creation: SOM fractions presentation', async ({ page }) => {
    console.log('🧪 Testing complete project creation flow...');
    
    // STEP 1: Open category modal
    await page.click('button:has-text("AI Project Consultant")');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    console.log('✅ Modal opened');
    
    // STEP 2: Select Presentations category
    await page.click('button:has-text("Presentations")');
    await expect(page.locator('textarea')).toBeVisible({ timeout: 10000 });
    console.log('✅ Presentations category selected, conversation loaded');
    
    // STEP 3: Start conversation about SOM fractions
    const messageInput = page.locator('textarea').first();
    const submitButton = page.locator('button[type="submit"], button:has-text("Send")').first();
    
    await messageInput.fill('I need to prepare a presentation about SOM fractions prediction for a conference on December 12th');
    await submitButton.click();
    
    // Wait for AI response
    await page.waitForTimeout(2000);
    await expect(page.locator('text*="target audience"')).toBeVisible({ timeout: 5000 });
    console.log('✅ First AI response received');
    
    // STEP 4: Provide audience details
    await messageInput.fill('The audience will be researchers in soil science and environmental modeling');
    await submitButton.click();
    
    // Wait for confirmation stage
    await page.waitForTimeout(2000);
    await expect(page.locator('text*="Should I create this project"')).toBeVisible({ timeout: 5000 });
    console.log('✅ Confirmation stage reached');
    
    // STEP 5: Confirm project creation
    await messageInput.fill('Yes, please create the project structure');
    await submitButton.click();
    
    // Wait for project creation response
    await page.waitForTimeout(3000);
    await expect(page.locator('text*="created your presentation project"')).toBeVisible({ timeout: 5000 });
    console.log('✅ Project creation confirmed');
    
    // STEP 6: Verify milestones appear
    await expect(page.locator('text*="Research Organization"')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('text*="Slide Development"')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('text*="December 12"')).toBeVisible({ timeout: 3000 });
    console.log('✅ Project milestones displayed');
    
    // STEP 7: Look for project completion UI (create project button, navigation, etc.)
    const completeButton = page.locator('button:has-text("Create Project"), button:has-text("Complete"), button:has-text("Finish")');
    if (await completeButton.count() > 0) {
      await completeButton.first().click();
      console.log('✅ Project completion button clicked');
      
      // Wait for navigation or success state
      await page.waitForTimeout(2000);
      
      // Check if we're redirected to projects list or project detail
      const currentUrl = page.url();
      if (currentUrl.includes('/projects') && !currentUrl.includes('/new')) {
        console.log('✅ Redirected to projects list');
        
        // Look for our created project
        await expect(page.locator('text*="SOM Fractions Prediction"')).toBeVisible({ timeout: 5000 });
        console.log('✅ New project appears in projects list');
      }
    }
    
    console.log('🎉 END-TO-END PROJECT CREATION TEST COMPLETED SUCCESSFULLY!');
  });

  test('should handle all 6 categories in Safari', async ({ page }) => {
    const categories = [
      'Presentations',
      'Data Analysis', 
      'Writing Projects',
      'Business Strategy',
      'Creative Projects',
      'Technical Projects'
    ];
    
    for (const category of categories) {
      // Reset to projects page
      await page.goto('/projects');
      await page.waitForLoadState('networkidle');
      
      // Open modal
      await page.click('button:has-text("AI Project Consultant")');
      await expect(page.locator('[role="dialog"]')).toBeVisible();
      
      // Select category
      await page.click(`button:has-text("${category}")`);
      
      // Verify conversation loads
      await expect(page.locator('textarea')).toBeVisible({ timeout: 5000 });
      
      // Send category-specific test message
      const testMessage = `Test message for ${category} category`;
      await page.fill('textarea', testMessage);
      await page.click('button[type="submit"], button:has-text("Send")');
      
      await page.waitForTimeout(1000);
      console.log(`✅ ${category} category tested successfully`);
      
      // Close modal for next iteration
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
  });

  test('should handle Safari-specific modal behavior', async ({ page }) => {
    // Test modal opening
    await page.click('button:has-text("AI Project Consultant")');
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();
    
    // Test Safari viewport constraints
    const modalBox = await modal.boundingBox();
    const viewport = page.viewportSize();
    
    expect(modalBox?.width).toBeLessThan((viewport?.width || 1000) * 0.95);
    expect(modalBox?.height).toBeLessThan((viewport?.height || 800) * 0.9);
    
    // Test modal close with Escape key (Safari-specific)
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
    
    // Test modal close by clicking outside
    await page.click('button:has-text("AI Project Consultant")');
    await expect(modal).toBeVisible();
    
    // Click outside modal area
    await page.click('body', { position: { x: 50, y: 50 } });
    await page.waitForTimeout(500);
    
    console.log('✅ Safari modal behavior test completed');
  });
});