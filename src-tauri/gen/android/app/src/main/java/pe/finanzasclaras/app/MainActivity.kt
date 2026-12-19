package pe.finanzasclaras.app

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
    )
    super.onCreate(savedInstanceState)
    keepBelowStatusBar()
  }

  /** La hora y la batería quedan sobre una franja azul marino, nunca encima de la app. */
  private fun keepBelowStatusBar() {
    val root = findViewById<View>(android.R.id.content)
    root.setBackgroundColor(Color.parseColor("#0b2552"))
    ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
      val types = intArrayOf(WindowInsetsCompat.Type.statusBars(), WindowInsetsCompat.Type.displayCutout())
      val top = types.maxOf { insets.getInsets(it).top }
      view.setPadding(0, top, 0, 0)
      val rest = WindowInsetsCompat.Builder(insets)
      for (type in types) {
        val i = insets.getInsets(type)
        rest.setInsets(type, Insets.of(i.left, 0, i.right, i.bottom))
      }
      rest.build()
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(PrintBridge(this, webView), "FinancePrint")
    webView.addJavascriptInterface(FileBridge(this), "FinanceFiles")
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

/** El WebView de Android no descarga archivos creados por la app; esto abre "Compartir" con el archivo. */
class FileBridge(private val activity: MainActivity) {
  @JavascriptInterface
  fun shareText(name: String, mime: String, text: String) {
    activity.runOnUiThread {
      try {
        val file = File(activity.cacheDir, name.replace(Regex("[^A-Za-z0-9._-]"), "_"))
        file.writeText(text)
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        val send = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = android.content.ClipData.newRawUri(name, uri)
        activity.startActivity(Intent.createChooser(send, "Guardar o enviar"))
      } catch (e: Exception) {
        Logger.error("No se pudo compartir: ${e.message}")
        Toast.makeText(activity, "No se pudo guardar el archivo", Toast.LENGTH_LONG).show()
      }
    }
  }
}
