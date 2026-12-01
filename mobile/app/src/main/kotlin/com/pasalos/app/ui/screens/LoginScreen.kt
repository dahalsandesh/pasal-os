package com.pasalos.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pasalos.app.ui.theme.CharcoalSurface
import com.pasalos.app.ui.theme.CrimsonAlert
import com.pasalos.app.ui.theme.EmeraldLaser
import com.pasalos.app.ui.theme.ObsidianBg
import com.pasalos.app.ui.theme.SlateBorder
import com.pasalos.app.ui.theme.TextPrimary
import com.pasalos.app.ui.theme.TextSecondary

/**
 * Native PasalOS JWT login screen connecting mobile device directly to backend /auth/login/.
 */
@Composable
fun LoginScreen(
  initialServerUrl: String,
  busy: Boolean,
  error: String?,
  onSignIn: (serverUrl: String, email: String, password: String) -> Unit,
) {
  var serverUrl by remember(initialServerUrl) { mutableStateOf(initialServerUrl) }
  var email by remember { mutableStateOf("") }
  var password by remember { mutableStateOf("") }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(ObsidianBg)
      .statusBarsPadding()
      .navigationBarsPadding()
      .padding(20.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      modifier = Modifier.fillMaxWidth(),
      color = CharcoalSurface,
      shape = RoundedCornerShape(20.dp),
      border = BorderStroke(1.dp, SlateBorder),
    ) {
      Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("PasalOS Mobile", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
        Text("Sign in with your PasalOS store credentials", color = TextSecondary, fontSize = 13.sp)

        OutlinedTextField(
          value = serverUrl,
          onValueChange = { serverUrl = it },
          label = { Text("Backend API URL") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
          value = email,
          onValueChange = { email = it },
          label = { Text("Email") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
          value = password,
          onValueChange = { password = it },
          label = { Text("Password") },
          singleLine = true,
          visualTransformation = PasswordVisualTransformation(),
          modifier = Modifier.fillMaxWidth(),
        )

        if (!error.isNullOrBlank()) {
          Text(error, color = CrimsonAlert, fontSize = 12.sp)
        }

        Button(
          onClick = { onSignIn(serverUrl, email, password) },
          enabled = !busy && email.isNotBlank() && password.isNotBlank(),
          modifier = Modifier.fillMaxWidth().height(48.dp),
          colors = ButtonDefaults.buttonColors(containerColor = EmeraldLaser, contentColor = ObsidianBg),
        ) {
          Text(if (busy) "Signing In..." else "Sign In", fontWeight = FontWeight.Bold)
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedButton(
            onClick = { email = "pharmacy@pasalos.np"; password = "Demo@1234" },
            modifier = Modifier.weight(1f),
          ) { Text("Demo Pharma", fontSize = 11.sp, color = TextSecondary) }
          OutlinedButton(
            onClick = { email = "kirana@pasalos.np"; password = "Demo@1234" },
            modifier = Modifier.weight(1f),
          ) { Text("Demo Kirana", fontSize = 11.sp, color = TextSecondary) }
        }
      }
    }
  }
}
