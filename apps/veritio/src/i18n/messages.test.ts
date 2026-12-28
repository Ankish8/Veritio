import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type SupportedLocale } from './config'

type Messages = { [name: string]: string | Messages }

function textsOf(messages: Messages, path = ''): [string, string][] {
  return Object.entries(messages).flatMap(([name, value]) =>
    typeof value === 'string' ? [[path + name, value] as [string, string]] : textsOf(value, `${path}${name}.`)
  )
}

function readTexts(locale: SupportedLocale): Map<string, string> {
  return new Map(textsOf(JSON.parse(readFileSync(resolve(process.cwd(), `src/i18n/messages/${locale}.json`), 'utf8'))))
}

const placeholdersIn = (text: string) => [...text.matchAll(/\{(\w+)[,}]|<(\w+)>/g)].map(([, value, tag]) => value ?? tag)

const english = readTexts(DEFAULT_LOCALE)

describe.each(SUPPORTED_LOCALES)('the texts in %s', (locale) => {
  const texts = readTexts(locale)

  it('has the same keys as English', () => {
    expect([...texts.keys()].sort()).toEqual([...english.keys()].sort())
  })

  it('has no empty texts', () => {
    expect([...texts].filter(([, text]) => !text.trim())).toEqual([])
  })

  it('only uses placeholders that get a value', () => {
    const unknown = [...texts].filter(([key, text]) => {
      const known = placeholdersIn(english.get(key) ?? '')
      return placeholdersIn(text).some((name) => !known.includes(name))
    })
    expect(unknown).toEqual([])
  })
})
