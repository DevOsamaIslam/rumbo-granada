# Production Android App Build Guide

This project (`rumbo-granada`) is already configured for production Android development. Here's how to build and release a production Android app.

## Existing Production Configuration

### 1. EAS (Expo Application Services) Configuration
The `eas.json` file is already set up:
- **Profile `production`**: Builds Android App Bundles (AAB)
- **Profile `preview`**: Builds APK for internal testing
- **Profile `development`**: Builds APK for development

### 2. Gradle Production Settings
`android/gradle.properties` is optimized for production:
```properties
hermesEnabled=true              # Hermes JS engine (optimized)
android.enableMinifyInReleaseBuilds=true  # Code minification
android.enablePngCrunchInReleaseBuilds=true  # Image optimization
newArchEnabled=true             # New architecture (TurboModules)
edgeToEdgeEnabled=true          # Edge-to-edge display support
expo.gif.enabled=true           # GIF support
expo.webp.enabled=true          # WebP support
```

### 3. AndroidManifest.xml
Already configured with required permissions:
- ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION, ACCESS_BACKGROUND_LOCATION
- INTERNET, VIBRATE, WAKE_LOCK
- Storage permissions (maxSdkVersion 32)
- Network inspector, push notification config

### 4. ProGuard Rules
`android/app/proguard-rules.pro` is set up for code obfuscation/minification

### 5. Package Configuration
- **Package name**: `com.rumbo.granada.app`
- **App name**: `rumbo-granada`
- **Version**: `1.0.0`

## Build Options

### Option A: EAS Cloud Build (Recommended)

1. **Login to EAS**:
   ```bash
   bunx eas-cli login
   ```

2. **Trigger production build**:
   ```bash
   bunx eas-cli build --profile production --platform android
   ```

3. **Wait for build completion** (~5-10 minutes)

4. **Download the release**:
   - EAS Dashboard: https://expo.dev/accounts/your-account/projects/rumbo-granada/updates
   - Or use: `bunx eas-cli download --platform android --type app-bundle`

### Option B: Local Gradle Build

If you prefer to build locally or have your own keystore:

1. **Generate a production keystore**:
   ```bash
   keytool -genkeypair -v -keystore rumbo-granada-production.keystore -dname "CN=Your Organization,O=Your Company,C=US" -validity 3650 -alias rumbo-granada -keyalg RSA -keysize 2048
   ```

2. **Move keystore to `android/app/`**

3. **Update `android/gradle.properties`** with your keystore passwords:
   ```properties
   android.storeFile=rumbo-granada-production.keystore
   android.storePassword=your_keystore_password
   android.keyAlias=rumbo-granada
   android.keyPassword=your_key_password
   ```

4. **Build release APK/AAB**:
   ```bash
   # For release APK
   ./gradlew assembleRelease
   
   # For App Bundle (recommended for Play Store)
   ./gradlew bundleRelease
   ```

5. **Find the release file**:
   - `android/app/build/outputs/bundle/release/app-release.aab`
   - `android/app/build/outputs/apk/release/app-release.apk`
```