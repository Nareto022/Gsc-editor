#include <jni.h>
#include <algorithm>
#include <cctype>
#include <cstdint>
#include <cstring>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>

#if T6_HAS_XSK_GSC_TOOL
#include "xsk/stdinc.hpp"
#include "xsk/arc/engine/t6_pc.hpp"
#endif

namespace {

jbyteArray makeResultBytes(JNIEnv* env, bool ok, const uint8_t* data, size_t size) {
    const jsize totalSize = static_cast<jsize>(size + 1);
    jbyteArray out = env->NewByteArray(totalSize);
    if (!out) return nullptr;
    const jbyte status = ok ? 1 : 0;
    env->SetByteArrayRegion(out, 0, 1, &status);
    if (size > 0 && data != nullptr) {
        env->SetByteArrayRegion(out, 1, static_cast<jsize>(size), reinterpret_cast<const jbyte*>(data));
    }
    return out;
}

jbyteArray makeErrorResult(JNIEnv* env, const std::string& message) {
    return makeResultBytes(env, false, reinterpret_cast<const uint8_t*>(message.data()), message.size());
}

std::string jstringToStdString(JNIEnv* env, jstring jstr) {
    if (!jstr) return {};
    const char* chars = env->GetStringUTFChars(jstr, nullptr);
    if (!chars) return {};
    std::string out(chars);
    env->ReleaseStringUTFChars(jstr, chars);
    return out;
}

std::string normalizeSlashesLower(std::string s) {
    for (char& ch : s) {
        if (ch == '\\') ch = '/';
        ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
    }
    return s;
}

} // namespace

extern "C" {

JNIEXPORT jboolean JNICALL
Java_com_t6gsc_studio_engine_gsc_nativecompiler_T6NativeCompilerBridge_nativeIsCompilerAvailable(
    JNIEnv* /*env*/,
    jobject /*thiz*/
) {
#if T6_HAS_XSK_GSC_TOOL
    return JNI_TRUE;
#else
    return JNI_FALSE;
#endif
}

JNIEXPORT jstring JNICALL
Java_com_t6gsc_studio_engine_gsc_nativecompiler_T6NativeCompilerBridge_nativeGetEngineVersion(
    JNIEnv* env,
    jobject /*thiz*/
) {
#if T6_HAS_XSK_GSC_TOOL
    return env->NewStringUTF("xensik/gsc-tool (T6 PC nativo)");
#else
    return env->NewStringUTF("stub (ejecuta setup-gsc-tool-ndk.sh o compila via GitHub Actions)");
#endif
}

JNIEXPORT jbyteArray JNICALL
Java_com_t6gsc_studio_engine_gsc_nativecompiler_T6NativeCompilerBridge_nativeCompileT6(
    JNIEnv* env,
    jobject /*thiz*/,
    jstring jScriptPath,
    jstring jSourceCode,
    jboolean jIsClient,
    jobjectArray jHeaderPaths,
    jobjectArray jHeaderContents
) {
#if !T6_HAS_XSK_GSC_TOOL
    (void)jScriptPath;
    (void)jSourceCode;
    (void)jIsClient;
    (void)jHeaderPaths;
    (void)jHeaderContents;
    return makeErrorResult(
        env,
        "El compilador nativo xensik/gsc-tool no se incluyó en esta compilación local. Genera el APK desde GitHub Actions o ejecuta setup-gsc-tool-ndk.sh."
    );
#else
    try {
        std::string scriptPath = jstringToStdString(env, jScriptPath);
        if (scriptPath.empty()) scriptPath = "scripts/mp/mi_menu.gsc";
        std::replace(scriptPath.begin(), scriptPath.end(), '\\', '/');

        std::string sourceStr = jstringToStdString(env, jSourceCode);
        std::vector<xsk::u8> sourceVec(sourceStr.begin(), sourceStr.end());

        std::unordered_map<std::string, std::vector<xsk::u8>> virtualFs;
        if (jHeaderPaths && jHeaderContents) {
            const jsize count = std::min(
                env->GetArrayLength(jHeaderPaths),
                env->GetArrayLength(jHeaderContents)
            );
            for (jsize i = 0; i < count; ++i) {
                auto pathObj = reinterpret_cast<jstring>(env->GetObjectArrayElement(jHeaderPaths, i));
                auto bytesObj = reinterpret_cast<jbyteArray>(env->GetObjectArrayElement(jHeaderContents, i));
                if (pathObj && bytesObj) {
                    std::string hPath = jstringToStdString(env, pathObj);
                    const jsize len = env->GetArrayLength(bytesObj);
                    std::vector<xsk::u8> data(static_cast<size_t>(len));
                    if (len > 0) {
                        env->GetByteArrayRegion(bytesObj, 0, len, reinterpret_cast<jbyte*>(data.data()));
                    }
                    virtualFs[normalizeSlashesLower(hPath)] = std::move(data);
                }
                if (pathObj) env->DeleteLocalRef(pathObj);
                if (bytesObj) env->DeleteLocalRef(bytesObj);
            }
        }

        auto fsRead = [&virtualFs](std::string const& name) -> std::vector<xsk::u8> {
            const std::string key = normalizeSlashesLower(name);
            auto it = virtualFs.find(key);
            if (it != virtualFs.end()) {
                return it->second;
            }
            for (auto const& [k, v] : virtualFs) {
                if (k.ends_with("/" + key) || key.ends_with("/" + k)) {
                    return v;
                }
            }
            throw std::runtime_error("Archivo de cabecera no encontrado en el proyecto: " + name);
        };

        const auto instance = (jIsClient == JNI_TRUE)
            ? xsk::arc::instance::client
            : xsk::arc::instance::server;

        xsk::arc::t6::pc::context ctx(instance);
        ctx.init(xsk::arc::build::prod, fsRead, {});

        auto outAsm = ctx.compiler().compile(scriptPath, sourceVec);
        auto outBin = ctx.assembler().assemble(*outAsm, scriptPath);

        return makeResultBytes(env, true, outBin.first.data, outBin.first.size);
    } catch (std::exception const& e) {
        return makeErrorResult(env, e.what() ? e.what() : "Error desconocido al compilar T6");
    } catch (...) {
        return makeErrorResult(env, "Excepcion nativa inesperada al compilar T6");
    }
#endif
}

JNIEXPORT jbyteArray JNICALL
Java_com_t6gsc_studio_engine_gsc_nativecompiler_T6NativeCompilerBridge_nativeDecompileT6(
    JNIEnv* env,
    jobject /*thiz*/,
    jbyteArray jBytecode,
    jboolean jT6Fixup,
    jboolean jIsClient
) {
#if !T6_HAS_XSK_GSC_TOOL
    (void)jBytecode;
    (void)jT6Fixup;
    (void)jIsClient;
    return makeErrorResult(
        env,
        "El descompilador nativo xensik/gsc-tool no se incluyó en esta compilación local."
    );
#else
    try {
        if (!jBytecode) {
            return makeErrorResult(env, "Buffer de bytecode vacío.");
        }
        const jsize len = env->GetArrayLength(jBytecode);
        if (len <= 0) {
            return makeErrorResult(env, "El archivo binario está vacío.");
        }

        std::vector<xsk::u8> binData(static_cast<size_t>(len));
        env->GetByteArrayRegion(jBytecode, 0, len, reinterpret_cast<jbyte*>(binData.data()));

        auto emptyFs = [](std::string const& name) -> std::vector<xsk::u8> {
            throw std::runtime_error("Cabecera no disponible: " + name);
        };

        const auto instance = (jIsClient == JNI_TRUE)
            ? xsk::arc::instance::client
            : xsk::arc::instance::server;

        xsk::arc::t6::pc::context ctx(instance);
        ctx.init(xsk::arc::build::prod, emptyFs, {});
        ctx.fixup(jT6Fixup == JNI_TRUE);

        auto outAsm = ctx.disassembler().disassemble(binData);
        auto outAst = ctx.decompiler().decompile(*outAsm);
        auto outSrc = ctx.printer().print(*outAst);

        return makeResultBytes(env, true, outSrc.data(), outSrc.size());
    } catch (std::exception const& e) {
        return makeErrorResult(env, e.what() ? e.what() : "Error desconocido al descompilar T6");
    } catch (...) {
        return makeErrorResult(env, "Excepcion nativa inesperada al descompilar T6");
    }
#endif
}

JNIEXPORT jbyteArray JNICALL
Java_com_t6gsc_studio_engine_gsc_nativecompiler_T6NativeCompilerBridge_nativeDisassembleT6(
    JNIEnv* env,
    jobject /*thiz*/,
    jbyteArray jBytecode,
    jboolean jT6Fixup,
    jboolean jIsClient
) {
#if !T6_HAS_XSK_GSC_TOOL
    (void)jBytecode;
    (void)jT6Fixup;
    (void)jIsClient;
    return makeErrorResult(
        env,
        "El desensamblador nativo xensik/gsc-tool no se incluyó en esta compilación local."
    );
#else
    try {
        if (!jBytecode) {
            return makeErrorResult(env, "Buffer de bytecode vacío.");
        }
        const jsize len = env->GetArrayLength(jBytecode);
        if (len <= 0) {
            return makeErrorResult(env, "El archivo binario está vacío.");
        }

        std::vector<xsk::u8> binData(static_cast<size_t>(len));
        env->GetByteArrayRegion(jBytecode, 0, len, reinterpret_cast<jbyte*>(binData.data()));

        auto emptyFs = [](std::string const& name) -> std::vector<xsk::u8> {
            throw std::runtime_error("Cabecera no disponible: " + name);
        };

        const auto instance = (jIsClient == JNI_TRUE)
            ? xsk::arc::instance::client
            : xsk::arc::instance::server;

        xsk::arc::t6::pc::context ctx(instance);
        ctx.init(xsk::arc::build::prod, emptyFs, {});
        ctx.fixup(jT6Fixup == JNI_TRUE);

        auto outAsm = ctx.disassembler().disassemble(binData);
        auto outSrc = ctx.printer().print(*outAsm);

        return makeResultBytes(env, true, outSrc.data(), outSrc.size());
    } catch (std::exception const& e) {
        return makeErrorResult(env, e.what() ? e.what() : "Error desconocido al desensamblar T6");
    } catch (...) {
        return makeErrorResult(env, "Excepcion nativa inesperada al desensamblar T6");
    }
#endif
}

} // extern "C"
