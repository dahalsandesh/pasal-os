package com.pasalos.app.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import com.pasalos.app.model.BarcodeFormatMode
import com.pasalos.app.model.FocusRingState
import com.pasalos.app.scanner.NormalizedRect
import com.pasalos.app.ui.theme.AmberPulse
import com.pasalos.app.ui.theme.EmeraldLaser
import com.pasalos.app.ui.theme.TextPrimary
import kotlinx.coroutines.delay

@Composable
fun ReticleOverlay(
  modifier: Modifier = Modifier,
  formatMode: BarcodeFormatMode,
  isHoldLocked: Boolean,
  scanPulseTimestampMs: Long,
  focusRing: FocusRingState?,
) {
  val targetRoi = when (formatMode) {
    BarcodeFormatMode.ONE_D_FAST -> NormalizedRect.ONE_D_FAST_ROI
    BarcodeFormatMode.AUTO_1D_PRIORITY,
    BarcodeFormatMode.ONE_D_AND_2D -> NormalizedRect.ONE_D_2D_ROI
  }

  val animLeft by animateFloatAsState(targetRoi.left, tween(240), label = "roiLeft")
  val animTop by animateFloatAsState(targetRoi.top, tween(240), label = "roiTop")
  val animRight by animateFloatAsState(targetRoi.right, tween(240), label = "roiRight")
  val animBottom by animateFloatAsState(targetRoi.bottom, tween(240), label = "roiBottom")

  var isScanFlashing by remember { mutableStateOf(false) }
  LaunchedEffect(scanPulseTimestampMs) {
    if (scanPulseTimestampMs > 0L) {
      isScanFlashing = true
      delay(340L)
      isScanFlashing = false
    }
  }

  val bracketColor by animateColorAsState(
    targetValue = if (isScanFlashing || isHoldLocked) EmeraldLaser else TextPrimary.copy(alpha = 0.92f),
    animationSpec = tween(160),
    label = "bracketColor",
  )

  val sweepFraction = if (!isHoldLocked) {
    val infiniteTransition = rememberInfiniteTransition(label = "laserSweep")
    val animValue by infiniteTransition.animateFloat(
      initialValue = 0.08f,
      targetValue = 0.92f,
      animationSpec = infiniteRepeatable(tween(1550, easing = LinearEasing), RepeatMode.Reverse),
      label = "sweepFraction",
    )
    animValue
  } else 0.5f

  Canvas(
    modifier = modifier
      .fillMaxSize()
      .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen },
  ) {
    val left = animLeft * size.width
    val top = animTop * size.height
    val right = animRight * size.width
    val bottom = animBottom * size.height
    val roiWidth = right - left
    val roiHeight = bottom - top
    val cornerRadiusPx = 18.dp.toPx()

    drawRect(color = Color(0x9A080A0D))
    drawRoundRect(
      color = Color.Transparent,
      topLeft = Offset(left, top),
      size = Size(roiWidth, roiHeight),
      cornerRadius = CornerRadius(cornerRadiusPx, cornerRadiusPx),
      blendMode = BlendMode.Clear,
    )

    if (isScanFlashing) {
      drawRoundRect(
        color = EmeraldLaser.copy(alpha = 0.16f),
        topLeft = Offset(left, top),
        size = Size(roiWidth, roiHeight),
        cornerRadius = CornerRadius(cornerRadiusPx, cornerRadiusPx),
      )
    }

    val bracketLen = 28.dp.toPx()
    val strokePx = if (isScanFlashing) 4.dp.toPx() else 3.2.dp.toPx()
    val r = 14.dp.toPx()
    val brackets = Path().apply {
      moveTo(left, top + bracketLen); lineTo(left, top + r); quadraticTo(left, top, left + r, top); lineTo(left + bracketLen, top)
      moveTo(right - bracketLen, top); lineTo(right - r, top); quadraticTo(right, top, right, top + r); lineTo(right, top + bracketLen)
      moveTo(left, bottom - bracketLen); lineTo(left, bottom - r); quadraticTo(left, bottom, left + r, bottom); lineTo(left + bracketLen, bottom)
      moveTo(right - bracketLen, bottom); lineTo(right - r, bottom); quadraticTo(right, bottom, right, bottom - r); lineTo(right, bottom - bracketLen)
    }
    drawPath(brackets, color = bracketColor, style = Stroke(width = strokePx, cap = StrokeCap.Round))

    if (!isHoldLocked) {
      val laserY = top + roiHeight * sweepFraction
      val beamInset = 14.dp.toPx()
      val beamBrush = Brush.horizontalGradient(
        colors = listOf(Color.Transparent, EmeraldLaser.copy(alpha = 0.92f), Color(0xFFC8FFE3), EmeraldLaser.copy(alpha = 0.92f), Color.Transparent),
        startX = left + beamInset,
        endX = right - beamInset,
      )
      drawLine(brush = beamBrush, start = Offset(left + beamInset, laserY), end = Offset(right - beamInset, laserY), strokeWidth = 2.dp.toPx(), cap = StrokeCap.Round)
    }

    if (focusRing != null) {
      drawCircle(color = AmberPulse.copy(alpha = 0.9f), radius = 24.dp.toPx(), center = Offset(focusRing.x, focusRing.y), style = Stroke(width = 2.dp.toPx()))
    }
  }
}
