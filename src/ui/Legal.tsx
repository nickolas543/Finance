import { useNavigate } from 'react-router'

export const CONTACT_EMAIL = 'financee0611@gmail.com'
const UPDATED = '19 de diciembre de 2026'

export type LegalDoc = 'privacidad' | 'terminos'

const Contact = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

function Privacy() {
  return (
    <>
      <h1>Política de privacidad</h1>
      <p className="muted">Última actualización: {UPDATED}</p>
      <h2>Quién es responsable</h2>
      <p>Finance es responsable de los datos que guardas en la app. Para cualquier consulta escribe a <Contact />.</p>
      <h2>Qué datos guardamos</h2>
      <ul>
        <li>Tu correo y tu contraseña. La contraseña se guarda cifrada y no podemos verla.</li>
        <li>Lo que registras: ingresos, gastos, deudas, pagos, categorías, cuentas con sus saldos, metas de ahorro y las frases que escribes para registrarlos.</li>
        <li>Si activas los avisos en la versión web, la dirección técnica que tu navegador da para enviártelos.</li>
      </ul>
      <p>No pedimos tu DNI ni tus cuentas o claves de banco. No las escribas en las descripciones. Tu PIN se guarda con tu cuenta como una huella cifrada, no como los 4 números, para que no tengas que crearlo de nuevo.</p>
      <h2>Para qué los usamos</h2>
      <p>Solo para que la app funcione: mostrarte tus cuentas, respaldarlas, verlas en tus otros equipos y avisarte de tus pagos. No vendemos tus datos ni mostramos publicidad.</p>
      <h2>Dónde están y quién interviene</h2>
      <p>Se guardan en tu equipo y en los servidores de Supabase, nuestro proveedor de nube, en São Paulo, Brasil. Los correos con códigos se envían mediante Gmail, de Google. Al crear tu cuenta aceptas ese envío de datos fuera del Perú, necesario para dar el servicio.</p>
      <p>Si dictas con el micrófono, el reconocimiento de voz lo hace tu navegador o tu teléfono, según sus propias condiciones.</p>
      <h2>Cuánto tiempo</h2>
      <p>Mientras tengas la cuenta. Si la eliminas, tus datos se borran de inmediato del servicio. Las copias de seguridad anteriores pueden conservarlos hasta 30 días más.</p>
      <h2>Tus derechos</h2>
      <p>Según la Ley 29733 puedes acceder a tus datos, corregirlos, cancelarlos u oponerte a su uso. En Ajustes puedes descargarlos y eliminar tu cuenta. También puedes pedirlo a <Contact />, y reclamar ante la Autoridad Nacional de Protección de Datos Personales.</p>
      <h2>Seguridad</h2>
      <p>La información viaja cifrada y cada cuenta solo puede ver lo suyo. Ningún sistema es infalible: usa una contraseña que no uses en otro sitio.</p>
      <h2>Cambios</h2>
      <p>Si cambiamos algo importante de esta política, te lo avisaremos en la app antes de aplicarlo.</p>
    </>
  )
}

function Terms() {
  return (
    <>
      <h1>Términos de uso</h1>
      <p className="muted">Última actualización: {UPDATED}</p>
      <h2>Qué es Finance</h2>
      <p>Una app para anotar y ordenar los gastos, deudas y pagos de tu casa. No es un banco, no mueve dinero, no paga recibos por ti y no da asesoría financiera.</p>
      <h2>Tu cuenta</h2>
      <p>Debes ser mayor de edad y usar un correo tuyo. Cuida tu contraseña y no la compartas.</p>
      <h2>Prueba y pago</h2>
      <ul>
        <li>La cuenta nueva tiene 30 días de prueba gratis. No pedimos tarjeta.</li>
        <li>Para seguir registrando haces un solo pago y recibes un código que activa tu cuenta sin fecha de vencimiento. Te informaremos el precio antes de que pagues.</li>
        <li>No hay mensualidades ni cobros automáticos.</li>
        <li>Si la prueba vence y no activas la cuenta, podrás ver, imprimir y descargar tus datos, pero no agregar ni cambiar registros.</li>
      </ul>
      <h2>Exactitud y avisos</h2>
      <p>Los cálculos dependen de lo que registras. Los avisos pueden fallar si el equipo está apagado, sin permisos o en ahorro de batería. Verifica siempre tus fechas de pago con quien te cobra.</p>
      <h2>Disponibilidad</h2>
      <p>Hacemos lo posible por que el servicio esté siempre disponible, pero puede haber interrupciones. Te recomendamos descargar una copia de tus datos de vez en cuando.</p>
      <h2>Terminar</h2>
      <p>Puedes eliminar tu cuenta cuando quieras desde Ajustes. Podemos suspender cuentas que intenten dañar el servicio o ver datos ajenos.</p>
      <h2>Ley aplicable</h2>
      <p>Se aplican las leyes del Perú. Nada de lo anterior limita tus derechos como consumidor. Para consultas o reclamos escribe a <Contact />.</p>
    </>
  )
}

export function LegalText({ doc, onBack }: { doc: LegalDoc; onBack: () => void }) {
  return (
    <article className="legal">
      <button type="button" className="btn btn--small" onClick={onBack}>Volver</button>
      {doc === 'privacidad' ? <Privacy /> : <Terms />}
    </article>
  )
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const go = useNavigate()
  return <LegalText doc={doc} onBack={() => void go('/ajustes')} />
}
