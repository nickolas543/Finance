package pe.finanzasclaras.app

import android.content.Context
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(PrintBridge(this, webView), "FinancePrint")
  }
}

/** El WebView de Android no implementa window.print(); esto abre la impresión del sistema (incluye "Guardar como PDF"). */
class PrintBridge(private val activity: MainActivity, private val webView: WebView) {
  @JavascriptInterface
  fun print(title: String) {
    activity.runOnUiThread {
      try {
        val manager = activity.getSystemService(Context.PRINT_SERVICE) as PrintManager
        val attributes = PrintAttributes.Builder()
          .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
          .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
          .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
          .build()
        manager.print(title, webView.createPrintDocumentAdapter(title), attributes)
      } catch (e: Exception) {
        Logger.error("No se pudo imprimir: ${e.message}")
        Toast.makeText(activity, "Este celular no pudo abrir la impresión", Toast.LENGTH_LONG).show()
      }
    }
  }
}
