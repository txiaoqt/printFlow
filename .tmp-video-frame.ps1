$outDir = Join-Path (Get-Location) '.tmp-video-frames'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
Add-Type -AssemblyName PresentationCore,PresentationFramework,WindowsBase
$videoPath = 'C:\Users\Christopher x Angel\Videos\Screen Recordings\Screen Recording 2026-03-27 172934.mp4'
$player = New-Object System.Windows.Media.MediaPlayer
$script:opened = $false
$player.add_MediaOpened({ $script:opened = $true })
$player.Open([Uri]$videoPath)
$deadline = (Get-Date).AddSeconds(10)
while(-not $script:opened -and (Get-Date) -lt $deadline){
  Start-Sleep -Milliseconds 200
  [System.Windows.Threading.Dispatcher]::CurrentDispatcher.Invoke([Action]{}, [System.Windows.Threading.DispatcherPriority]::Background)
}
if(-not $script:opened){ throw 'Media did not open' }
$width = [Math]::Max(1, $player.NaturalVideoWidth)
$height = [Math]::Max(1, $player.NaturalVideoHeight)
$player.Position = [TimeSpan]::FromSeconds(1)
$player.Play()
Start-Sleep -Milliseconds 500
$player.Pause()
[System.Windows.Threading.Dispatcher]::CurrentDispatcher.Invoke([Action]{}, [System.Windows.Threading.DispatcherPriority]::Background)
$visual = New-Object System.Windows.Media.DrawingVisual
$ctx = $visual.RenderOpen()
$drawing = New-Object System.Windows.Media.VideoDrawing
$drawing.Rect = New-Object System.Windows.Rect(0,0,$width,$height)
$drawing.Player = $player
$ctx.DrawDrawing($drawing)
$ctx.Close()
$bitmap = New-Object System.Windows.Media.Imaging.RenderTargetBitmap($width,$height,96,96,[System.Windows.Media.PixelFormats]::Pbgra32)
$bitmap.Render($visual)
$encoder = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
$encoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
$outPath = Join-Path $outDir 'frame1.png'
$stream = [System.IO.File]::Open($outPath, [System.IO.FileMode]::Create)
$encoder.Save($stream)
$stream.Close()
Write-Output $outPath
