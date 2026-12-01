import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Seccion {
  id: string;
  titulo: string;
  parrafos: string[];
}

@Component({
  imports: [RouterLink],
  selector: 'app-terminos',
  styleUrl: './terminos.css',
  templateUrl: './terminos.html',
})
export class Terminos {
  readonly actualizacion = '30 de noviembre de 2026';

  // Cada sección sale de esta lista: para cambiar un texto no hace falta tocar el HTML
  readonly secciones: Seccion[] = [
    {
      id: 'que-es',
      titulo: 'Qué es WatWay',
      parrafos: [
        'WatWay es una plataforma web gratuita que ayuda a los participantes del programa Work & Travel (visa J-1) a organizar sus documentos, llevar sus finanzas, conocer a otros participantes y compartir experiencias en un foro.',
        'Al crear una cuenta o usar la plataforma aceptás estos Términos y Condiciones. Si no estás de acuerdo, no uses WatWay.',
      ],
    },
    {
      id: 'no-oficial',
      titulo: 'WatWay no es una agencia ni un organismo oficial',
      parrafos: [
        'WatWay no está asociada al Departamento de Estado de EE.UU., a la embajada, a ningún sponsor ni a ninguna agencia de Work & Travel.',
        'Tu agencia y tu sponsor siguen siendo los responsables de tu programa. La información del checklist, las guías de cada documento y las fechas que cargues son una ayuda para organizarte: antes de hacer un trámite o un pago, confirmá siempre los requisitos con tu agencia, tu sponsor o el sitio oficial.',
      ],
    },
    {
      id: 'cuenta',
      titulo: 'Tu cuenta',
      parrafos: [
        'Para usar WatWay tenés que ser mayor de 18 años y registrarte con datos reales.',
        'Sos responsable de cuidar tu contraseña y de todo lo que se haga desde tu cuenta. Si creés que alguien entró a tu cuenta, cambiá la contraseña desde tu perfil.',
        'Podés dar de baja tu cuenta cuando quieras desde tu perfil.',
      ],
    },
    {
      id: 'convivencia',
      titulo: 'Match, chat y foro: reglas de convivencia',
      parrafos: [
        'En Match te mostramos a otros participantes que viajan a tu misma ciudad de destino. Lo que escribas en el chat y en el foro es tu responsabilidad.',
        'No está permitido acosar, insultar o discriminar; publicar datos personales de otra persona; hacer spam, estafas o publicidad; ni compartir contenido ilegal, violento o sexual.',
        'Cualquier usuario puede denunciar un mensaje, un tema, una respuesta o un perfil. Los administradores revisan las denuncias y pueden borrar contenido y suspender cuentas que no cumplan estas reglas.',
        'WatWay no controla los encuentros ni los acuerdos entre usuarios (por ejemplo, compartir un alojamiento o un viaje). Antes de pagar algo o encontrarte con alguien, tomá las precauciones de siempre.',
      ],
    },
    {
      id: 'finanzas',
      titulo: 'Finanzas y cotización del dólar',
      parrafos: [
        'La sección de finanzas es una libreta personal: los montos los cargás vos y WatWay no mueve dinero ni se conecta con tu banco.',
        'La cotización del dólar se obtiene de un servicio externo (DolarApi) y es solo de referencia. Puede tener demoras o no estar disponible. No la uses como base para operaciones de cambio.',
      ],
    },
    {
      id: 'privacidad',
      titulo: 'Privacidad y datos personales',
      parrafos: [
        'Guardamos los datos que nos das al registrarte y usar la plataforma: nombre, email, ciudad de destino, puesto, tu checklist, tus movimientos de finanzas, tu presupuesto, tus mensajes y lo que publiques en el foro.',
        'Usamos esos datos solo para que la plataforma funcione. Tu email no se muestra a otros usuarios. Tus finanzas y tu checklist son privados. Tu perfil (nombre, ciudad de destino y puesto) lo ven otros participantes en Match.',
        'No vendemos ni compartimos tus datos con terceros con fines comerciales.',
        'Podés pedir ver, corregir o borrar tus datos, o dar de baja tu cuenta desde tu perfil, en los términos de la Ley 25.326 de Protección de Datos Personales.',
      ],
    },
    {
      id: 'responsabilidad',
      titulo: 'Limitación de responsabilidad',
      parrafos: [
        'WatWay se ofrece "tal como está". Hacemos lo posible para que funcione bien, pero puede tener errores o interrupciones.',
        'WatWay no se hace responsable por trámites rechazados, vencimientos, pérdidas de dinero ni por los acuerdos o conflictos entre usuarios.',
      ],
    },
    {
      id: 'cambios',
      titulo: 'Cambios en estos términos',
      parrafos: [
        'Podemos actualizar estos términos. Cuando lo hagamos, vamos a cambiar la fecha de "Última actualización" que figura arriba. Si seguís usando WatWay después de un cambio, aceptás la nueva versión.',
        'Estos términos se rigen por las leyes de la República Argentina.',
      ],
    },
  ];
}
