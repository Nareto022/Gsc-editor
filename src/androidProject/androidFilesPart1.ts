import type { ZipEntryInput } from '../utils/zipBuilder';

export interface AndroidProjectFile extends ZipEntryInput {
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

      - name: Aceptar licencias de Android SDK si faltan
        run: |
          if [ -d "$ANDROID_HOME/cmdline-tools/latest/bin" ]; then
            yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true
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
    description: 'Reglas base de ProGuard/R8.',
    content: `-keepattributes *Annotation*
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
