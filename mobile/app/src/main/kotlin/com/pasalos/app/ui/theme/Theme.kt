package com.pasalos.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val PasalDarkScheme = darkColorScheme(
  primary = EmeraldLaser,
  onPrimary = ObsidianBg,
  primaryContainer = EmeraldDim,
  onPrimaryContainer = EmeraldLaser,
  secondary = AmberPulse,
  onSecondary = ObsidianBg,
  secondaryContainer = AmberDim,
  onSecondaryContainer = AmberPulse,
  tertiary = CyanInfo,
  background = ObsidianBg,
  onBackground = TextPrimary,
  surface = CharcoalSurface,
  onSurface = TextPrimary,
  surfaceVariant = SlateCard,
  onSurfaceVariant = TextSecondary,
  outline = SlateBorder,
  error = CrimsonAlert,
  onError = TextPrimary,
)

@Composable
fun PasalOsTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = PasalDarkScheme,
    typography = PasalTypography,
    content = content,
  )
}
