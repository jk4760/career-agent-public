import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_WORKBENCH, defaultHomeFor, loadWorkbench, restorePathFor, WORKBENCH_STORAGE_KEY } from '../src/lib/workbench'

function stored(value: unknown) {
  globalThis.localStorage = { getItem: () => JSON.stringify(value), setItem: () => undefined } as Storage
}

test('默认日常工作首页为项目库，启动恢复受模块显隐约束', () => {
  assert.equal(defaultHomeFor(DEFAULT_WORKBENCH), '/materials')
  assert.equal(restorePathFor({ ...DEFAULT_WORKBENCH, lastPath: '/jobs?focus=1' }), '/jobs?focus=1')
  assert.equal(restorePathFor({ ...DEFAULT_WORKBENCH, modules: { ...DEFAULT_WORKBENCH.modules, jobs: false }, lastPath: '/jobs' }), '/materials')
  assert.equal(restorePathFor({ ...DEFAULT_WORKBENCH, startup: 'fixed', lastPath: '/jobs' }), '/materials')
})

test('设备配置损坏或全部隐藏时安全回退，保留 nextcareer 存储键', () => {
  assert.equal(WORKBENCH_STORAGE_KEY, 'nextcareer.workbench.v1')
  stored({ mode: 'personal', modules: { jobs: false, materials: false, inspirations: false, questions: false, 'ai-settings': false } })
  const settings = loadWorkbench()
  assert.equal(settings.modules.materials, true)
  assert.equal(defaultHomeFor(settings), '/materials')
})
