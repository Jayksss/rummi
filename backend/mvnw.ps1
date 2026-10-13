param([Parameter(ValueFromRemainingArguments=$true)][string[]]$MavenArgs)
$ErrorActionPreference = 'Stop'
$toolsDirectory = Join-Path (Split-Path $PSScriptRoot -Parent) '.tools'
$version = '3.9.11'
$mavenDirectory = Join-Path $toolsDirectory "apache-maven-$version"
if (-not (Test-Path (Join-Path $mavenDirectory 'bin\mvn.cmd'))) {
    New-Item -ItemType Directory -Force $toolsDirectory | Out-Null
    $archive = Join-Path $toolsDirectory 'maven.zip'
    $url = "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/$version/apache-maven-$version-bin.zip"
    Invoke-WebRequest $url -OutFile $archive
    $expected = (Invoke-RestMethod "$url.sha512").ToString().Trim().Split(' ')[0]
    if ((Get-FileHash $archive -Algorithm SHA512).Hash -ne $expected) { throw 'Maven checksum mismatch' }
    Expand-Archive -LiteralPath $archive -DestinationPath $toolsDirectory -Force
}
& (Join-Path $mavenDirectory 'bin\mvn.cmd') "-Dmaven.repo.local=$toolsDirectory\repository" @MavenArgs
exit $LASTEXITCODE
