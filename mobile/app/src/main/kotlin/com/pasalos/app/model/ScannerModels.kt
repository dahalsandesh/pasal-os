package com.pasalos.app.model

/**
 * Scanner optical configuration and telemetry contracts backing the embedded
 * LumaScan v0.6.0 vision pipeline inside PasalOS.
 */
enum class BarcodeFormatMode(val label: String, val shortLabel: String) {
  AUTO_1D_PRIORITY(label = "Auto (1D Priority)", shortLabel = "AUTO"),
  ONE_D_FAST(label = "1D Fast", shortLabel = "1D-FAST"),
  ONE_D_AND_2D(label = "1D + 2D", shortLabel = "1D+2D"),
}

enum class ContrastMode(val label: String, val shortLabel: String) {
  AUTO(label = "Auto Rescue", shortLabel = "AUTO"),
  FORCE_HIGH(label = "High Contrast", shortLabel = "HI-CON"),
  OFF(label = "Raw Y-Plane", shortLabel = "RAW"),
}

enum class EvMode(val label: String) {
  AUTO("Auto Anti-Glare"),
  MANUAL("Manual EV"),
}

enum class DuplicateGateMode(val label: String, val shortLabel: String) {
  SCENE_CLEAR(label = "Leave View Gate", shortLabel = "CLEAR"),
  TIMED_COOLDOWN(label = "Timed Cooldown", shortLabel = "TIMER"),
}

enum class CameraPowerProfile(val label: String, val idleIntervalMs: Long, val burstIntervalMs: Long) {
  BATTERY_SAVER(label = "Battery Saver (~9-18 FPS)", idleIntervalMs = 115L, burstIntervalMs = 55L),
  HIGH_SPEED(label = "High Speed (~14-26 FPS)", idleIntervalMs = 70L, burstIntervalMs = 38L),
}

enum class FlashMode(val label: String) {
  AUTO("AUTO"),
  ON("ON"),
  OFF("OFF"),
}

data class TelemetryState(
  val decodeLatencyMs: Long = 0L,
  val fps: Float = 0f,
  val meanLuminance: Float = 128f,
  val dynamicRange: Int = 0,
  val edgeEnergyCount: Int = 0,
  val autoTorchActive: Boolean = false,
  val autoContrastActive: Boolean = false,
  val autoContrastGain: Float = 1.0f,
  val adaptiveEvSteps: Int = 0,
  val autoZoomActive: Boolean = false,
  val burstModeActive: Boolean = false,
)

data class CameraCapabilities(
  val minZoomRatio: Float = 1.0f,
  val maxZoomRatio: Float = 4.0f,
  val currentZoomRatio: Float = 1.5f,
  val hasFlashUnit: Boolean = true,
  val evSupported: Boolean = false,
  val evMinIndex: Int = 0,
  val evMaxIndex: Int = 0,
  val evStep: Float = 0f,
  val activeEvIndex: Int = 0,
)

data class FocusRingState(
  val x: Float,
  val y: Float,
  val timestampMs: Long,
)
