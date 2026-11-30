import { Component, HostListener, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ChecklistService } from '../../Servicios/checklist-service';
import { ChecklistResumen } from '../../Models/checklist-resumen';
import { Documento, DOCUMENTO_LABEL } from '../../Models/documento';
import { ChecklistItem } from '../../Models/checklist-item';

interface Etapa {
  nombre: string;
  documentos: Documento[];
}

// En qué etapa del programa va cada documento
const ETAPAS: Etapa[] = [
  {
    nombre: 'Antes de la visa',
    documentos: ['PASAPORTE', 'ANALITICO', 'CARTA_DE_UNIVERSIDAD', 'JOB_OFFER', 'DS_2019', 'PAGO_SEVIS'],
  },
  { nombre: 'Embajada', documentos: ['DS_160', 'TURNO_EMBAJADA', 'VISAJ1'] },
  { nombre: 'Antes de viajar', documentos: ['SEGURO_MEDICO', 'PASAJE_AEREO', 'ALOJAMIENTO', 'CONTRATO_AGENCIA'] },
  { nombre: 'Ya en EE.UU.', documentos: ['I94', 'SSN', 'W2'] },
];

// Texto de ayuda "Cómo conseguirlo" de cada documento
const AYUDA: Record<Documento, string> = {
  PASAPORTE: 'Se tramita en el RENAPER o en un Centro de Documentación Rápida con tu DNI. Tiene que estar vigente durante todo el programa.',
  ANALITICO: 'Pedilo en la oficina de alumnos de tu facultad. Sirve para demostrar que sos estudiante regular.',
  CARTA_DE_UNIVERSIDAD: 'Pedí la constancia de alumno regular en tu facultad. Consultá con tu agencia si la necesitan en inglés.',
  JOB_OFFER: 'Te la da tu agencia o el empleador después de la entrevista. Indica el puesto, las fechas, el sueldo y el lugar de trabajo.',
  DS_2019: 'Lo emite tu sponsor cuando aprueba tu job offer. Lo necesitás para pagar el SEVIS y para la entrevista en la embajada.',
  PAGO_SEVIS: 'Se paga online (formulario I-901) con los datos de tu DS-2019. Guardá el comprobante para la entrevista.',
  DS_160: 'Es el formulario online de solicitud de visa. Al terminarlo, imprimí la hoja de confirmación con el código de barras.',
  TURNO_EMBAJADA: 'Se saca en el sitio oficial de turnos de visa de EE.UU., después de pagar el arancel de la visa.',
  VISAJ1: 'Si la entrevista sale bien, te la pegan en el pasaporte. Revisá que tus datos estén escritos correctamente.',
  SEGURO_MEDICO: 'Normalmente lo provee o lo exige tu sponsor. Confirmá con tu agencia la cobertura y las fechas.',
  CONTRATO_AGENCIA: 'Es el contrato que firmás con tu agencia. Guardá una copia firmada.',
  PASAJE_AEREO: 'Comprá el pasaje dentro de las fechas que permite tu DS-2019. Consultá con tu agencia antes de pagarlo.',
  ALOJAMIENTO: 'Conseguilo por tu empleador, tu agencia o con otros participantes (podés buscarlos en Match). Vas a necesitar la dirección para el check-in.',
  I94: 'Es tu registro de entrada a EE.UU. Se genera al llegar y lo podés descargar desde la web oficial de I-94.',
  SSN: 'Se tramita en una oficina de la Social Security Administration, después de hacer el check-in con tu sponsor. Llevá pasaporte, visa J-1, DS-2019 e I-94.',
  W2: 'Te lo manda tu empleador a principios del año siguiente. Lo necesitás para hacer la declaración de impuestos (tax return).',
};

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export interface Etiqueta {
  texto: string;
  clase: 'aprobado' | 'vencido' | 'pronto' | 'fecha';
}

@Component({
  imports: [],
  selector: 'app-checklist-form',
  styleUrl: './checklist-form.css',
  templateUrl: './checklist-form.html',
})
export class ChecklistForm implements OnInit, OnDestroy {
  private checklistService = inject(ChecklistService);

  resumen = signal<ChecklistResumen | null>(null);
  cargando = signal(true);
  error = signal<string | null>(null);
  celebrando = signal(false);

  labels = DOCUMENTO_LABEL;
  ayuda = AYUDA;

  // Formulario para agregar un documento
  agregando = signal(false);
  nuevoDocumento = signal<Documento | ''>('');
  nuevaFecha = signal('');
  // Item con la ayuda abierta, con el menú "⋯" abierto o pidiendo confirmación para quitarlo
  ayudaId = signal<number | null>(null);
  menuId = signal<number | null>(null);
  confirmandoId = signal<number | null>(null);

  confeti = Array.from({ length: 200 }, (_, i) => i + 1);
  private timerCelebracion?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.cargarResumen();
  }

  ngOnDestroy() {
    clearTimeout(this.timerCelebracion);
  }

  // ---------- Datos calculados ----------

  private todos = computed<ChecklistItem[]>(() => {
    const r = this.resumen();
    return r ? [...r.faltantes, ...r.completados] : [];
  });

  completados = computed(() => this.resumen()?.completados.length ?? 0);
  faltantes = computed(() => this.resumen()?.faltantes.length ?? 0);
  vencidos = computed(
    () => this.resumen()?.faltantes.filter((i) => this.diasHasta(i.fechaLimite) !== null && this.diasHasta(i.fechaLimite)! < 0).length ?? 0
  );
  progreso = computed(() => Math.round(this.resumen()?.progreso ?? 0));

  // Para el círculo: largo del arco según el porcentaje (radio 40)
  readonly circunferencia = 2 * Math.PI * 40;
  arco = computed(() => (this.progreso() / 100) * this.circunferencia);

  // Etapas con sus items. Primero las que tienen pendientes, al final las completas.
  etapas = computed(() => {
    const items = this.todos();
    // Si el back agrega un documento nuevo que no está en ninguna etapa, va a "Otros"
    const conocidos = new Set(ETAPAS.flatMap((e) => e.documentos));
    const otros = items.filter((i) => !conocidos.has(i.documento)).map((i) => i.documento);
    const etapas = otros.length ? [...ETAPAS, { nombre: 'Otros', documentos: otros }] : ETAPAS;
    const lista = etapas.map((e, orden) => {
      const delaEtapa = e.documentos
        .map((d) => items.find((i) => i.documento === d))
        .filter((i): i is ChecklistItem => !!i);
      return {
        nombre: e.nombre,
        orden,
        items: delaEtapa,
        hechos: delaEtapa.filter((i) => i.completado).length,
      };
    }).filter((e) => e.items.length > 0);

    return lista.sort((a, b) => {
      const aCompleta = a.hechos === a.items.length ? 1 : 0;
      const bCompleta = b.hechos === b.items.length ? 1 : 0;
      return aCompleta - bCompleta || a.orden - b.orden;
    });
  });

  // Resumen de etapas en el orden natural (columna izquierda)
  etapasResumen = computed(() =>
    [...this.etapas()].sort((a, b) => a.orden - b.orden)
  );

  // Documentos que todavía no están en el checklist (para el select de "agregar")
  disponibles = computed<Documento[]>(() => {
    const usados = new Set(this.todos().map((i) => i.documento));
    return (Object.keys(DOCUMENTO_LABEL) as Documento[]).filter((d) => !usados.has(d));
  });

  // ---------- Etiqueta de cada documento ----------

  etiqueta(item: ChecklistItem): Etiqueta | null {
    if (item.completado) return { texto: 'Aprobado', clase: 'aprobado' };
    const dias = this.diasHasta(item.fechaLimite);
    if (dias === null) return null;
    const [a, m, d] = item.fechaLimite!.split('-').map(Number);
    const ddmm = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
    if (dias < 0) return { texto: `Venció ${ddmm}`, clase: 'vencido' };
    if (dias === 0) return { texto: 'Vence hoy', clase: 'pronto' };
    if (dias <= 7) return { texto: `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`, clase: 'pronto' };
    if (a !== new Date().getFullYear()) return { texto: `${MESES_CORTOS[m - 1]} ${a}`, clase: 'fecha' };
    return { texto: ddmm, clase: 'fecha' };
  }

  // Días que faltan hasta la fecha (negativo si ya pasó). null si no tiene fecha.
  private diasHasta(fecha: string | null): number | null {
    if (!fecha) return null;
    const [a, m, d] = fecha.split('-').map(Number);
    const limite = new Date(a, m - 1, d).getTime();
    const hoy = new Date();
    const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
    return Math.round((limite - inicioHoy) / 86_400_000);
  }

  // ---------- Acciones ----------

  cargarResumen() {
    this.checklistService.obtenerMiResumen().subscribe({
      next: (data) => {
        const anterior = this.resumen()?.progreso;

        // Celebra solo si ya había un resumen con menos de 100% y ahora llegó a 100%
        if (anterior !== undefined && anterior < 100 && data.progreso >= 100) {
          this.celebrar();
        } else if (data.progreso < 100) {
          this.celebrando.set(false);
        }

        this.resumen.set(data);
        this.cargando.set(false);
        this.error.set(null);
      },
      error: (err: HttpErrorResponse) => {
        this.resumen.set(null);
        this.cargando.set(false);
        this.error.set(
          err.status === 404
            ? 'Todavía no tenés un checklist creado'
            : 'No se pudo cargar el checklist'
        );
      },
    });
  }

  toggle(item: ChecklistItem) {
    this.checklistService.marcarCompletado(item.id, !item.completado).subscribe({
      next: () => this.cargarResumen(),
      error: () => this.error.set('No se pudo actualizar el documento'),
    });
  }

  // Click afuera de un menú "⋯" -> se cierra
  @HostListener('document:click', ['$event'])
  clickAfuera(evento: MouseEvent) {
    if (!(evento.target as HTMLElement).closest('.menu-wrap')) {
      this.menuId.set(null);
      this.confirmandoId.set(null);
    }
  }

  alternarAyuda(id: number) {
    this.ayudaId.update((actual) => (actual === id ? null : id));
  }

  alternarMenu(id: number) {
    this.confirmandoId.set(null);
    this.menuId.update((actual) => (actual === id ? null : id));
  }

  // ---------- Crear ----------
  abrirAgregar() {
    this.agregando.set(true);
    this.error.set(null);
  }

  cancelarAgregar() {
    this.agregando.set(false);
    this.nuevoDocumento.set('');
    this.nuevaFecha.set('');
  }

  agregar() {
    const doc = this.nuevoDocumento();
    if (!doc) return;
    this.checklistService.agregarItem(doc, this.nuevaFecha() || null).subscribe({
      next: () => {
        this.cancelarAgregar();
        this.cargarResumen();
      },
      error: (err: HttpErrorResponse) =>
        this.error.set(err.status === 409 ? 'Ese documento ya está en tu checklist' : 'No se pudo agregar el documento'),
    });
  }

  onNuevoDocumento(event: Event) {
    this.nuevoDocumento.set((event.target as HTMLSelectElement).value as Documento | '');
  }

  onNuevaFecha(event: Event) {
    this.nuevaFecha.set((event.target as HTMLInputElement).value);
  }

  // ---------- Editar fecha límite ----------
  cambiarFecha(item: ChecklistItem, event: Event) {
    const fecha = (event.target as HTMLInputElement).value || null;
    this.checklistService.actualizarItem(item, fecha).subscribe({
      next: () => {
        this.menuId.set(null);
        this.cargarResumen();
      },
      error: () => this.error.set('No se pudo cambiar la fecha'),
    });
  }

  // ---------- Borrar ----------
  pedirConfirmacion(id: number) {
    this.confirmandoId.set(id);
  }

  cancelarQuitar() {
    this.confirmandoId.set(null);
    this.menuId.set(null);
  }

  quitar(item: ChecklistItem) {
    this.checklistService.eliminarItem(item.id).subscribe({
      next: () => {
        this.confirmandoId.set(null);
        this.menuId.set(null);
        this.cargarResumen();
      },
      error: () => {
        this.confirmandoId.set(null);
        this.error.set('No se pudo quitar el documento');
      },
    });
  }

  private celebrar() {
    clearTimeout(this.timerCelebracion);
    this.celebrando.set(true);
    this.timerCelebracion = setTimeout(() => this.celebrando.set(false), 3500);
  }
}
