# Compilar el APK de Android (sin Expo Go)

El proyecto usa "Continuous Native Generation": la carpeta `android/` se genera y no se sube a git.

1. Requisitos: Node, JDK 17–21 y Android SDK (Android Studio o command-line tools). `ANDROID_HOME` apuntando al SDK.
2. `npm install`
3. `npx expo prebuild -p android --clean`
4. Copiar la llave de firma (NO está en git; guárdala en un lugar seguro):
   - `firma-android/evolve-release.keystore` → `android/app/evolve-release.keystore`
   - `firma-android/keystore.properties` → `android/keystore.properties`
5. En `android/app/build.gradle`, dentro de `signingConfigs` agregar `release` leyendo `keystore.properties`
   y usar `signingConfig signingConfigs.release` en `buildTypes.release`.
6. `cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`
7. El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.

Para cada versión nueva sube `expo.android.versionCode` (y `expo.version`) en `app.json`.
Usa SIEMPRE la misma llave: si se pierde, el APK nuevo no podrá instalarse encima del anterior.

La app se conecta al servidor por HTTPS a través de Tailscale Funnel
(`https://ubuntu-optiplex.taild30c5f.ts.net`, ver `src/api.ts`), así que los celulares no necesitan Tailscale
y no hace falta permitir tráfico HTTP sin cifrar.
