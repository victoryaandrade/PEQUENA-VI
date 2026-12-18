# Recria os ícones originais do Escreva no Windows, sem dependências externas.
Add-Type -AssemblyName System.Drawing
$assetDirectory = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\assets'))
foreach ($assetName in @('icon.png', 'splash-icon.png', 'android-icon-foreground.png')) {
  $bitmap = New-Object System.Drawing.Bitmap(1024, 1024)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  if ($assetName -eq 'android-icon-foreground.png') { $graphics.Clear([System.Drawing.Color]::Transparent) }
  else { $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#F7F3ED')) }
  $ink = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#493630'), 18)
  $ink.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $ink.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $accent = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#B4826D'), 13)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.StartFigure()
  $path.AddBezier(300, 352, 370, 330, 440, 344, 512, 382)
  $path.AddBezier(512, 382, 584, 344, 654, 330, 724, 352)
  $path.AddLine(724, 352, 724, 666)
  $path.AddBezier(724, 666, 650, 644, 580, 660, 512, 698)
  $path.AddBezier(512, 698, 444, 660, 374, 644, 300, 666)
  $path.CloseFigure()
  $graphics.DrawPath($ink, $path)
  $graphics.DrawLine($ink, 512, 382, 512, 698)
  $graphics.DrawBezier($accent, 346, 428, 390, 420, 434, 430, 464, 448)
  $graphics.DrawBezier($accent, 346, 478, 390, 470, 434, 480, 464, 498)
  $graphics.DrawBezier($accent, 560, 448, 590, 430, 634, 420, 678, 428)
  $graphics.DrawBezier($accent, 560, 498, 590, 480, 634, 470, 678, 478)
  $bitmap.Save((Join-Path $assetDirectory $assetName), [System.Drawing.Imaging.ImageFormat]::Png)
  $path.Dispose()
  $accent.Dispose()
  $ink.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}
