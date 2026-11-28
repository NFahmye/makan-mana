import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('shows the four tabs', () => {
    render(<MemoryRouter><App /></MemoryRouter>)
    for (const name of ['Today', 'Nearby', 'Search', 'Me']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
  })
})
