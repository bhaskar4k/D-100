@echo off
rem =============================================================================
rem  Patch builder for the background-worker server (src\job.server.ts).
rem
rem  Produces a single self-contained, minified JS file under
rem    patch-builder\output\job\index.js
rem  plus a thin package.json and a README, all copied from the per-service
rem  template folder. Nothing from src\ is shipped.
rem
rem  Pipeline:
rem    1. npm install if needed (pulls @vercel/ncc and the rest of deps).
rem    2. tsc, so ncc never has to run TypeScript loader (which is incompatible
rem       with TypeScript 7.x as of this writing).
rem    3. ncc bundles dist\job.server.js into one minified index.js.
rem    4. Copy per-service package.json + README from templates\job\ into the
rem       output folder.
rem
rem  Build-machine prerequisite: Node.js 20+.
rem =============================================================================

setlocal EnableExtensions EnableDelayedExpansion

set "SCRIPT_DIR=%~dp0"
set "ROOT=%SCRIPT_DIR%.."
set "OUT=%SCRIPT_DIR%output\job"
set "COMPILED=%ROOT%\dist\job.server.js"
set "TEMPLATE=%SCRIPT_DIR%templates\job"
set "NCC_BIN=%ROOT%\node_modules\.bin\ncc.cmd"
set "TSC_BIN=%ROOT%\node_modules\.bin\tsc.cmd"

echo =============================================================================
echo  Building Job patch
echo    src   : %ROOT%\src\job.server.ts
echo    out   : %OUT%
echo =============================================================================

echo.
echo [1/5] Ensuring devDependencies are installed...
if not exist "%NCC_BIN%" (
    echo       node_modules\.bin\ncc not found. Running `npm install`...
    pushd "%ROOT%"
    call npm install
    set "NPM_RC=!ERRORLEVEL!"
    popd
    if not "!NPM_RC!"=="0" (
        echo.
        echo npm install FAILED. Exit code: !NPM_RC!
        pause
        exit /b !NPM_RC!
    )
)
if not exist "%NCC_BIN%" (
    echo @vercel/ncc is still missing after `npm install`. Is it in devDependencies?
    pause
    exit /b 1
)
if not exist "%TSC_BIN%" (
    echo TypeScript compiler is still missing after `npm install`. Is it in devDependencies?
    pause
    exit /b 1
)

echo.
echo [2/5] Cleaning previous output...
if exist "%OUT%" rmdir /s /q "%OUT%"
mkdir "%OUT%" 2>nul

echo.
echo [3/5] Compiling TypeScript to dist\...
pushd "%ROOT%"
call "%TSC_BIN%"
set "TSC_RC=!ERRORLEVEL!"
popd
if not "!TSC_RC!"=="0" (
    echo.
    echo tsc FAILED. Exit code: !TSC_RC!
    pause
    exit /b !TSC_RC!
)
if not exist "%COMPILED%" (
    echo.
    echo tsc did not produce %COMPILED%. Aborting.
    pause
    exit /b 1
)

echo.
echo [4/5] Bundling %COMPILED% with ncc...
pushd "%ROOT%"
call "%NCC_BIN%" build "%COMPILED%" -o "%OUT%" --minify --no-cache --external @node-rs/xxhash
set "RC=!ERRORLEVEL!"
popd
if not "!RC!"=="0" (
    echo.
    echo BUILD FAILED during ncc step. Exit code: !RC!
    pause
    exit /b !RC!
)
if not exist "%OUT%\index.js" (
    echo.
    echo BUILD FAILED. ncc exited 0 but %OUT%\index.js was not produced.
    pause
    exit /b 1
)

echo.
echo [5/5] Copying package.json and README from template...
copy /y "%TEMPLATE%\package.json" "%OUT%\package.json" >nul
copy /y "%TEMPLATE%\README.txt"   "%OUT%\README.txt"   >nul

echo.
echo =============================================================================
echo  DONE. Shippable patch: %OUT%
echo  Contents:
dir /b "%OUT%"
echo =============================================================================

echo.
pause
endlocal
