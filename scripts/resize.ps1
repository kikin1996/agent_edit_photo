param([string[]]$Dirs, [int]$Max = 3400, [long]$Quality = 95)
Add-Type -AssemblyName System.Drawing
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $Quality
foreach ($d in $Dirs) {
  Get-ChildItem -LiteralPath $d -File | Where-Object { $_.Extension -match '^\.jpe?g$' } | ForEach-Object {
    $f = $_.FullName
    $src = [System.Drawing.Image]::FromFile($f)
    $w = $src.Width; $h = $src.Height; $long = [Math]::Max($w, $h)
    if ($long -le $Max) { "SKIP {0}x{1} {2}" -f $w, $h, $_.Name; $src.Dispose(); return }
    $s = $Max / $long; $nw = [int][Math]::Round($w * $s); $nh = [int][Math]::Round($h * $s)
    $bmp = New-Object System.Drawing.Bitmap $nw, $nh
    $bmp.SetResolution($src.HorizontalResolution, $src.VerticalResolution)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $ia = New-Object System.Drawing.Imaging.ImageAttributes
    $ia.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $nw, $nh), 0, 0, $w, $h, [System.Drawing.GraphicsUnit]::Pixel, $ia)
    # keep EXIF, but drop embedded thumbnail + old pixel dimensions tags
    foreach ($pi in $src.PropertyItems) {
      if (@(0x501B, 0x5090, 0x5091, 0x0201, 0x0202, 0xA002, 0xA003) -contains $pi.Id) { continue }
      try { $bmp.SetPropertyItem($pi) } catch {}
    }
    $g.Dispose(); $ia.Dispose(); $src.Dispose()
    $tmp = "$f.tmp_resize"
    $bmp.Save($tmp, $enc, $ep); $bmp.Dispose()
    Move-Item -LiteralPath $tmp -Destination $f -Force
    "OK   {0}x{1} -> {2}x{3} {4}" -f $w, $h, $nw, $nh, $_.Name
  }
}
