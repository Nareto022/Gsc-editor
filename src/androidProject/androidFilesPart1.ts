import type { ZipEntryInput } from '../utils/zipBuilder';

export interface AndroidProjectFile extends ZipEntryInput {
  content: string;
  category: 'Gradle y CI' | 'Motor GSC' | 'Datos y Templates' | 'UI Compose' | 'Tests';
  description: string;
}

export const ANDROID_FILES_CORE: AndroidProjectFile[] = [
  {
    path: '.github/workflows/build-apk.yml',
    category: 'Gradle y CI',
    description: 'Workflow de GitHub Actions que corre tests y genera app-debug.apk y app-release.apk sin wrapper JAR.',
    content: `name: Build T6 GSC Studio APK

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    name: Compilar Tests y Generar APK
    runs-on: ubuntu-latest

    steps:
      - name: Descargar código del repositorio
        uses: actions/checkout@v4

      - name: Configurar JDK 17 (Temurin)
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Instalar licencias y CMake 3.22.1 para NDK
        run: |
          if [ -d "$ANDROID_HOME/cmdline-tools/latest/bin" ]; then
            yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true
            yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "cmake;3.22.1" > /dev/null 2>&1 || true
          fi

      - name: Descargar motor nativo xensik/gsc-tool (T6 C++)
        run: |
          mkdir -p app/src/main/cpp/third_party
          if [ ! -d "app/src/main/cpp/third_party/gsc-tool/.git" ]; then
            git clone --depth 1 https://github.com/xensik/gsc-tool.git app/src/main/cpp/third_party/gsc-tool
          fi

      - name: Configurar Gradle 8.11.1 con caché
        uses: gradle/actions/setup-gradle@v6
        with:
          gradle-version: '8.11.1'

      - name: Ejecutar pruebas unitarias
        run: gradle testDebugUnitTest --stacktrace

      - name: Compilar APK Debug
        run: gradle assembleDebug --stacktrace

      - name: Compilar APK Release (firmado con debug key para pruebas)
        run: gradle assembleRelease --stacktrace

      - name: Subir APK Debug como artefacto descargable
        uses: actions/upload-artifact@v4
        with:
          name: T6-GSC-Studio-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          if-no-files-found: error

      - name: Subir APK Release como artefacto descargable
        uses: actions/upload-artifact@v4
        with:
          name: T6-GSC-Studio-release-apk
          path: app/build/outputs/apk/release/app-release.apk
          if-no-files-found: error
`,
  },
  {
    path: '.gitignore',
    category: 'Gradle y CI',
    description: 'Reglas de exclusión para compilaciones de Gradle y Android Studio.',
    content: `*.iml
.gradle/
/local.properties
/.idea/
.DS_Store
/build/
/app/build/
captures/
.externalNativeBuild/
.cxx/
*.apk
*.aab
/app/src/main/cpp/third_party/
`,
  },
  {
    path: 'gradle.properties',
    category: 'Gradle y CI',
    description: 'Configuración de memoria JVM y AndroidX.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
org.gradle.parallel=true
org.gradle.caching=true

android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    category: 'Gradle y CI',
    description: 'Fija la distribución Gradle 8.11.1.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.11.1-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'gradle/libs.versions.toml',
    category: 'Gradle y CI',
    description: 'Catálogo de dependencias compatibles (AGP 8.7.3, Kotlin 2.1.20, Compose BOM).',
    content: `[versions]
agp = "8.7.3"
kotlin = "2.1.20"
coreKtx = "1.15.0"
lifecycle = "2.8.7"
activityCompose = "1.10.1"
composeBom = "2024.12.01"
documentfile = "1.0.1"
junit = "4.13.2"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycle" }
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycle" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }

androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-ui-graphics = { group = "androidx.compose.ui", name = "ui-graphics" }
androidx-ui-tooling = { group = "androidx.compose.ui", name = "ui-tooling" }
androidx-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-material-icons-extended = { group = "androidx.compose.material", name = "material-icons-extended" }

androidx-documentfile = { group = "androidx.documentfile", name = "documentfile", version.ref = "documentfile" }
junit = { group = "junit", name = "junit", version.ref = "junit" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
`,
  },
  {
    path: 'settings.gradle.kts',
    category: 'Gradle y CI',
    description: 'Repositorios Google/Maven y declaración del módulo :app.',
    content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "T6GscStudio"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    category: 'Gradle y CI',
    description: 'Plugins raíz de Android y Kotlin.',
    content: `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
}
`,
  },
  {
    path: 'app/build.gradle.kts',
    category: 'Gradle y CI',
    description: 'Configuración de compilación del módulo app (SDK 35, minSdk 26, Compose).',
    content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.t6gsc.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.t6gsc.studio"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64")
        }

        externalNativeBuild {
            cmake {
                cppFlags += listOf("-std=c++20", "-fexceptions", "-frtti")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)

    implementation(libs.androidx.documentfile)

    debugImplementation(libs.androidx.ui.tooling)
    testImplementation(libs.junit)
}
`,
  },
  {
    path: 'app/proguard-rules.pro',
    category: 'Gradle y CI',
    description: 'Reglas de ProGuard/R8 para mantener anotaciones y métodos nativos JNI.',
    content: `-keepattributes *Annotation*
-keepclasseswithmembernames,includedescriptorclasses class com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompilerBridge {
    native <methods>;
}
-keep class com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompilerBridge { *; }
`,
  },
  {
    path: 'setup-gsc-tool-ndk.sh',
    category: 'Gradle y CI',
    description: 'Script auxiliar para clonar xensik/gsc-tool localmente antes de compilar con Android Studio.',
    content: `#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="app/src/main/cpp/third_party/gsc-tool"

if [ -d "$TARGET_DIR/.git" ]; then
  echo "xensik/gsc-tool ya está clonado en $TARGET_DIR"
  exit 0
fi

mkdir -p "$(dirname "$TARGET_DIR")"
git clone --depth 1 https://github.com/xensik/gsc-tool.git "$TARGET_DIR"
echo "Listo: xensik/gsc-tool listo para compilar con Android NDK."
`,
  },
  {
    path: 'app/src/main/cpp/CMakeLists.txt',
    category: 'Gradle y CI',
    description: 'Build nativo CMake C++20 que enlaza xensik/gsc-tool (T6 PC) y el puente JNI.',
    content: `cmake_minimum_required(VERSION 3.22.1)
project(t6gsc_native LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(GSC_TOOL_DIR "\${CMAKE_CURRENT_SOURCE_DIR}/third_party/gsc-tool")

if(EXISTS "\${GSC_TOOL_DIR}/src/arc/context.cpp" AND EXISTS "\${GSC_TOOL_DIR}/src/arc/engine/t6_pc.cpp")
    message(STATUS "Building native T6 compiler from xensik/gsc-tool at \${GSC_TOOL_DIR}")

    if(NOT EXISTS "\${GSC_TOOL_DIR}/include/xsk/version.hpp")
        file(WRITE "\${GSC_TOOL_DIR}/include/xsk/version.hpp"
            "// Generated by T6 GSC Studio CMake fallback\\n"
            "#define XSK_VERSION_MAJOR 1\\n"
            "#define XSK_VERSION_MINOR 0\\n"
            "#define XSK_VERSION_PATCH 0\\n"
            "#define XSK_VERSION_BUILD 0\\n"
            "#define XSK_VERSION_BRANCH \\"android\\"\\n"
            "#define XSK_VERSION_STR \\"1.0.0-android\\"\\n"
        )
    endif()

    set(XSK_SOURCES
        "\${GSC_TOOL_DIR}/src/utils/file.cpp"
        "\${GSC_TOOL_DIR}/src/utils/reader.cpp"
        "\${GSC_TOOL_DIR}/src/utils/string.cpp"
        "\${GSC_TOOL_DIR}/src/utils/writer.cpp"
        "\${GSC_TOOL_DIR}/src/utils/zlib.cpp"
        "\${GSC_TOOL_DIR}/src/arc/assembler.cpp"
        "\${GSC_TOOL_DIR}/src/arc/compiler.cpp"
        "\${GSC_TOOL_DIR}/src/arc/context.cpp"
        "\${GSC_TOOL_DIR}/src/arc/decompiler.cpp"
        "\${GSC_TOOL_DIR}/src/arc/disassembler.cpp"
        "\${GSC_TOOL_DIR}/src/arc/lexer.cpp"
        "\${GSC_TOOL_DIR}/src/arc/parser.cpp"
        "\${GSC_TOOL_DIR}/src/arc/preprocessor.cpp"
        "\${GSC_TOOL_DIR}/src/arc/printer.cpp"
        "\${GSC_TOOL_DIR}/src/arc/common/ast.cpp"
        "\${GSC_TOOL_DIR}/src/arc/common/exception.cpp"
        "\${GSC_TOOL_DIR}/src/arc/common/lookahead.cpp"
        "\${GSC_TOOL_DIR}/src/arc/common/token.cpp"
        "\${GSC_TOOL_DIR}/src/arc/engine/t6_code.cpp"
        "\${GSC_TOOL_DIR}/src/arc/engine/t6_hash.cpp"
        "\${GSC_TOOL_DIR}/src/arc/engine/t6_pc.cpp"
    )

    add_library(t6gsc_native SHARED
        t6_gsc_jni.cpp
        \${XSK_SOURCES}
    )

    target_include_directories(t6gsc_native PRIVATE
        "\${GSC_TOOL_DIR}/include"
    )

    target_compile_definitions(t6gsc_native PRIVATE
        T6_HAS_XSK_GSC_TOOL=1
    )

    if(CMAKE_CXX_COMPILER_ID MATCHES "Clang")
        target_compile_options(t6gsc_native PRIVATE
            -fexperimental-library
            -Wno-everything
        )
    endif()

    find_library(LOG_LIB log)
    find_library(Z_LIB z)
    target_link_libraries(t6gsc_native PRIVATE \${Z_LIB} \${LOG_LIB})
else()
    message(WARNING "xensik/gsc-tool sources not found at \${GSC_TOOL_DIR}; building stub native library.")

    add_library(t6gsc_native SHARED
        t6_gsc_jni.cpp
    )

    target_compile_definitions(t6gsc_native PRIVATE
        T6_HAS_XSK_GSC_TOOL=0
    )

    find_library(LOG_LIB log)
    target_link_libraries(t6gsc_native PRIVATE \${LOG_LIB})
endif()
`,
  },
  {
    path: 'app/src/main/cpp/t6_gsc_jni.cpp',
    category: 'Motor GSC',
    description: 'Puente C++ JNI que expone compilación, descompilación y desensamblado T6 desde xensik/gsc-tool.',
    content: `#include <jni.h>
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
        if (ch == '\\\\') ch = '/';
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
        std::replace(scriptPath.begin(), scriptPath.end(), '\\\\', '/');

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
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: 'Gradle y CI',
    description: 'Manifiesto de la app Android.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:icon="@drawable/ic_app_icon"
        android:label="@string/app_name"
        android:roundIcon="@drawable/ic_app_icon"
        android:supportsRtl="true"
        android:theme="@style/Theme.T6GscStudio">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    category: 'Gradle y CI',
    description: 'Recursos de texto de la app.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">T6 GSC Studio</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    category: 'Gradle y CI',
    description: 'Tema base de la ventana Android.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.T6GscStudio" parent="android:Theme.Material.NoActionBar" />
</resources>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_app_icon.xml',
    category: 'Gradle y CI',
    description: 'Ícono vectorial de la app.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#121418"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#FF6D00"
        android:pathData="M24,30 L84,30 L84,38 L58,38 L58,78 L50,78 L50,38 L24,38 Z" />
    <path
        android:fillColor="#00E5FF"
        android:pathData="M28,68 L42,68 L42,76 L28,76 Z M66,68 L80,68 L80,76 L66,76 Z" />
</vector>
`,
  },
];
