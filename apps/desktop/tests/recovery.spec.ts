import { describe, expect, it } from 'vitest'
import { clearRecoveryArguments, nextRecoveryArguments } from '../src/recovery.ts'

describe('desktop crash recovery arguments', () => {
  it('increments one internal counter without disturbing ordinary arguments', () => {
    expect(nextRecoveryArguments(['app.js', '--inspect'], 3))
      .toEqual(['app.js', '--inspect', '--dsh-recovery-attempt=1'])
    expect(nextRecoveryArguments(['app.js', '--dsh-recovery-attempt=1'], 3))
      .toEqual(['app.js', '--dsh-recovery-attempt=2'])
  })

  it('stops automatic relaunch at the retry budget', () => {
    expect(nextRecoveryArguments(['app.js', '--dsh-recovery-attempt=3'], 3)).toBeUndefined()
  })

  it('clears internal counters for a user-requested restart', () => {
    expect(clearRecoveryArguments(['app.js', '--dsh-recovery-attempt=3', '--safe']))
      .toEqual(['app.js', '--safe'])
  })
})
