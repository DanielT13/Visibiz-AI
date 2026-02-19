/**
 * Unit Tests for Campaign Service
 * 
 * Tests the core campaign management functions.
 */

import {
  normalizeDeliveryStatus,
  shouldApplyStatusTransition,
  buildCampaignMessageStatusUpdate,
} from '@/lib/campaigns'

describe('Campaign Service', () => {
  describe('normalizeDeliveryStatus', () => {
    it('should normalize valid status strings to lowercase', () => {
      expect(normalizeDeliveryStatus('PENDING')).toBe('pending')
      expect(normalizeDeliveryStatus('Sent')).toBe('sent')
      expect(normalizeDeliveryStatus('DELIVERED')).toBe('delivered')
      expect(normalizeDeliveryStatus('Read')).toBe('read')
      expect(normalizeDeliveryStatus('FAILED')).toBe('failed')
    })

    it('should return null for invalid status strings', () => {
      expect(normalizeDeliveryStatus('invalid')).toBeNull()
      expect(normalizeDeliveryStatus('')).toBeNull()
      expect(normalizeDeliveryStatus('unknown')).toBeNull()
    })
  })

  describe('shouldApplyStatusTransition', () => {
    it('should allow upgrading from pending to sent', () => {
      expect(shouldApplyStatusTransition('pending', 'sent')).toBe(true)
    })

    it('should allow upgrading from sent to delivered', () => {
      expect(shouldApplyStatusTransition('sent', 'delivered')).toBe(true)
    })

    it('should allow upgrading from delivered to read', () => {
      expect(shouldApplyStatusTransition('delivered', 'read')).toBe(true)
    })

    it('should prevent downgrading from read to delivered', () => {
      expect(shouldApplyStatusTransition('read', 'delivered')).toBe(false)
    })

    it('should prevent downgrading from read to sent', () => {
      expect(shouldApplyStatusTransition('read', 'sent')).toBe(false)
    })

    it('should prevent downgrading from delivered to sent', () => {
      expect(shouldApplyStatusTransition('delivered', 'sent')).toBe(false)
    })

    it('should allow recovery from failed to sent', () => {
      expect(shouldApplyStatusTransition('failed', 'sent')).toBe(true)
    })

    it('should allow recovery from failed to delivered', () => {
      expect(shouldApplyStatusTransition('failed', 'delivered')).toBe(true)
    })

    it('should allow recovery from failed to read', () => {
      expect(shouldApplyStatusTransition('failed', 'read')).toBe(true)
    })

    it('should allow transition to failed from any non-read state', () => {
      expect(shouldApplyStatusTransition('pending', 'failed')).toBe(true)
      expect(shouldApplyStatusTransition('sent', 'failed')).toBe(true)
      expect(shouldApplyStatusTransition('delivered', 'failed')).toBe(true)
      expect(shouldApplyStatusTransition('read', 'failed')).toBe(false)
    })

    it('should return false for same status', () => {
      expect(shouldApplyStatusTransition('pending', 'pending')).toBe(false)
      expect(shouldApplyStatusTransition('sent', 'sent')).toBe(false)
      expect(shouldApplyStatusTransition('delivered', 'delivered')).toBe(false)
      expect(shouldApplyStatusTransition('read', 'read')).toBe(false)
      expect(shouldApplyStatusTransition('failed', 'failed')).toBe(false)
    })
  })

  describe('buildCampaignMessageStatusUpdate', () => {
    const testTimestamp = '2026-02-18T12:00:00.000Z'

    it('should set status and sent_at for sent status', () => {
      const result = buildCampaignMessageStatusUpdate('sent', testTimestamp)
      expect(result).toEqual({
        status: 'sent',
        sent_at: testTimestamp,
      })
    })

    it('should set status and delivered_at for delivered status', () => {
      const result = buildCampaignMessageStatusUpdate('delivered', testTimestamp)
      expect(result).toEqual({
        status: 'delivered',
        delivered_at: testTimestamp,
      })
    })

    it('should set status and read_at for read status', () => {
      const result = buildCampaignMessageStatusUpdate('read', testTimestamp)
      expect(result).toEqual({
        status: 'read',
        read_at: testTimestamp,
      })
    })

    it('should set status and failed_at for failed status', () => {
      const result = buildCampaignMessageStatusUpdate('failed', testTimestamp)
      expect(result).toEqual({
        status: 'failed',
        failed_at: testTimestamp,
      })
    })

    it('should only set status for pending status', () => {
      const result = buildCampaignMessageStatusUpdate('pending', testTimestamp)
      expect(result).toEqual({
        status: 'pending',
      })
    })
  })
})
