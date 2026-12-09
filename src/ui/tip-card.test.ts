import { expect, it } from 'vitest'
import { tipSteps } from './tip-card'

it('shows menu-bar steps on Mac and Control Center steps on iPhone', () => {
  expect(tipSteps('macos', false).join(' ')).toContain('thanh menu')
  const ios = tipSteps('ios', true).join(' ')
  expect(ios).toContain('Trung tâm điều khiển')
  expect(ios).not.toContain('thanh menu')
  expect(tipSteps('ios', true)).toHaveLength(2)
  expect(tipSteps('ios', false)).toHaveLength(1)
})
