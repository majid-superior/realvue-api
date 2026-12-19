const dir = 'C:\\GH\\realvue-api\\node_modules\\.prisma\\client';
const files = [
  `${dir}\\query_engine-windows.dll.node`,
  `${dir}\\query_engine-windows.dll.node.tmp12784`,
  `${dir}\\query_engine-windows.dll.node.tmp13716`
];

files.forEach(f => {
  try {
    if (require('fs').existsSync(f)) {
      // Remove read-only flag if present
      const stat = require('fs').statSync(f);
      if ((stat.mode & 0o400) !== 0) { // read-only
        require('fs').chmodSync(f, 0o666);
      }
      require('fs').unlinkSync(f);
      console.log(`Removed: ${f}`);
    } else {
      console.log(`Not found: ${f}`);
    }
  } catch (e) {
    console.error(`Error removing ${f}:`, e.message);
  }
});
console.log('Cleanup complete.');