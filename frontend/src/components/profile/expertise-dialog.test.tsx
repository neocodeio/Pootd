import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Profile } from '@/lib/types'
import { ExpertiseDialog } from './expertise-dialog'

afterEach(cleanup)

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'id-amin',
    username: 'amin',
    display_name: 'أمين',
    bio: '',
    avatar_url: '',
    cover_image_url: '',
    website: '',
    city: '',
    github: '',
    social_links: [],
    skills: ['أمن الشبكات'],
    tools: ['Wireshark'],
    certifications: [],
    followers_count: 0,
    following_count: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderDialog(isOwn: boolean, row: Profile = profile()) {
  return render(
    <MemoryRouter>
      <ExpertiseDialog open onOpenChange={() => {}} profile={row} isOwn={isOwn} />
    </MemoryRouter>,
  )
}

describe('ExpertiseDialog', () => {
  it('opens the owner sheet with the groups and a settings shortcut', () => {
    renderDialog(true)

    expect(
      screen.getByRole('heading', { name: 'المزيد عني' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('heading', { name: 'المهارات ومجالات الخبرة' }),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'الأدوات' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /تعديل/ }).getAttribute('href')).toBe(
      '/settings',
    )
  })

  it('labels the sheet for a visitor and hides the settings shortcut', () => {
    renderDialog(false)

    expect(
      screen.getByRole('heading', { name: 'المزيد عن العضو' }),
    ).toBeTruthy()
    expect(screen.queryByRole('link', { name: /تعديل/ })).toBeNull()
  })
})
