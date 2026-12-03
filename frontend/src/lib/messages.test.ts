import { describe, expect, it } from 'vitest'
import {
  groupMessagesByDay,
  mergeMessagePages,
  messageDayLabel,
  messagePreview,
} from './messages'
import type { Message } from './types'

function message(id: string, createdAt: string): Message {
  return {
    id,
    conversation_id: 'conv-1',
    sender_id: 'user-1',
    content: `رسالة ${id}`,
    created_at: createdAt,
  }
}

describe('messagePreview', () => {
  it('collapses newlines and repeated spaces', () => {
    expect(messagePreview('مرحبا\n\n  كيف   حالك؟')).toBe('مرحبا كيف حالك؟')
  })

  it('cuts long text on a word boundary with an ellipsis', () => {
    const preview = messagePreview(
      'هذي رسالة طويلة جدًا عن الأمن السيبراني والاختبارات والتقارير',
      24,
    )

    expect(preview.endsWith('…')).toBe(true)
    expect(preview.length).toBeLessThanOrEqual(25)
    expect(preview).not.toContain('  ')
  })

  it('keeps short text untouched', () => {
    expect(messagePreview('تمام')).toBe('تمام')
  })
})

describe('messageDayLabel', () => {
  it('labels today and yesterday', () => {
    const now = new Date(2026, 0, 4, 12)
    const today = new Date(2026, 0, 4, 9).toISOString()
    const yesterday = new Date(2026, 0, 3, 9).toISOString()

    expect(messageDayLabel(today, now)).toBe('اليوم')
    expect(messageDayLabel(yesterday, now)).toBe('أمس')
  })

  it('falls back to a date for older messages', () => {
    const now = new Date(2026, 0, 4, 12)
    const older = new Date(2025, 10, 20, 9).toISOString()
    const label = messageDayLabel(older, now)

    expect(label).not.toBe('اليوم')
    expect(label).not.toBe('أمس')
    expect(label.length).toBeGreaterThan(0)
  })
})

describe('groupMessagesByDay', () => {
  it('splits a thread into day buckets', () => {
    const now = new Date(2026, 0, 4, 12)
    const groups = groupMessagesByDay(
      [
        message('a', new Date(2026, 0, 3, 9).toISOString()),
        message('b', new Date(2026, 0, 3, 10).toISOString()),
        message('c', new Date(2026, 0, 4, 9).toISOString()),
      ],
      now,
    )

    expect(groups.map((group) => group.label)).toEqual(['أمس', 'اليوم'])
    expect(groups[0].messages.map((item) => item.id)).toEqual(['a', 'b'])
    expect(groups[1].messages.map((item) => item.id)).toEqual(['c'])
  })
})

describe('mergeMessagePages', () => {
  it('flips newest-first pages into an ascending thread', () => {
    const merged = mergeMessagePages([
      [
        message('m2', '2026-01-03T10:00:00.000Z'),
        message('m3', '2026-01-03T11:00:00.000Z'),
      ],
      [message('m1', '2026-01-03T09:00:00.000Z')],
    ])

    expect(merged.map((item) => item.id)).toEqual(['m1', 'm2', 'm3'])
  })

  it('drops duplicates at a page boundary', () => {
    const merged = mergeMessagePages([
      [
        message('m2', '2026-01-03T10:00:00.000Z'),
        message('m3', '2026-01-03T11:00:00.000Z'),
      ],
      [
        message('m1', '2026-01-03T09:00:00.000Z'),
        message('m2', '2026-01-03T10:00:00.000Z'),
      ],
    ])

    expect(merged.map((item) => item.id)).toEqual(['m1', 'm2', 'm3'])
  })
})
