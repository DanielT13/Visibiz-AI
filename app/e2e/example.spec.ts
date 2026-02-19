/**
 * E2E Test Example
 * 
 * This is a basic example test to verify Playwright setup.
 * Replace with actual tests for your application.
 */

import { test, expect } from '@playwright/test'

test.describe('Landing Page', () => {
  test('should display the hero section', async ({ page }) => {
    await page.goto('/')
    
    // Check that the page loads
    await expect(page).toHaveTitle(/Visibiz/)
    
    // Check for main heading
    const heroHeading = page.locator('h1')
    await expect(heroHeading).toBeVisible()
  })
  
  test('should have a working waitlist form', async ({ page }) => {
    await page.goto('/')
    
    // Find email input
    const emailInput = page.locator('input[type="email"]')
    if (await emailInput.isVisible()) {
      await emailInput.fill('test@example.com')
      
      // Submit form
      const submitButton = page.locator('button[type="submit"]')
      await submitButton.click()
      
      // Wait for response (success or error)
      await page.waitForTimeout(1000)
    }
  })
})

test.describe('Authentication', () => {
  test('should display login page', async ({ page }) => {
    await page.goto('/login')
    
    // Check for login form elements
    await expect(page.locator('input[name="email"]')).toBeVisible()
    await expect(page.locator('input[name="password"]')).toBeVisible()
  })
  
  test('should display register page', async ({ page }) => {
    await page.goto('/register')
    
    // Check for register form elements
    await expect(page.locator('input[name="email"]')).toBeVisible()
  })
})

test.describe('Dashboard', () => {
  test('should redirect to login when not authenticated', async ({ page }) => {
    await page.goto('/dashboard')
    
    // Should redirect to login or show auth required
    await page.waitForURL(/\/(login|$)/, { timeout: 5000 }).catch(() => {
      // If no redirect, check for auth message
      expect(page.url()).toContain('/login')
    })
  })
})

test.describe('Mobile Responsiveness', () => {
  test('should display correctly on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    
    await page.goto('/')
    
    // Check that page is still functional
    await expect(page.locator('body')).toBeVisible()
  })
})
