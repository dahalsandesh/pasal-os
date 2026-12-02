package com.pasalos.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.pasalos.app.ui.screens.CameraPermissionScreen
import com.pasalos.app.ui.screens.LoginScreen
import com.pasalos.app.ui.screens.ScannerWorkspaceScreen
import com.pasalos.app.ui.theme.PasalOsTheme
import com.pasalos.app.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {
  private val viewModel: MainViewModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    installSplashScreen()
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
    )

    setContent {
      PasalOsTheme {
        val state by viewModel.uiState.collectAsStateWithLifecycle()
        var hasCameraPerm by remember { mutableStateOf(checkCameraGranted()) }
        var permanentlyDenied by remember { mutableStateOf(false) }

        val permLauncher = rememberLauncherForActivityResult(
          ActivityResultContracts.RequestPermission(),
        ) { granted ->
          hasCameraPerm = granted
          if (!granted) {
            permanentlyDenied = !ActivityCompat.shouldShowRequestPermissionRationale(
              this,
              Manifest.permission.CAMERA,
            )
          }
        }

        LaunchedEffect(Unit) {
          if (!hasCameraPerm) permLauncher.launch(Manifest.permission.CAMERA)
        }

        when {
          state.session == null -> LoginScreen(
            initialServerUrl = state.serverUrl,
            busy = state.authBusy,
            error = state.authError,
            onSignIn = viewModel::signIn,
          )
          !hasCameraPerm -> CameraPermissionScreen(
            permanentlyDenied = permanentlyDenied,
            onRequestPermission = { permLauncher.launch(Manifest.permission.CAMERA) },
            onOpenAppSettings = {
              startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                  data = Uri.fromParts("package", packageName, null)
                },
              )
            },
          )
          else -> ScannerWorkspaceScreen(state = state, viewModel = viewModel)
        }
      }
    }
  }

  override fun onStart() {
    super.onStart()
    viewModel.onAppForegroundChanged(true)
  }

  override fun onStop() {
    viewModel.onAppForegroundChanged(false)
    super.onStop()
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
      viewModel.triggerVolumeScanPulse()
      return true
    }
    return super.onKeyDown(keyCode, event)
  }

  private fun checkCameraGranted(): Boolean =
    ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
}
