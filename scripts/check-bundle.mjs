/**
 * Kiểm tra trang của Khách KHÔNG tải code của trang Admin. Chạy sau `next build`.
 * Với mỗi trang khách: gom mọi file JS mà trang có thể tải (kể cả chunk tải lười), rồi
 *  1. manifest không được liệt kê component nào trong components/admin,
 *  2. nội dung file không được chứa chuỗi chỉ có ở trang Admin.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const ROOT = '.next/server/app/(customer)'
const ADMIN_STRINGS = ['/reports/revenue', 'Không thể dời tới giờ này', 'Tổng quan', 'Quản lý đơn', '/working-hours']

globalThis.window = globalThis
const read = (f) => readFileSync(join('.next', f), 'utf8')
const admin = []
let failed = false

function load(file) {
  new Function(readFileSync(file, 'utf8'))()
}

for (const name of readdirSync(ROOT)) {
  load(join(ROOT, name, 'page_client-reference-manifest.js'))
  const m = globalThis.__RSC_MANIFEST[`/(customer)/${name}/page`]
  const modules = Object.keys(m.clientModules).filter((k) => k.includes('/components/admin/'))
  const first = new Set(Object.values(m.entryJSFiles).flat())

  // Lần theo các chunk được import() bên trong để kiểm tra cả phần tải lười
  const all = new Set(first)
  for (const f of all) for (const [chunk] of read(f).matchAll(/static\/chunks\/[\w.~-]+\.js/g)) all.add(chunk)
  const leaks = [...all].flatMap((f) => ADMIN_STRINGS.filter((s) => read(f).includes(s)).map((s) => `${f}: "${s}"`))

  const kb = [...first].reduce((n, f) => n + gzipSync(read(f)).length, 0) / 1024
  const ok = !modules.length && !leaks.length
  failed ||= !ok
  console.log(`${ok ? 'ĐẠT      ' : 'KHÔNG ĐẠT'} /${name.padEnd(12)} ${first.size} file tải ngay (${kb.toFixed(0)} KB gzip), ${all.size - first.size} file tải lười`)
  for (const x of [...modules, ...leaks]) console.log(`    lộ: ${x}`)
}

// Đối chứng: các chuỗi trên PHẢI có trong trang Admin, nếu không thì phép kiểm tra vô nghĩa
for (const p of ['page', 'calendar/page', 'bookings/page', 'working-hours/page']) {
  load(`.next/server/app/(admin)/admin/${p}_client-reference-manifest.js`)
  admin.push(...Object.values(globalThis.__RSC_MANIFEST[`/(admin)/admin/${p}`].entryJSFiles).flat())
}
const adminCode = [...new Set(admin)].map(read).join('')
const missing = ADMIN_STRINGS.filter((s) => !adminCode.includes(s))
if (missing.length) {
  failed = true
  console.log(`KHÔNG ĐẠT  Chuỗi đối chứng không còn trong trang Admin, cần cập nhật ADMIN_STRINGS: ${missing.join(', ')}`)
}
process.exit(failed ? 1 : 0)
