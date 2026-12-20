plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val foldAppUrl: String = (System.getenv("FOLD_APP_URL")
    ?.trim()
    ?.takeIf { it.startsWith("https://") })
    ?: "https://ais-pre-gaypdmf35yh5sowyvzodrg-1026693707539.asia-northeast1.run.app"

android {
    namespace = "ai.fold.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "ai.fold.studio"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.1.0"

        buildConfigField("String", "APP_URL", "\"${foldAppUrl.replace("\"", "\\\"")}\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
}
