# Safe Pull + Named Stash + Restore + Conflict Report
# Run from anywhere inside the Git repository.
# Stashes tracked/untracked changes, displays the exact stash and timestamp,
# pulls the configured upstream branch after Y confirmation, restores the
# newly-created stash, and reports unresolved conflicts.

$ErrorActionPreference = "Stop"

function Invoke-Git {
    param(
        [Parameter(Mandatory = $true)][string[]]$GitArgs,
        [switch]$AllowFailure
    )
    & git @GitArgs
    $code = $LASTEXITCODE
    if ($code -ne 0 -and -not $AllowFailure) {
        throw "Git command failed (exit $code): git $($GitArgs -join ' ')"
    }
    return $code
}

function Get-GitText {
    param([Parameter(Mandatory = $true)][string[]]$GitArgs)
    $result = & git @GitArgs 2>$null
    if ($LASTEXITCODE -ne 0) { return $null }
    return ($result | Out-String).Trim()
}

try {
    Write-Host "`n========== SAFE GIT PULL ==========" -ForegroundColor Cyan

    $repoRoot = Get-GitText @("rev-parse", "--show-toplevel")
    if (-not $repoRoot) { throw "This folder is not inside a Git repository." }
    Set-Location $repoRoot

    $branch = Get-GitText @("branch", "--show-current")
    if (-not $branch) { throw "Could not identify the current branch (detached HEAD?)." }

    $upstream = Get-GitText @("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}")
    if (-not $upstream) { throw "Branch '$branch' has no configured upstream." }

    $remoteName = Get-GitText @("config", "--get", "branch.$branch.remote")
    $mergeRef = Get-GitText @("config", "--get", "branch.$branch.merge")
    if (-not $remoteName -or -not $mergeRef -or $remoteName -eq ".") {
        throw "Could not resolve a normal remote upstream for '$branch'."
    }
    $remoteBranch = $mergeRef -replace '^refs/heads/', ''

    $gitDir = Get-GitText @("rev-parse", "--git-dir")
    $gitDirFull = if ([System.IO.Path]::IsPathRooted($gitDir)) { $gitDir } else { Join-Path $repoRoot $gitDir }

    $unmerged = Get-GitText @("diff", "--name-only", "--diff-filter=U")
    if ($unmerged) {
        Write-Host "Existing unresolved conflicts:" -ForegroundColor Red
        Write-Host $unmerged
        throw "Resolve existing conflicts before running this script."
    }

    foreach ($marker in @("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply")) {
        if (Test-Path (Join-Path $gitDirFull $marker)) {
            throw "A Git operation is already in progress ($marker). Finish or abort it first."
        }
    }

    $runStarted = Get-Date
    $runStamp = $runStarted.ToString("yyyyMMdd_HHmmss")
    $displayTime = $runStarted.ToString("yyyy-MM-dd HH:mm:ss zzz")

    Write-Host "`n========== BEFORE PULL ==========" -ForegroundColor Cyan
    Write-Host "Repository       : $repoRoot"
    Write-Host "Current branch   : $branch" -ForegroundColor Green
    Write-Host "Tracking upstream: $upstream"
    Write-Host "Pull remote      : $remoteName"
    Write-Host "Pull branch      : $remoteBranch"
    Write-Host "Run started      : $displayTime"

    Write-Host "`nExisting stash list BEFORE this run:" -ForegroundColor Yellow
    $stashBeforeList = Get-GitText @("stash", "list")
    if ($stashBeforeList) { Write-Host $stashBeforeList }
    else { Write-Host "(No existing stashes)" -ForegroundColor Gray }

    $beforeStatus = Get-GitText @("status", "--porcelain")
    $hasLocalChanges = -not [string]::IsNullOrWhiteSpace($beforeStatus)

    if ($hasLocalChanges) {
        Write-Host "`nLocal changes detected; tracked and untracked files will be stashed." -ForegroundColor Yellow
    } else {
        Write-Host "`nWorking tree is clean; no new stash is required." -ForegroundColor Green
    }

    Write-Host "`nPlanned pull command:" -ForegroundColor Cyan
    Write-Host "git pull --no-rebase $remoteName $remoteBranch" -ForegroundColor White

    $answer = Read-Host "`nEnter Y to stash (if needed) and pull, or anything else to cancel"
    if ($answer -notmatch '^(?i)y$') {
        Write-Host "Cancelled. No stash or pull was performed." -ForegroundColor Yellow
        exit 0
    }

    $stashCreated = $false
    $createdStashHash = $null
    $stashMessage = $null

    if ($hasLocalChanges) {
        $stashMessage = "safe-pull-$branch-$runStamp"
        $stashTime = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
        $stashHashBefore = Get-GitText @("rev-parse", "-q", "--verify", "refs/stash")

        Write-Host "`n========== SAVING STASH ==========" -ForegroundColor Cyan
        Write-Host "Stash name : $stashMessage"
        Write-Host "Saved at   : $stashTime"
        Write-Host "Command    : git stash push -u -m `"$stashMessage`""

        Invoke-Git @("stash", "push", "-u", "-m", $stashMessage) | Out-Null
        $stashHashAfter = Get-GitText @("rev-parse", "-q", "--verify", "refs/stash")

        if ($stashHashAfter -and $stashHashAfter -ne $stashHashBefore) {
            $stashCreated = $true
            $createdStashHash = $stashHashAfter
            Write-Host "`nSTASH SAVED SUCCESSFULLY" -ForegroundColor Green
            Write-Host "Name : $stashMessage"
            Write-Host "Time : $stashTime"
            Write-Host "Hash : $createdStashHash"
            Write-Host "Saved stash entry:"
            Invoke-Git @("stash", "list", "-1", "--format=%gd: %gs (%ci)") | Out-Null
        } else {
            Write-Host "Git did not create a new stash (possibly nothing to save)." -ForegroundColor Gray
        }
    } else {
        Write-Host "`nNo local changes to stash." -ForegroundColor Gray
    }

    Write-Host "`n========== PULLING ==========" -ForegroundColor Cyan
    Write-Host "Source: $remoteName/$remoteBranch"
    $pullStart = Get-Date
    $pullCode = Invoke-Git @("pull", "--no-rebase", $remoteName, $remoteBranch) -AllowFailure
    $pullEnd = Get-Date
    Write-Host "Pull duration: $([math]::Round(($pullEnd - $pullStart).TotalSeconds, 2)) seconds"

    if ($pullCode -ne 0) {
        Write-Host "`nPULL FAILED. Stash has been left untouched." -ForegroundColor Red
        Write-Host "Check git status and the error above. Do not pop the stash until the pull state is understood."
        exit 1
    }
    Write-Host "`nPULL SUCCESSFUL from $remoteName/$remoteBranch." -ForegroundColor Green

    $popCode = 0
    if ($stashCreated) {
        Write-Host "`n========== RESTORING STASH ==========" -ForegroundColor Cyan
        Write-Host "Applying saved stash: $stashMessage"
        Write-Host "Stash hash          : $createdStashHash"
        $popCode = Invoke-Git @("stash", "pop", "stash@{0}") -AllowFailure
        if ($popCode -eq 0) {
            Write-Host "Stash pop completed successfully." -ForegroundColor Green
        } else {
            Write-Host "Stash pop reported a problem. The stash may still be retained." -ForegroundColor Yellow
        }
    } else {
        Write-Host "`nNo new stash to restore; skipping stash pop." -ForegroundColor Gray
    }

    Write-Host "`n========== CONFLICT CHECK ==========" -ForegroundColor Cyan
    $conflictFiles = Get-GitText @("diff", "--name-only", "--diff-filter=U")
    $unmergedIndex = Get-GitText @("ls-files", "-u")

    if ($conflictFiles -or $unmergedIndex) {
        Write-Host "`nCONFLICTS FOUND — unresolved files:" -ForegroundColor Red
        if ($conflictFiles) { Write-Host $conflictFiles }
        Write-Host "`nIssue: Git could not automatically combine overlapping changes."
        Write-Host "If pull succeeded but stash pop reported conflicts, the overlap is between your stashed local edits and incoming changes."
        Write-Host "Inspect each file, resolve the conflict, then run: git add <file>"
        Write-Host "Do not run git reset --hard, git clean, or stash pop again."
    } else {
        Write-Host "`nNO UNRESOLVED MERGE CONFLICTS FOUND." -ForegroundColor Green
        Write-Host "Modified and untracked files may still appear; those are not, by themselves, merge conflicts."
        if ($popCode -ne 0) {
            Write-Host "Note: stash pop returned a non-zero code. Review status and stash list for other issues." -ForegroundColor Yellow
        }
    }

    Write-Host "`n========== FINAL GIT STATUS ==========" -ForegroundColor Cyan
    Invoke-Git @("status") -AllowFailure | Out-Null

    Write-Host "`n========== STASH LIST AFTER RUN ==========" -ForegroundColor Cyan
    $stashAfterList = Get-GitText @("stash", "list")
    if ($stashAfterList) { Write-Host $stashAfterList }
    else { Write-Host "(No stashes remain)" -ForegroundColor Gray }

    $finished = Get-Date
    Write-Host "`nRun started : $displayTime"
    Write-Host "Run finished: $($finished.ToString('yyyy-MM-dd HH:mm:ss zzz'))"
    Write-Host "Total time  : $([math]::Round(($finished - $runStarted).TotalSeconds, 2)) seconds"
    Write-Host "`nFinished. Review the final status before committing or continuing development." -ForegroundColor Green
}
catch {
    Write-Host "`nERROR: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "No destructive reset or cleanup command was run." -ForegroundColor Yellow
    exit 1
}
