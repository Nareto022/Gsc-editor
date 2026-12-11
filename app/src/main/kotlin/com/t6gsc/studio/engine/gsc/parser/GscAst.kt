package com.t6gsc.studio.engine.gsc.parser

data class GscInclude(
    val path: String,
    val line: Int,
    val column: Int,
    val usesForwardSlash: Boolean
)

data class GscAnimtree(
    val name: String,
    val line: Int,
    val column: Int
)

enum class GscCallKind {
    FUNCTION,
    METHOD,
    THREAD,
    POINTER,
    NAMESPACE
}

data class GscFunctionCall(
    val name: String,
    val namespace: String?,
    val callKind: GscCallKind,
    val isThreaded: Boolean,
    val isPointerReference: Boolean,
    val line: Int,
    val column: Int
)

data class GscFunctionDecl(
    val name: String,
    val params: List<String>,
    val line: Int,
    val endLine: Int,
    val column: Int,
    val calls: List<GscFunctionCall>
)

data class GscSyntaxIssue(
    val code: String,
    val message: String,
    val line: Int,
    val column: Int,
    val suggestion: String? = null,
    val isError: Boolean = true
)

data class GscParseResult(
    val includes: List<GscInclude>,
    val animtrees: List<GscAnimtree>,
    val functions: List<GscFunctionDecl>,
    val topLevelCalls: List<GscFunctionCall>,
    val syntaxIssues: List<GscSyntaxIssue>
)
