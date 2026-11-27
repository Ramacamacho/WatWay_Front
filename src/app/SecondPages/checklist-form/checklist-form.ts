import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { ChecklistService } from '../../Servicios/checklist-service';
import { ChecklistResumen } from '../../Models/checklist-resumen';
import { Documento, DOCUMENTO_LABEL } from '../../Models/documento';
import { ChecklistItem } from '../../Models/checklist-item';

@Component({
  imports: [DecimalPipe],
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


  nuevoDocumento = signal<Documento | ''>('');
  nuevaFecha = signal('');

  confirmandoId = signal<number | null>(null);
 
  editandoFechaId = signal<number | null>(null);

  // Etapas del programa, en el orden en que se tramitan los documentos
  etapas: { id: string; titulo: string; docs: Documento[] }[] = [
    { id: 'antes-visa', titulo: 'Antes de la visa', docs: ['PASAPORTE', 'ANALITICO', 'CARTA_DE_UNIVERSIDAD', 'CONTRATO_AGENCIA', 'JOB_OFFER', 'DS_2019', 'PAGO_SEVIS'] },
    { id: 'embajada', titulo: 'Embajada', docs: ['DS_160', 'TURNO_EMBAJADA', 'VISAJ1'] },
    { id: 'antes-viajar', titulo: 'Antes de viajar', docs: ['SEGURO_MEDICO', 'PASAJE_AEREO', 'ALOJAMIENTO'] },
    { id: 'en-usa', titulo: 'Ya en EE.UU.', docs: ['I94', 'SSN', 'W2'] },
  ];

  // Documentos que todavía no están en el checklist (para el select de "agregar")
  disponibles(): Documento[] {
    const r = this.resumen();
    if (!r) return [];
    const usados = new Set([...r.faltantes, ...r.completados].map(i => i.documento));
    return (Object.keys(DOCUMENTO_LABEL) as Documento[]).filter(d => !usados.has(d));
  }

  // Documentos agrupados por etapa. Al tildarlos quedan en su lugar (no saltan de lista).
  grupos() {
    const r = this.resumen();
    if (!r) return [];

    const todos = [...r.faltantes, ...r.completados];
    const usados = new Set<number>();

    const grupos = this.etapas.map(etapa => {
      const items = etapa.docs
        .map(doc => todos.find(i => i.documento === doc))
        .filter((i): i is ChecklistItem => !!i);
      items.forEach(i => usados.add(i.id));
      return this.armarGrupo(etapa.id, etapa.titulo, items);
    });

    // Por si el back agrega un documento que no está en ninguna etapa
    const otros = todos.filter(i => !usados.has(i.id));
    if (otros.length) grupos.push(this.armarGrupo('otros', 'Otros', otros));

    return grupos.filter(g => g.total > 0);
  }

  // Cantidad de documentos con la fecha límite vencida
  vencidos(): number {
    return this.grupos()
      .flatMap(g => g.items)
      .filter(v => v.claseVence === 'chip vencido').length;
  }

  confeti = Array.from({ length: 200 }, (_, i) => i + 1);

  private timerCelebracion?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.cargarResumen();
  }

  ngOnDestroy() {
    clearTimeout(this.timerCelebracion);
  }

  cargarResumen() {
    this.checklistService.obtenerMiResumen().subscribe({
      next: (data) => {
        const anterior = this.resumen()?.progreso;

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

  // Botón "Reintentar" cuando falló la carga
  reintentar() {
    this.cargando.set(true);
    this.error.set(null);
    this.cargarResumen();
  }

  toggle(item: ChecklistItem) {
    this.checklistService.marcarCompletado(item.id, !item.completado).subscribe({
      next: () => this.cargarResumen(),
      error: () => this.error.set('No se pudo actualizar el documento'),
    });
  }

  // ---------- Crear ----------
  agregar() {
    const doc = this.nuevoDocumento();
    if (!doc) return;
    this.checklistService.agregarItem(doc, this.nuevaFecha() || null).subscribe({
      next: () => {
        this.nuevoDocumento.set('');
        this.nuevaFecha.set('');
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
    this.editandoFechaId.set(null);
    this.checklistService.actualizarItem(item, fecha).subscribe({
      next: () => this.cargarResumen(),
      error: () => this.error.set('No se pudo cambiar la fecha'),
    });
  }

  // ---------- Borrar ----------
  pedirConfirmacion(id: number) {
    this.confirmandoId.set(id);
  }

  cancelarQuitar() {
    this.confirmandoId.set(null);
  }

  quitar(item: ChecklistItem) {
    this.checklistService.eliminarItem(item.id).subscribe({
      next: () => {
        this.confirmandoId.set(null);
        this.cargarResumen();
      },
      error: () => {
        this.confirmandoId.set(null);
        this.error.set('No se pudo quitar el documento');
      },
    });
  }

  // ---------- Navegación entre etapas ----------
  irA(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- Armado de grupos ----------
  private armarGrupo(id: string, titulo: string, items: ChecklistItem[]) {
    return {
      id,
      titulo,
      hechos: items.filter(i => i.completado).length,
      total: items.length,
      items: items.map(i => this.vista(i)),
    };
  }

  // Calcula el texto y el color del vencimiento de un documento
  private vista(item: ChecklistItem) {
    if (item.completado || !item.fechaLimite) {
      return { item, vence: null as string | null, claseVence: '' };
    }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const [y, m, d] = item.fechaLimite.split('-').map(Number);
    const dias = Math.round((new Date(y, m - 1, d).getTime() - hoy.getTime()) / 86400000);
    const fecha = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;

    if (dias < 0) return { item, vence: `Venció ${fecha}`, claseVence: 'chip vencido' };
    if (dias === 0) return { item, vence: 'Vence hoy', claseVence: 'chip vencido' };
    if (dias <= 7) return { item, vence: `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`, claseVence: 'chip pronto' };
    return { item, vence: `Vence ${fecha}`, claseVence: 'chip' };
  }

  private celebrar() {
    clearTimeout(this.timerCelebracion);
    this.celebrando.set(true);
    this.timerCelebracion = setTimeout(() => this.celebrando.set(false), 3500);
  }
}