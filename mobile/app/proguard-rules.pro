# Keep ML Kit / Firebase ComponentRegistrars under R8 Full Mode
-keep class * implements com.google.firebase.components.ComponentRegistrar {
    <init>();
}
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.libraries.barhopper.** { *; }
-keep class com.google.android.gms.internal.mlkit_vision_barcode_bundled.** { *; }
-dontwarn com.google.mlkit.**

# Keep CameraX Camera2 implementation classes referenced via metadata
-keep class androidx.camera.camera2.Camera2Config$DefaultProvider { *; }
-keep class androidx.camera.core.** { *; }
-keepclassmembers class * implements androidx.camera.core.impl.Config$Option { *; }

# Keep kotlinx.serialization DTO serializers in PasalOS
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.pasalos.app.model.**$$serializer { *; }
-keepclassmembers class com.pasalos.app.model.** {
    *** Companion;
}
-keepclasseswithmembers class com.pasalos.app.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# OkHttp optional annotations
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
