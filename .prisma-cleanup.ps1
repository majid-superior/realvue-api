$clientDir = "C:\GH\realvue-api\node_modules\.prisma\client"
$files = @(
  "$clientDir\query_engine-windows.dll.node",
  "$clientDir\query_engine-windows.dll.node.tmp12784",
  "$clientDir\query_engine-windows.dll.node.tmp13716"
)
foreach ($p in $files) {
  if (Test-Path -LiteralPath $p) {
    try {
      $item = Get-Item -LiteralPath $p
      if ($item.Attributes -band [System.IO.FileAttributes]::ReadOnly) {
        $item.Attributes = [System.IO.FileAttributes]::Normal
      }
      Remove-Item -LiteralPath $p -Force
      Write-Host "Removed: $p"
    } catch {
      Write-Host "FAILED to remove $p : $($_.Exception.Message)"
    }
  } else {
    Write-Host "Not found: $p"
  }
}