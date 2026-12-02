# ============================================================
# Linux Import Path Checker for Node.js / JavaScript Projects
# Detects missing relative imports and path casing mismatches.
# This script does NOT modify any files.
# ============================================================

$Root = [IO.Path]::GetFullPath((Get-Location).Path).TrimEnd(
    [IO.Path]::DirectorySeparatorChar,
    [IO.Path]::AltDirectorySeparatorChar
)

$SkipDirs = @(
    "node_modules",
    ".git",
    "dist",
    "build",
    "coverage"
)

$SourceExtensions = @(
    ".js",
    ".mjs",
    ".cjs",
    ".jsx",
    ".ts",
    ".tsx"
)

$ResolveExtensions = @(
    ".js",
    ".mjs",
    ".cjs",
    ".json",
    ".jsx",
    ".ts",
    ".tsx"
)

function Get-DisplayPath {
    param([string]$Path)

    $FullPath = [IO.Path]::GetFullPath($Path)
    $RootPrefix = $Root + [IO.Path]::DirectorySeparatorChar

    if ($FullPath.StartsWith($RootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
        return $FullPath.Substring($RootPrefix.Length)
    }

    return $FullPath
}

function Resolve-CaseAwareFile {
    param([string]$Path)

    $FullPath = [IO.Path]::GetFullPath($Path)
    $PathRoot = [IO.Path]::GetPathRoot($FullPath)
    $CurrentPath = $PathRoot
    $CaseMismatch = $false
    $Segments = @(
        $FullPath.Substring($PathRoot.Length) -split '[\\/]' |
            Where-Object { -not [string]::IsNullOrEmpty($_) }
    )

    foreach ($Segment in $Segments) {
        $Children = @(
            Get-ChildItem -LiteralPath $CurrentPath -Force -ErrorAction SilentlyContinue
        )
        $Entry = $Children |
            Where-Object { $_.Name -ceq $Segment } |
            Select-Object -First 1

        if (-not $Entry) {
            $Entry = $Children |
                Where-Object { $_.Name -ieq $Segment } |
                Select-Object -First 1

            if (-not $Entry) {
                return [PSCustomObject]@{
                    Resolved     = $false
                    Path         = $FullPath
                    CaseMismatch = $CaseMismatch
                }
            }

            $CaseMismatch = $true
        }

        $CurrentPath = $Entry.FullName
    }

    return [PSCustomObject]@{
        Resolved     = [bool](Test-Path -LiteralPath $CurrentPath -PathType Leaf)
        Path         = $CurrentPath
        CaseMismatch = $CaseMismatch
    }
}

function Get-SourceFiles {
    param([string]$Directory)

    foreach ($Entry in Get-ChildItem -LiteralPath $Directory -Force -ErrorAction SilentlyContinue) {
        if ($Entry.PSIsContainer) {
            if ($SkipDirs -notcontains $Entry.Name) {
                Get-SourceFiles $Entry.FullName
            }
        } elseif ($SourceExtensions -contains $Entry.Extension) {
            $Entry
        }
    }
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host " Linux Import Path Checker" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "Project: $Root"
Write-Host ""

$SourceFiles = @(Get-SourceFiles $Root)

Write-Host "Source files found: $($SourceFiles.Count)" -ForegroundColor Gray
Write-Host "Scanning relative imports..." -ForegroundColor Gray
Write-Host ""

# Covers import/export-from, side-effect imports, dynamic imports, and require().
$ImportPattern = '(?:\b(?:import|export)\s+(?:[\s\S]*?\s+from\s*)?|\b(?:import|require)\s*\(\s*)["''](\.{1,2}/[^"'']+)["'']'
$Problems = @()

foreach ($File in $SourceFiles) {
    $Content = Get-Content -LiteralPath $File.FullName -Raw -ErrorAction SilentlyContinue

    if ([string]::IsNullOrWhiteSpace($Content)) {
        continue
    }

    foreach ($Match in [regex]::Matches($Content, $ImportPattern)) {
        $LineStart = $Content.LastIndexOf("`n", $Match.Index)
        $LinePrefix = $Content.Substring($LineStart + 1, $Match.Index - $LineStart - 1)

        if ($LinePrefix.TrimStart().StartsWith("//", [StringComparison]::Ordinal)) {
            continue
        }

        $ImportPath = $Match.Groups[1].Value
        $RelativeImport = $ImportPath.Replace(
            '/',
            [IO.Path]::DirectorySeparatorChar
        )
        $BasePath = [IO.Path]::GetFullPath(
            (Join-Path $File.DirectoryName $RelativeImport)
        )
        $Candidates = @($BasePath)

        if (-not [IO.Path]::HasExtension($BasePath)) {
            foreach ($Extension in $ResolveExtensions) {
                $Candidates += "$BasePath$Extension"
            }

            foreach ($Extension in $ResolveExtensions) {
                $Candidates += Join-Path $BasePath "index$Extension"
            }
        }

        $Resolution = $null

        foreach ($Candidate in $Candidates) {
            $CandidateResolution = Resolve-CaseAwareFile $Candidate

            if ($CandidateResolution.Resolved) {
                $Resolution = $CandidateResolution
                break
            }
        }

        if (-not $Resolution) {
            $Problems += [PSCustomObject]@{
                Type   = "MISSING IMPORT"
                File   = Get-DisplayPath $File.FullName
                Import = $ImportPath
                Actual = "File not found"
            }

            continue
        }

        if ($Resolution.CaseMismatch) {
            $Problems += [PSCustomObject]@{
                Type   = "CASE MISMATCH"
                File   = Get-DisplayPath $File.FullName
                Import = $ImportPath
                Actual = Get-DisplayPath $Resolution.Path
            }
        }
    }
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host " Scan Results" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan

if ($Problems.Count -eq 0) {
    Write-Host ""
    Write-Host "No missing relative imports or casing mismatches found." -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "Problems found: $($Problems.Count)" -ForegroundColor Yellow
    Write-Host ""

    $Problems |
        Sort-Object Type, File |
        Format-Table Type, File, Import, Actual -AutoSize -Wrap
}

Write-Host ""
Write-Host "Scan completed." -ForegroundColor Cyan
