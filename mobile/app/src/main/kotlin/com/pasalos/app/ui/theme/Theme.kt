package com.pasalos.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val PasalLightScheme = lightColorScheme(
  primary = BrandTeal,
  onPrimary = Color.White,
  primaryContainer = BrandTealSoft,
  onPrimaryContainer = BrandTeal,
  secondary = ScanEmerald,
  onSecondary = Color.White,
  tertiary = AmberPulse,
  background = SurfaceCanvas,
  onBackground = TextPrimary,
  surface = CardSurface,
  onSurface = TextPrimary,
  surfaceVariant = MutedSurface,
  onSurfaceVariant = TextSecondary,
  outline = BorderSlate,
  error = CrimsonAlert,
  onError = Color.White,
)

@Composable
fun PasalOsTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = PasalLightScheme,
    typography = PasalTypography,
    content = content,
  )
}
