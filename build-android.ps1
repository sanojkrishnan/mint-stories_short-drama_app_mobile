param([ValidateSet('Preview','Play')][string]$Mode='Preview')
$ErrorActionPreference='Stop'
$env:NODE_ENV='production'
$tools=Join-Path $env:LOCALAPPDATA 'MintStoriesBuild'
$jdk=Join-Path $tools 'jdk-17.0.21.1+2'
$previousJava=$env:JAVA_HOME
$previousPath=$env:Path
$arguments=@('--max-workers=3','--console=plain')
Push-Location $PSScriptRoot
try {
  if(Test-Path "$jdk/bin/java.exe"){
    $env:JAVA_HOME=$jdk
    $env:Path="$jdk/bin;$env:Path"
  }
  if(!(Test-Path 'android/app/build.gradle')) { throw 'Run npx expo prebuild --platform android first.' }
  if(!(Select-String -Quiet -Path android/app/build.gradle -Pattern 'mint-release.gradle')) {throw 'Missing release plugin. Run Expo prebuild first.'}
  if($Mode -eq 'Play'){
    node check-release.cjs
    if($LASTEXITCODE){throw 'Finish the Play environment configuration first.'}
    $folder=Join-Path $env:USERPROFILE '.mint-stories-signing'
    $env:MINT_UPLOAD_STORE_FILE=Join-Path $folder 'upload.p12'
    $credential=New-Object System.Management.Automation.PSCredential('upload',(Get-Content "$folder/upload.dpapi" | ConvertTo-SecureString))
    $env:MINT_UPLOAD_ALIAS='upload'
    $env:MINT_UPLOAD_STORE_PASSWORD=$credential.GetNetworkCredential().Password
    $env:MINT_UPLOAD_KEY_PASSWORD=$env:MINT_UPLOAD_STORE_PASSWORD
    $arguments+=':app:bundleRelease'
  } else {
    node prepare-preview.cjs
    if($LASTEXITCODE){throw 'Preview setup failed.'}
    $arguments+=@(':app:assembleRelease','-PmintPreview=true','-PreactNativeArchitectures=arm64-v8a')
  }
  if(Test-Path "$tools/shortPaths.gradle"){$arguments+=@('-I',"$tools/shortPaths.gradle")}
  Set-Location android
  & .\gradlew.bat @arguments
  if($LASTEXITCODE){throw 'Gradle failed.'}
} finally {
  Pop-Location
  $env:JAVA_HOME=$previousJava
  $env:Path=$previousPath
  if($Mode -eq 'Play'){
    $env:MINT_UPLOAD_STORE_PASSWORD=$null
    $env:MINT_UPLOAD_KEY_PASSWORD=$null
    $env:MINT_UPLOAD_ALIAS=$null
    $env:MINT_UPLOAD_STORE_FILE=$null
  }
}
