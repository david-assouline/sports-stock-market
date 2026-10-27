import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

// Execute the real service, replacing only external boundaries. A missing mock
// fails immediately instead of accidentally contacting a hosted service.
export function loadService(relativePath, imports = {}, globals = {}) {
  const source = readFileSync(
    new URL(`../../../${relativePath}`, import.meta.url),
    'utf8'
  )
  const exports = {}
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    {
      exports,
      Error,
      console: { error() {}, log() {}, warn() {} },
      process: { env: {} },
      require(name) {
        if (!Object.hasOwn(imports, name))
          throw new Error(`Unmocked import: ${name}`)
        return imports[name]
      },
      ...globals,
    }
  )
  return exports
}
