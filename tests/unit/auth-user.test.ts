import { describe, it, expect } from 'vitest'
import { getCurrentUser, requireAuth } from '@/lib/auth/user'
import { COOKIE_NAME, cookieOptions } from '@/lib/auth/legacy'
import * as fs from 'fs'
import * as path from 'path'

describe('auth/user exports', () => {
  it('exports auth helpers', () => {
    expect(typeof getCurrentUser).toBe('function')
    expect(typeof requireAuth).toBe('function')
  })
})

describe('auth/legacy exports', () => {
  it('exports legacy cookie constants', () => {
    expect(COOKIE_NAME).toBe('pf_user_id')
    expect(typeof cookieOptions()).toBe('object')
  })
})

describe('auth import consistency', () => {
  it('does not import from the removed dev-user compatibility shim', () => {
    const repoRoot = path.join(__dirname, '..', '..')
    const sourceDirs = ['app', 'lib', 'components', 'tests']
    const offenders: string[] = []

    function scan(dir: string): void {
      const entries = fs.readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          scan(fullPath)
        } else if (entry.isFile() && (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx'))) {
          const content = fs.readFileSync(fullPath, 'utf8')
          const importPattern = /(import|from)\s+['"](@\/lib\/auth\/dev-user|\.\.\/.*lib\/auth\/dev-user)['"]/g
          if (importPattern.test(content)) {
            offenders.push(path.relative(repoRoot, fullPath))
          }
        }
      }
    }

    for (const dir of sourceDirs) {
      scan(path.join(repoRoot, dir))
    }

    expect(offenders).toEqual([])
  })
})
