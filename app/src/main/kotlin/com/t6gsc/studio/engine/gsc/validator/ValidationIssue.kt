package com.t6gsc.studio.engine.gsc.validator

import com.t6gsc.studio.engine.gsc.parser.GscParseResult

enum class IssueSeverity {
    ERROR,
    WARNING,
    INFO
}

data class ValidationIssue(
    val fileName: String,
    val severity: IssueSeverity,
    val code: String,
    val message: String,
    val line: Int,
    val column: Int,
    val suggestion: String? = null
)

data class GscValidationReport(
    val issues: List<ValidationIssue>,
    val parseResult: GscParseResult
) {
    val errorCount: Int get() = issues.count { it.severity == IssueSeverity.ERROR }
    val warningCount: Int get() = issues.count { it.severity == IssueSeverity.WARNING }
}
