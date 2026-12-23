import { useNavigate } from 'react-router'
import { t } from '../i18n'

import { ContactLinks } from './contact'
export { CONTACT_EMAIL } from './contact'
const UPDATED = '23 de diciembre de 2026'

export type LegalDoc = 'privacidad' | 'terminos'

const Contact = ContactLinks

function Privacy() {
  return (
    <>
      <h1>{t('Política de privacidad')}</h1>
      <p className="muted">{t('Última actualización:')}{' '}{UPDATED}</p>
      <h2>{t('Quién es responsable')}</h2>
      <p>{t('Finance es responsable de los datos que guardas en la app. Para cualquier consulta escribe a')}{' '}<Contact />.</p>
      <h2>{t('Qué datos guardamos')}</h2>
      <ul>
        <li>{t('Tu correo y tu contraseña. La contraseña se guarda cifrada y no podemos verla.')}</li>
        <li>{t('Lo que registras: ingresos, gastos, deudas, pagos, categorías, cuentas con sus saldos, metas de ahorro y las frases que escribes para registrarlos.')}</li>
        <li>{t('Si activas los avisos en la versión web, la dirección técnica que tu navegador da para enviártelos.')}</li>
      </ul>
      <p>{t('No pedimos tu DNI ni tus cuentas o claves de banco. No las escribas en las descripciones. Tu PIN se guarda con tu cuenta como una huella cifrada, no como los 4 números, para que no tengas que crearlo de nuevo.')}</p>
      <h2>{t('Para qué los usamos')}</h2>
      <p>{t('Solo para que la app funcione: mostrarte tus cuentas, respaldarlas, verlas en tus otros equipos y avisarte de tus pagos. No vendemos tus datos ni mostramos publicidad.')}</p>
      <h2>{t('Dónde están y quién interviene')}</h2>
      <p>{t('Se guardan en tu equipo y en los servidores de Supabase, nuestro proveedor de nube, en São Paulo, Brasil. Los correos con códigos se envían mediante Gmail, de Google. Al crear tu cuenta aceptas ese envío de datos fuera del Perú, necesario para dar el servicio.')}</p>
      <p>{t('Si dictas con el micrófono, el reconocimiento de voz lo hace tu navegador o tu teléfono, según sus propias condiciones.')}</p>
      <p>{t('Si anotas en dólares, la app consulta el tipo de cambio del día en un servicio público de internet (jsDelivr). No le envía ningún dato tuyo.')}</p>
      <h2>{t('Cuánto tiempo')}</h2>
      <p>{t('Mientras tengas la cuenta. Si la eliminas, tus datos se borran de inmediato del servicio. Las copias de seguridad anteriores pueden conservarlos hasta 30 días más.')}</p>
      <h2>{t('Tus derechos')}</h2>
      <p>{t('Según la Ley 29733 puedes acceder a tus datos, corregirlos, cancelarlos u oponerte a su uso. En Ajustes puedes descargarlos y eliminar tu cuenta. También puedes pedirlo a')}{' '}<Contact />{t(', y reclamar ante la Autoridad Nacional de Protección de Datos Personales.')}</p>
      <h2>{t('Seguridad')}</h2>
      <p>{t('La información viaja cifrada y cada cuenta solo puede ver lo suyo. Ningún sistema es infalible: usa una contraseña que no uses en otro sitio.')}</p>
      <h2>{t('Cambios')}</h2>
      <p>{t('Si cambiamos algo importante de esta política, te lo avisaremos en la app antes de aplicarlo.')}</p>
    </>
  )
}

function Terms() {
  return (
    <>
      <h1>{t('Términos de uso')}</h1>
      <p className="muted">{t('Última actualización:')}{' '}{UPDATED}</p>
      <h2>{t('Qué es Finance')}</h2>
      <p>{t('Una app para anotar y ordenar los gastos, deudas y pagos de tu casa. No es un banco, no mueve dinero, no paga recibos por ti y no da asesoría financiera.')}</p>
      <h2>{t('Tu cuenta')}</h2>
      <p>{t('Debes ser mayor de edad y usar un correo tuyo. Cuida tu contraseña y no la compartas.')}</p>
      <h2>{t('Prueba y pago')}</h2>
      <ul>
        <li>{t('La cuenta nueva tiene 30 días de prueba gratis. No pedimos tarjeta.')}</li>
        <li>{t('Para seguir registrando haces un solo pago y recibes un código que activa tu cuenta sin fecha de vencimiento. Te informaremos el precio antes de que pagues.')}</li>
        <li>{t('No hay mensualidades ni cobros automáticos.')}</li>
        <li>{t('Si la prueba vence y no activas la cuenta, podrás ver, imprimir y descargar tus datos, pero no agregar ni cambiar registros.')}</li>
      </ul>
      <h2>{t('Exactitud y avisos')}</h2>
      <p>{t('Los cálculos dependen de lo que registras. Los avisos pueden fallar si el equipo está apagado, sin permisos o en ahorro de batería. Verifica siempre tus fechas de pago con quien te cobra.')}</p>
      <h2>{t('Disponibilidad')}</h2>
      <p>{t('Hacemos lo posible por que el servicio esté siempre disponible, pero puede haber interrupciones. Te recomendamos descargar una copia de tus datos de vez en cuando.')}</p>
      <h2>{t('Terminar')}</h2>
      <p>{t('Puedes eliminar tu cuenta cuando quieras desde Ajustes. Podemos suspender cuentas que intenten dañar el servicio o ver datos ajenos.')}</p>
      <h2>{t('Ley aplicable')}</h2>
      <p>{t('Se aplican las leyes del Perú. Nada de lo anterior limita tus derechos como consumidor. Para consultas o reclamos escribe a')}{' '}<Contact />.</p>
    </>
  )
}

export function LegalText({ doc, onBack }: { doc: LegalDoc; onBack: () => void }) {
  return (
    <article className="legal">
      <button type="button" className="btn btn--small" onClick={onBack}>{t('Volver')}</button>
      {doc === 'privacidad' ? <Privacy /> : <Terms />}
    </article>
  )
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const go = useNavigate()
  return <LegalText doc={doc} onBack={() => void go('/ajustes')} />
}
