// Structural validation without a device. This is not Maestro execution.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseAllDocuments } from 'yaml'

const directory = dirname(fileURLToPath(import.meta.url))
const commands = new Set([
  'assertTrue',
  'launchApp',
  'extendedWaitUntil',
  'assertVisible',
  'assertNotVisible',
  'tapOn',
  'inputText',
  'hideKeyboard',
  'eraseText',
  'openLink',
  'stopApp',
  'takeScreenshot',
  'scrollUntilVisible',
  'runFlow',
])

function validateCommands(steps, file) {
  assert.ok(
    Array.isArray(steps) && steps.length > 0,
    `${file}: commands required`
  )
  for (const step of steps) {
    if (typeof step === 'string') {
      assert.ok(commands.has(step), `${file}: unknown command ${step}`)
      continue
    }
    assert.equal(Object.keys(step).length, 1, `${file}: one command per step`)
    const [command] = Object.keys(step)
    assert.ok(commands.has(command), `${file}: unknown command ${command}`)
    if (command === 'runFlow') {
      const flow = step.runFlow
      const reference = typeof flow === 'string' ? flow : flow.file
      if (reference)
        assert.ok(
          existsSync(join(dirname(file), reference)),
          `${file}: missing ${reference}`
        )
      if (flow.commands) validateCommands(flow.commands, file)
    }
  }
}

function visit(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? visit(join(folder, entry.name))
      : entry.name.endsWith('.yaml')
        ? [join(folder, entry.name)]
        : []
  )
}

const files = visit(directory)
for (const file of files) {
  const docs = parseAllDocuments(readFileSync(file, 'utf8'))
  assert.equal(docs.length, 2, `${file}: config and command documents required`)
  for (const doc of docs)
    assert.deepEqual(doc.errors, [], `${file}: YAML parse errors`)
  assert.equal(docs[0].toJSON().appId, 'com.sportystocks.twa')
  validateCommands(docs[1].toJSON(), file)
}

// Safety checks belong in reusable login and precede every mutating sequence.
const login = readFileSync(join(directory, 'helpers/login.yaml'), 'utf8')
assert.ok(login.indexOf('sporty-e2e') < login.indexOf('launchApp'))
assert.ok(login.includes("indexOf('appreview') === -1"))
const trade = readFileSync(join(directory, 'trade-round-trip.yaml'), 'utf8')
assert.ok(
  trade.indexOf('dedicated-account-only') <
    trade.indexOf('runFlow: helpers/login.yaml')
)
assert.ok(!trade.includes('retry:'))
console.log(
  `Validated ${files.length} native flow files: YAML, supported command names, subflows, and mutation guards. Device behavior not executed.`
)
