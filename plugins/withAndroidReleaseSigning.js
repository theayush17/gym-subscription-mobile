const fs = require("fs");
const path = require("path");
const {
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withProjectBuildGradle,
} = require("@expo/config-plugins");

const RAZORPAY_PROGUARD_RULES = `
# Razorpay Checkout ProGuard rules
-keepattributes *Annotation*
-dontwarn com.razorpay.**
-keep class com.razorpay.** {*;}
-optimizations !method/inlining/
-keepclasseswithmembers class * {
  public void onPayment*(...);
}
`;

const WINDOWS_CXX_STAGING_SNIPPET = `
// Shorten CMake/Ninja staging path on Windows to prevent 260-char MAX_PATH failures in node_modules
if (System.getProperty("os.name").toLowerCase().contains("win")) {
  subprojects { sub ->
    if (sub.name != "app" && !sub.state.executed) {
      sub.afterEvaluate {
        def androidExt = sub.extensions.findByName("android")
        if (androidExt != null && androidExt.hasProperty("externalNativeBuild")) {
          def cmakeExt = androidExt.externalNativeBuild?.cmake
          if (cmakeExt != null && cmakeExt.path != null) {
            def shortKey = Integer.toHexString(sub.name.hashCode())
            cmakeExt.buildStagingDirectory = new File(System.getProperty("user.home"), ".c/" + shortKey)
          }
        }
      }
    }
  }
}
`;

function upsertGradleProperty(properties, key, value) {
  const index = properties.findIndex(
    (item) => item.type === "property" && item.key === key
  );
  if (index >= 0) {
    properties[index].value = value;
  } else {
    properties.push({ type: "property", key, value });
  }
}

/**
 * Expo Config Plugin to:
 * 1. Wire Android release APK signing via keystore/keystore.properties or env vars.
 * 2. Enable release resource shrinking, compressed native libs (.so), and release-only ABI splits.
 * 3. Append Razorpay ProGuard keep rules so R8 release minification preserves Razorpay SDK callbacks.
 * 4. Shorten CMake buildStagingDirectory & enforce CMAKE_OBJECT_PATH_MAX=128 on Windows to avoid Ninja MAX_PATH errors.
 */
module.exports = function withAndroidReleaseSigning(config) {
  config = withGradleProperties(config, (modConfig) => {
    upsertGradleProperty(
      modConfig.modResults,
      "android.enableShrinkResourcesInReleaseBuilds",
      "true"
    );
    upsertGradleProperty(
      modConfig.modResults,
      "expo.useLegacyPackaging",
      "true"
    );
    return modConfig;
  });

  config = withProjectBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes("buildStagingDirectory")) {
      contents = contents.replace(
        'apply plugin: "expo-root-project"',
        `${WINDOWS_CXX_STAGING_SNIPPET}\napply plugin: "expo-root-project"`
      );
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  config = withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    if (!contents.includes("keystorePropertiesFile")) {
      const propertiesSnippet = `
def keystorePropertiesFile = rootProject.file("../keystore/keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}
`;
      contents = contents.replace("android {", `${propertiesSnippet}\nandroid {`);
    }

    if (!contents.includes("GYM_KEYSTORE_FILE")) {
      const releaseSigningBlock = `        release {
            if (keystorePropertiesFile.exists()) {
                storeFile new File(keystorePropertiesFile.parentFile, keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            } else if (System.getenv("GYM_KEYSTORE_FILE")) {
                storeFile file(System.getenv("GYM_KEYSTORE_FILE"))
                storePassword System.getenv("GYM_KEYSTORE_PASSWORD")
                keyAlias System.getenv("GYM_KEY_ALIAS")
                keyPassword System.getenv("GYM_KEY_PASSWORD")
            }
        }
        debug {`;

      contents = contents.replace("        debug {", releaseSigningBlock);
      contents = contents.replace(
        /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
        "$1signingConfig (keystorePropertiesFile.exists() || System.getenv(\"GYM_KEYSTORE_FILE\") ? signingConfigs.release : signingConfigs.debug)"
      );
      contents = contents.replace(
        "    androidResources {",
        `    if (System.getProperty("os.name").toLowerCase().contains("win")) {
        externalNativeBuild {
            cmake {
                path "src/main/jni/CMakeLists.txt"
                buildStagingDirectory new File((System.getenv("SystemDrive") ?: "C:") + "/c/a")
            }
        }
    }
    if (gradle.startParameter.taskNames.any { it.toLowerCase().contains("assemblerelease") }) {
        splits {
            abi {
                enable true
                reset()
                include "arm64-v8a", "armeabi-v7a"
                universalApk false
            }
        }
    }
    androidResources {`
      );
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });

  config = withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const androidRoot = modConfig.modRequest.platformProjectRoot;
      const proguardPath = path.join(androidRoot, "app", "proguard-rules.pro");
      if (fs.existsSync(proguardPath)) {
        const existing = fs.readFileSync(proguardPath, "utf8");
        if (!existing.includes("com.razorpay.**")) {
          fs.writeFileSync(proguardPath, `${existing}\n${RAZORPAY_PROGUARD_RULES}`, "utf8");
        }
      }

      if (process.platform === "win32") {
        const setupDir = path.join(
          modConfig.modRequest.projectRoot,
          "node_modules",
          "react-native",
          "ReactAndroid",
          "cmake-utils",
          "default-app-setup"
        );
        const jniDir = path.join(androidRoot, "app", "src", "main", "jni");
        fs.mkdirSync(jniDir, { recursive: true });

        const cmakeSrc = path.join(setupDir, "CMakeLists.txt");
        const onLoadSrc = path.join(setupDir, "OnLoad.cpp");
        if (fs.existsSync(cmakeSrc) && fs.existsSync(onLoadSrc)) {
          let cmakeContent = fs.readFileSync(cmakeSrc, "utf8");
          cmakeContent = cmakeContent.replace(
            "project(appmodules)",
            "set(CMAKE_OBJECT_PATH_MAX 225)\nproject(appmodules)\nset(CMAKE_OBJECT_PATH_MAX 225)"
          );
          fs.writeFileSync(path.join(jniDir, "CMakeLists.txt"), cmakeContent, "utf8");
          fs.copyFileSync(onLoadSrc, path.join(jniDir, "OnLoad.cpp"));
        }
      }

      return modConfig;
    },
  ]);

  return config;
};
