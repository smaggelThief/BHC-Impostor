import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App flow', () => {
  it('moves from setup into pass-and-play after start', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(
      screen.getByRole('heading', { name: /bhc impostor|circus of deceit|dominion of the basilisk/i }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /start game/i }))
    await waitFor(() => {
      expect(screen.getByText(/pass the phone to/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /reveal my role/i })).toBeInTheDocument()
  })

  it('reaches big reveal from the public dashboard', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /start game/i }))
    await waitFor(() => {
      expect(screen.getByText(/pass the phone to/i)).toBeInTheDocument()
    })
    for (let i = 0; i < 6; i++) {
      await user.click(screen.getByRole('button', { name: /reveal my role/i }))
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /hide & pass/i })).toBeInTheDocument()
      })
      await user.click(screen.getByRole('button', { name: /hide & pass/i }))
      if (i < 5) {
        await waitFor(() => {
          expect(screen.getByRole('button', { name: /reveal my role/i })).toBeInTheDocument()
        })
      }
    }
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /public dashboard/i })).toBeInTheDocument()
    })
    await user.click(screen.getByRole('button', { name: /big reveal/i }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /big reveal/i })).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /^new game$/i })).toBeInTheDocument()
  })
})
