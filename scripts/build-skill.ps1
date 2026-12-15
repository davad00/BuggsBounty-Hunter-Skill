# Build the standalone review skill without sweeping in local data, drafts or nested skills.
[CmdletBinding()]
param([string]$Destination = (Join-Path $PSScriptRoot '../dist/buggsbounty-hunter-skill.zip'))

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$root = Split-Path -Parent $PSScriptRoot
$name = 'buggsbounty-hunter-skill'
$files = @(
    'SKILL.md', 'LICENSE', 'packaging/README.md', 'agents/openai.yaml',
    'templates/finding.yaml', 'templates/REPORT.md', 'templates/approval.yaml', 'templates/delivery.yaml',
    'benchmark/workflow.mjs',
    'examples/export/record.yaml', 'examples/export/counts.txt', 'examples/export/REPORT.md',
    'references/capabilities.md', 'references/explanation-gate.md', 'references/finding-layout.md',
    'references/review-decisions.md', 'references/session-profile.yaml', 'references/state-model.md',
    'references/submission.md', 'references/workflow.md', 'references/inspection.md',
    'references/attack-vector-discovery.md', 'references/attack-vector-sources.md', 'references/response-format.md',
    'references/attack-vectors.md', 'references/attack-vectors.json',
    'scripts/check-roots.mjs', 'scripts/check-submission.mjs', 'scripts/evidence.mjs', 'scripts/finding.mjs',
    'scripts/vectors.mjs', 'scripts/build-vector-catalog.mjs', 'scripts/check-response.mjs',
    'scripts/lint-finding.mjs', 'scripts/migrate-finding.mjs', 'scripts/review.mjs', 'scripts/scan-secrets.mjs',
    'scripts/session.mjs', 'scripts/lib/claims.mjs', 'scripts/lib/cvss.mjs', 'scripts/lib/enums.mjs',
    'scripts/lib/package.mjs', 'scripts/lib/util.mjs', 'scripts/lib/yaml-lite.mjs',
    'scripts/lib/inspect.mjs', 'scripts/lib/vector-catalog.mjs', 'scripts/lib/response.mjs',
    'scripts/lib/vector-taxonomy/index.mjs', 'scripts/lib/vector-taxonomy/_helpers.mjs',
    'scripts/lib/vector-taxonomy/sources.mjs', 'scripts/lib/vector-taxonomy/access.mjs',
    'scripts/lib/vector-taxonomy/injection.mjs', 'scripts/lib/vector-taxonomy/protocol.mjs',
    'scripts/lib/vector-taxonomy/platform.mjs', 'scripts/lib/vector-taxonomy/emerging.mjs', 'scripts/lib/first/cvss40.mjs', 'scripts/lib/first/LICENSE',
    'scripts/lib/semantic.mjs', 'scripts/semantic.py', 'scripts/setup-semantic.mjs',
    'review-desk/index.html', 'review-desk/reviewer.html',
    'review-desk/desk/mark.svg', 'review-desk/desk/style.css',
    'review-desk/desk/app.js', 'review-desk/desk/ui.js',
    'review-desk/desk/example.js', 'review-desk/desk/reviewer.js',
    'review-desk/buggsbounty-review/scripts/core.js',
    'review-desk/buggsbounty-review/scripts/review.cjs',
    'review-desk/buggsbounty-review/references/commands.md',
    'review-desk/buggsbounty-review/references/format.md'
)
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if ([IO.Path]::GetExtension($output) -ne '.zip') { throw 'Choose a .zip destination.' }
[void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($output))
$temp = $output + '.' + [Guid]::NewGuid().ToString('N') + '.tmp'
try {
    $stream = [IO.File]::Open($temp, [IO.FileMode]::CreateNew)
    try {
        $archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create, $true)
        try {
            foreach ($file in $files) {
                $src = $root
                foreach ($part in $file.Split('/')) {
                    $src = Join-Path $src $part
                    if ([IO.File]::GetAttributes($src) -band [IO.FileAttributes]::ReparsePoint) {
                        throw "Refusing linked release input: $file"
                    }
                }
                $relative = $file -replace '^packaging/', ''
                $entry = $archive.CreateEntry("$name/$relative")
                $entry.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
                $bytes = [IO.File]::ReadAllBytes($src)
                $target = $entry.Open()
                try { $target.Write($bytes, 0, $bytes.Length) } finally { $target.Dispose() }
            }
        } finally { $archive.Dispose() }
    } finally { $stream.Dispose() }
    Move-Item -LiteralPath $temp -Destination $output -Force
    Write-Output "Created $output ($($files.Count) files)"
    Write-Output "SHA-256: $((Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash)"
} finally {
    if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
}
