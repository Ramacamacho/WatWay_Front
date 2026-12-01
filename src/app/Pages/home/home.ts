import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../Servicios/auth';

interface Funcion {
  icono: 'check' | 'plata' | 'chat' | 'mapa';
  titulo: string;
  texto: string;
  imagen: string; // captura real, en public/capturas
  alt: string;
}

interface Pregunta {
  pregunta: string;
  respuesta: string;
}

@Component({
  imports: [RouterLink],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private auth = inject(Auth);

  // Las tarjetas y las preguntas salen de listas: para agregar una
  // no hace falta tocar el HTML.
  readonly funciones: Funcion[] = [
    {
      icono: 'check',
      titulo: 'Checklist por etapas',
      texto: 'Antes de la visa, embajada, antes de viajar y ya en EE.UU. Cada documento con su guía y su vencimiento.',
      imagen: 'capturas/app-checklist.webp',
      alt: 'Pantalla del checklist con los documentos agrupados por etapa y su vencimiento',
    },
    {
      icono: 'plata',
      titulo: 'Finanzas en USD y ARS',
      texto: 'Ingresos y gastos por categoría, presupuesto mensual y conversión a pesos.',
      imagen: 'capturas/app-finanzas.webp',
      alt: 'Pantalla de finanzas con el saldo del mes, los movimientos y el presupuesto',
    },
    {
      icono: 'chat',
      titulo: 'Match y chat',
      texto: 'Compañeros de viaje y roommates en tu ciudad de destino, con chat en tiempo real.',
      imagen: 'capturas/app-chat.webp',
      alt: 'Pantalla del chat con la lista de matches y una conversación',
    },
    {
      icono: 'mapa',
      titulo: 'Foro por estado',
      texto: 'Un mapa de EE.UU. con preguntas y experiencias reales de cada estado.',
      imagen: 'capturas/app-foro.webp',
      alt: 'Mapa de EE.UU. del foro, con cada estado de un color',
    },
  ];

  readonly preguntas: Pregunta[] = [
    {
      pregunta: '¿WatWay reemplaza a mi agencia o sponsor?',
      respuesta:
        'No. Tu agencia y tu sponsor siguen siendo los responsables de tu programa. WatWay te ayuda a organizar los documentos, la plata y el contacto con otros participantes.',
    },
    {
      pregunta: '¿Es gratis?',
      respuesta: 'Sí, para participantes es gratis.',
    },
    {
      pregunta: '¿Quién ve mi perfil en Match?',
      respuesta:
        'Solo otros participantes que viajan a tu misma ciudad de destino. Tu email nunca se muestra, y si denunciás a alguien deja de aparecerte.',
    },
    {
      pregunta: '¿Mis datos de finanzas son privados?',
      respuesta: 'Sí. Tus ingresos y gastos quedan asociados a tu cuenta y no se muestran a otros usuarios.',
    },
  ];

  estaLogueado() {
    return this.auth.estaLogueado();
  }

  irA(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }
}
