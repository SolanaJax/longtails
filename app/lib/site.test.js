import { describe, expect, it } from 'vitest'
import { metadataBaseOf } from '@/app/lib/site'

describe('metadataBaseOf', () => {
  it('reads a web address', () => {
    expect(metadataBaseOf('https://pets.example.com').href).toBe('https://pets.example.com/')
    expect(metadataBaseOf('  http://localhost:3000 ').origin).toBe('http://localhost:3000')
  })

  it('is null when the setting is missing, empty or not a web address', () => {
    expect(metadataBaseOf(undefined)).toBe(null)
    expect(metadataBaseOf('')).toBe(null)
    expect(metadataBaseOf('   ')).toBe(null)
    expect(metadataBaseOf('pets.example.com')).toBe(null)
    expect(metadataBaseOf('ftp://pets.example.com')).toBe(null)
  })
})
