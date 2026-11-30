import { Component, HostListener, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Movimiento, TipoMovimiento } from '../../Models/movimiento';
import { MovimientoService } from '../../Servicios/movimiento-service';
import { CotizacionService } from '../../Servicios/cotizacion-service';
import { Cotizacion, TipoDolar } from '../../Models/cotizacion';
import { PresupuestoService } from '../../Servicios/presupuesto-service';
import { Presupuesto } from '../../Models/presupuesto';

interface Categoria {
  valor: string;
  texto: string;
}

type Filtro = 'TODOS' | 'INGRESO' | 'GASTO';

// Categorías que se muestran en "Presupuesto del mes" (en este orden)
const CATEGORIAS_PRESUPUESTO = ['CASA', 'COMIDA', 'TRANSPORTE', 'SALIDAS'];
// Valores de base, los mismos que devuelve el back a quien nunca lo guardó.
// Se usan también si el back no responde, para que la pantalla no quede vacía.
const LIMITES_BASE: Record<string, number> = { CASA: 600, COMIDA: 300, TRANSPORTE: 460, SALIDAS: 150 };
const META_BASE = 2500;

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

@Component({
  imports: [ReactiveFormsModule, FormsModule],
  selector: 'app-sist-gastos',
  styleUrl: './sist-gastos.css',
  templateUrl: './sist-gastos.html',
})
export class SistGastos implements OnInit {
  private fb = inject(FormBuilder);
  private movimientoService = inject(MovimientoService);
  private cotizacionService = inject(CotizacionService);
  private presupuestoService = inject(PresupuestoService);

  // Cada tipo de movimiento tiene sus propias categorías
  readonly categoriasGasto: Categoria[] = [
    { valor: 'CASA', texto: 'Alojamiento' },
    { valor: 'COMIDA', texto: 'Comida' },
    { valor: 'TRANSPORTE', texto: 'Transporte' },
    { valor: 'SALIDAS', texto: 'Salidas' },
    { valor: 'OTROS', texto: 'Otros' },
  ];
  readonly categoriasIngreso: Categoria[] = [
    { valor: 'SALARIO', texto: 'Sueldo' },
    { valor: 'PROPINAS', texto: 'Propinas' },
    { valor: 'OTROS', texto: 'Otros' },
  ];

  formulario = this.fb.nonNullable.group({
    type: ['GASTO' as TipoMovimiento, Validators.required],
    description: ['', Validators.required],
    cost: [null as number | null, [Validators.required, Validators.min(0.01), Validators.max(10000000)]],
    date: ['', Validators.required],
    category: ['OTROS', Validators.required],
  });

  movimientos = signal<Movimiento[]>([]);
  cargando = signal(false);
  guardando = signal(false);
  error = signal('');
  mensaje = signal('');
  editandoId = signal<number | null>(null);
  confirmandoId = signal<number | null>(null);
  tipo = signal<TipoMovimiento>('GASTO');

  // Estado de la pantalla
  modalAbierto = signal(false);
  filtro = signal<Filtro>('TODOS');
  menuId = signal<number | null>(null);
  // Mes que se está mirando (por defecto, el actual)
  anio = signal(new Date().getFullYear());
  mes = signal(new Date().getMonth()); // 0 = enero

  categorias = computed(() => (this.tipo() === 'GASTO' ? this.categoriasGasto : this.categoriasIngreso));

  // ---------- Cotización del dólar ----------
  readonly tiposDolar: { valor: TipoDolar; texto: string }[] = [
    { valor: 'OFICIAL', texto: 'Oficial' },
    { valor: 'BLUE', texto: 'Blue' },
    { valor: 'BOLSA', texto: 'MEP' },
  ];
  tipoDolar = signal<TipoDolar>('BLUE');
  cotizacion = signal<Cotizacion | null>(null);
  cargandoCotizacion = signal(false);
  errorCotizacion = signal('');
  // En qué moneda se muestran los montos
  moneda = signal<'USD' | 'ARS'>('USD');

  ngOnInit(): void {
    this.cargar();
    this.cargarCotizacion();
    this.cargarPresupuesto();
  }

  // ---------- Presupuesto editable ----------
  presupuestoGuardado = signal<Presupuesto>({ limites: { ...LIMITES_BASE }, metaAhorro: META_BASE, personalizado: false });
  editandoPresupuesto = signal(false);
  guardandoPresupuesto = signal(false);
  errorPresupuesto = signal('');
  // Lo que se está escribiendo en el formulario (como texto, para validarlo antes de mandar)
  borrador: Record<string, string> = {};
  borradorMeta = '';

  cargarPresupuesto(): void {
    this.presupuestoService.obtener().subscribe({
      next: (p) => {
        // Si la respuesta no tiene la forma esperada, se quedan los valores de base
        if (p && typeof p === 'object' && p.limites && typeof p.limites === 'object') {
          this.presupuestoGuardado.set(p);
        } else {
          this.errorPresupuesto.set('No se pudo cargar tu presupuesto: se muestran los valores de base.');
        }
      },
      // Si falla, quedan los valores de base
      error: () => this.errorPresupuesto.set('No se pudo cargar tu presupuesto: se muestran los valores de base.'),
    });
  }

  editarPresupuesto(): void {
    const limites = this.presupuestoGuardado()?.limites ?? LIMITES_BASE;
    this.borrador = Object.fromEntries(
      CATEGORIAS_PRESUPUESTO.map((c) => [c, String(limites[c] ?? 0)])
    );
    this.borradorMeta = String(this.metaAhorro());
    this.errorPresupuesto.set('');
    this.editandoPresupuesto.set(true);
  }

  cancelarPresupuesto(): void {
    this.editandoPresupuesto.set(false);
    this.errorPresupuesto.set('');
  }

  // Vuelve a poner en el formulario los valores de base (hay que tocar Guardar)
  usarValoresBase(): void {
    this.borrador = Object.fromEntries(CATEGORIAS_PRESUPUESTO.map((c) => [c, String(LIMITES_BASE[c])]));
    this.borradorMeta = String(META_BASE);
  }

  // Número válido: 0 a 10.000.000 con hasta 2 decimales (lo mismo que valida el back)
  private montoValido(texto: string): number | null {
    const limpio = (texto ?? '').toString().trim().replace(',', '.');
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(limpio)) return null;
    const n = Number(limpio);
    return n <= 10000000 ? n : null;
  }

  guardarPresupuesto(): void {
    const limites: Record<string, number> = {};
    for (const c of CATEGORIAS_PRESUPUESTO) {
      const n = this.montoValido(this.borrador[c]);
      if (n === null) {
        this.errorPresupuesto.set(`Revisá ${this.textoCategoria(c)}: poné un número de 0 a 10.000.000, con hasta 2 decimales.`);
        return;
      }
      limites[c] = n;
    }
    const meta = this.montoValido(this.borradorMeta);
    if (meta === null) {
      this.errorPresupuesto.set('Revisá la meta de ahorro: poné un número de 0 a 10.000.000, con hasta 2 decimales.');
      return;
    }
    if (this.guardandoPresupuesto()) return;

    this.guardandoPresupuesto.set(true);
    this.errorPresupuesto.set('');
    this.presupuestoService.guardar({ limites, metaAhorro: meta }).subscribe({
      next: (p) => {
        this.presupuestoGuardado.set(p);
        this.guardandoPresupuesto.set(false);
        this.editandoPresupuesto.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoPresupuesto.set(false);
        this.errorPresupuesto.set(err.error?.error || 'No se pudo guardar el presupuesto.');
      },
    });
  }

  readonly categoriasPresupuesto = CATEGORIAS_PRESUPUESTO;

  cargarCotizacion(): void {
    this.cargandoCotizacion.set(true);
    this.errorCotizacion.set('');
    const pedido = this.tipoDolar();
    this.cotizacionService.obtener(pedido).subscribe({
      next: (c) => {
        // Si mientras viajaba la respuesta el usuario eligió otro dólar, se descarta
        if (pedido !== this.tipoDolar()) return;
        this.cotizacion.set(c);
        this.cargandoCotizacion.set(false);
      },
      error: () => {
        if (pedido !== this.tipoDolar()) return;
        this.cotizacion.set(null);
        this.cargandoCotizacion.set(false);
        this.errorCotizacion.set('No se pudo obtener la cotización. Probá de nuevo más tarde.');
        // Sin cotización no se puede mostrar en pesos
        this.moneda.set('USD');
      },
    });
  }

  cambiarTipoDolar(tipo: TipoDolar): void {
    if (tipo === this.tipoDolar()) return;
    this.tipoDolar.set(tipo);
    this.cargarCotizacion();
  }

  cambiarMoneda(moneda: 'USD' | 'ARS'): void {
    if (moneda === 'ARS' && !this.cotizacion()) return;
    this.moneda.set(moneda);
  }

  // "2026-11-29T15:00:00.000Z" -> "29/11 12:00" (hora de Argentina)
  fechaCotizacion(): string {
    const valor = this.cotizacion()?.fechaActualizacion;
    if (!valor) return '';
    const d = new Date(valor);
    if (isNaN(d.getTime())) return valor;
    return d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  pesos(valor: number): string {
    return '$ ' + valor.toLocaleString('es-AR', { maximumFractionDigits: 2 });
  }

  // READ: trae los movimientos del usuario desde el back
  cargar(): void {
    this.cargando.set(true);
    this.movimientoService.listar().subscribe({
      next: (lista) => {
        this.movimientos.set(lista);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar tus movimientos');
        this.cargando.set(false);
      },
    });
  }

  // ---------- Formulario (modal) ----------

  nuevo(): void {
    this.erroresFormulario.set([]);
    this.limpiarFormulario();
    // Por comodidad, la fecha arranca en hoy
    this.formulario.controls.date.setValue(this.hoyISO());
    this.mensaje.set('');
    this.error.set('');
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.erroresFormulario.set([]);
    this.modalAbierto.set(false);
    this.limpiarFormulario();
  }

  // CREATE o UPDATE, según si estamos editando
  // Errores del formulario, uno por campo, con el nombre del campo
  erroresFormulario = signal<string[]>([]);

  private calcularErrores(): string[] {
    const c = this.formulario.controls;
    const errores: string[] = [];
    if (!c.description.value.trim()) errores.push('Escribí una descripción (por ejemplo, "Supermercado").');
    const monto = c.cost.value;
    if (monto === null || (monto as unknown) === '') errores.push('Poné el monto.');
    else if (Number(monto) <= 0) errores.push('El monto tiene que ser mayor a 0.');
    else if (Number(monto) > 10000000) errores.push('El monto es demasiado alto.');
    else if (!/^\d+(\.\d{1,2})?$/.test(String(monto))) errores.push('El monto puede tener hasta 2 decimales.');
    if (!c.date.value) errores.push('Elegí la fecha.');
    if (!c.category.value) errores.push('Elegí una categoría.');
    return errores;
  }

  // Un campo se marca en rojo si ya se intentó guardar y tiene error
  campoConError(campo: 'description' | 'cost' | 'date'): boolean {
    const v = this.formulario.controls[campo].value;
    if (!this.formulario.touched) return false;
    if (campo === 'description') return !String(v ?? '').trim();
    if (campo === 'cost') return v === null || Number(v) <= 0;
    return !v;
  }

  registrar(): void {
    const errores = this.calcularErrores();
    this.erroresFormulario.set(errores);
    if (errores.length > 0) {
      this.formulario.markAllAsTouched();
      return;
    }

    const datos = this.formulario.getRawValue();
    const movimiento: Movimiento = { ...datos, description: datos.description.trim(), cost: Number(datos.cost) };
    const id = this.editandoId();
    const peticion = id === null
      ? this.movimientoService.registrar(movimiento)
      : this.movimientoService.actualizar(id, movimiento);

    this.guardando.set(true);
    this.error.set('');
    this.mensaje.set('');
    peticion.subscribe({
      next: () => {
        // Si la fecha es de otro mes, vamos a ese mes para que se vea lo que se guardó
        const [anio, mes] = movimiento.date.split('-').map(Number);
        this.anio.set(anio);
        this.mes.set(mes - 1);
        this.filtro.set('TODOS');
        this.guardando.set(false);
        this.mensaje.set(id === null ? 'Movimiento registrado' : 'Movimiento actualizado');
        this.modalAbierto.set(false);
        this.limpiarFormulario();
        this.cargar();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.error.set(err.error?.error || 'No se pudo guardar el movimiento');
      },
    });
  }

  // Pasa un movimiento al formulario para editarlo
  editar(m: Movimiento): void {
    this.menuId.set(null);
    this.editandoId.set(m.id ?? null);
    this.confirmandoId.set(null);
    this.tipo.set(m.type);
    this.formulario.setValue({
      type: m.type,
      description: m.description,
      cost: m.cost,
      date: m.date,
      category: m.category,
    });
    this.mensaje.set('');
    this.error.set('');
    this.erroresFormulario.set([]);
    this.modalAbierto.set(true);
  }

  // DELETE (con confirmación)
  pedirConfirmacion(id: number | undefined): void {
    this.confirmandoId.set(id ?? null);
  }

  cancelarEliminar(): void {
    this.confirmandoId.set(null);
    this.menuId.set(null);
  }

  eliminar(m: Movimiento): void {
    if (m.id === undefined) return;
    this.movimientoService.eliminar(m.id).subscribe({
      next: () => {
        this.movimientos.update((lista) => lista.filter((x) => x.id !== m.id));
        this.confirmandoId.set(null);
        this.menuId.set(null);
      },
      error: () => this.error.set('No se pudo eliminar el movimiento'),
    });
  }

  // Esc cierra el modal; click afuera cierra el menú "⋯"
  @HostListener('document:keydown.escape')
  alEscape(): void {
    if (this.modalAbierto()) this.cerrarModal();
    this.menuId.set(null);
  }

  @HostListener('document:click', ['$event'])
  clickAfuera(evento: MouseEvent): void {
    if (!(evento.target as HTMLElement).closest('.menu-wrap')) {
      this.menuId.set(null);
      this.confirmandoId.set(null);
    }
  }

  alternarMenu(id: number | undefined): void {
    if (id === undefined) return;
    this.confirmandoId.set(null);
    this.menuId.update((actual) => (actual === id ? null : id));
  }

  // Al cambiar de gasto a ingreso (o al revés) la categoría vuelve a "Otros"
  cambiarTipo(tipo: TipoMovimiento): void {
    this.formulario.controls.type.setValue(tipo);
    this.tipo.set(tipo);
    this.formulario.controls.category.setValue(tipo === 'INGRESO' ? 'SALARIO' : 'OTROS');
  }

  private limpiarFormulario(): void {
    this.editandoId.set(null);
    this.tipo.set('GASTO');
    this.formulario.reset({
      type: 'GASTO',
      description: '',
      cost: null,
      date: '',
      category: 'OTROS',
    });
  }

  // ---------- Mes ----------

  nombreMes = computed(() => `${MESES[this.mes()]} ${this.anio()}`);

  mesAnterior(): void {
    if (this.mes() === 0) {
      this.mes.set(11);
      this.anio.update((a) => a - 1);
    } else {
      this.mes.update((m) => m - 1);
    }
  }

  mesSiguiente(): void {
    if (this.mes() === 11) {
      this.mes.set(0);
      this.anio.update((a) => a + 1);
    } else {
      this.mes.update((m) => m + 1);
    }
  }

  // Movimientos del mes elegido ("2026-11-25" empieza con "2026-11")
  private delMes = computed(() => {
    const prefijo = `${this.anio()}-${String(this.mes() + 1).padStart(2, '0')}`;
    return this.movimientos().filter((m) => m.date?.startsWith(prefijo));
  });

  // ---------- Totales del mes ----------

  ingresos = computed(() => this.sumar(this.delMes().filter((m) => m.type === 'INGRESO')));
  gastos = computed(() => this.sumar(this.delMes().filter((m) => m.type === 'GASTO')));
  balance = computed(() => this.ingresos() - this.gastos());
  cantidadIngresos = computed(() => this.delMes().filter((m) => m.type === 'INGRESO').length);
  porcentajeGastado = computed(() =>
    this.ingresos() > 0 ? Math.round((this.gastos() / this.ingresos()) * 100) : 0
  );
  textoGastos = computed(() => {
    if (this.gastos() === 0) return 'Todavía no gastaste nada';
    if (this.ingresos() === 0) return 'Sin ingresos este mes';
    if (this.gastos() > this.ingresos()) return 'Gastaste más de lo que ganaste';
    return `${this.porcentajeGastado()}% de lo que ganaste`;
  });

  metaAhorro = computed(() => Number(this.presupuestoGuardado()?.metaAhorro ?? META_BASE) || 0);
  // Lo ahorrado en el mes (si gastaste más de lo que ganaste, 0) y la barra hacia la meta
  ahorrado = computed(() => Math.max(0, this.balance()));
  barraMeta = computed(() => Math.min(100, this.porcentajeMeta()));
  porcentajeMeta = computed(() =>
    this.metaAhorro() > 0 ? Math.max(0, Math.round((this.balance() / this.metaAhorro()) * 100)) : 0
  );

  // ---------- Lista agrupada por día ----------

  grupos = computed(() => {
    const filtro = this.filtro();
    const lista = this.delMes()
      .filter((m) => filtro === 'TODOS' || m.type === filtro)
      .sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0));

    const grupos: { fecha: string; neto: number; movimientos: Movimiento[] }[] = [];
    for (const m of lista) {
      let grupo = grupos.find((g) => g.fecha === m.date);
      if (!grupo) {
        grupo = { fecha: m.date, neto: 0, movimientos: [] };
        grupos.push(grupo);
      }
      grupo.movimientos.push(m);
      grupo.neto += m.type === 'INGRESO' ? Number(m.cost) : -Number(m.cost);
    }
    return grupos;
  });

  // ---------- Presupuesto: gastado vs. límite de cada categoría ----------

  presupuesto = computed(() => {
    const limites = this.presupuestoGuardado()?.limites ?? LIMITES_BASE;
    return CATEGORIAS_PRESUPUESTO.map((categoria) => {
      const limite = Number(limites[categoria] ?? 0);
      const gastado = this.sumar(
        this.delMes().filter((m) => m.type === 'GASTO' && m.category === categoria)
      );
      return {
        texto: this.textoCategoria(categoria),
        gastado,
        limite,
        // Límite 0 = sin límite: no hay barra ni "te pasaste"
        porcentaje: limite > 0 ? Math.min(100, (gastado / limite) * 100) : 0,
        exceso: limite > 0 ? Math.max(0, gastado - limite) : 0,
      };
    });
  });

  // ---------- Formatos ----------

  // 1400 -> "US$ 1,400". En pesos se usa el precio de COMPRA:
  // es lo que te pagan si vendés tus dólares.
  plata(valor: number): string {
    const c = this.cotizacion();
    if (this.moneda() === 'ARS' && c) {
      return 'AR$ ' + Math.abs(valor * c.compra).toLocaleString('es-AR', { maximumFractionDigits: 0 });
    }
    return 'US$ ' + Math.abs(valor).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  // "2026-11-25" -> "HOY · 25 NOV" o "23 NOV"
  etiquetaDia(fecha: string): string {
    const [a, m, d] = fecha.split('-').map(Number);
    const corto = `${String(d).padStart(2, '0')} ${MESES[m - 1].slice(0, 3).toUpperCase()}`;
    const hoy = new Date();
    const esHoy = hoy.getFullYear() === a && hoy.getMonth() === m - 1 && hoy.getDate() === d;
    return esHoy ? `Hoy · ${corto}` : corto;
  }

  textoCategoria(valor: string): string {
    return [...this.categoriasGasto, ...this.categoriasIngreso].find((c) => c.valor === valor)?.texto ?? valor;
  }

  // Ícono según la categoría
  icono(m: Movimiento): string {
    if (m.type === 'INGRESO') return 'plata';
    switch (m.category) {
      case 'COMIDA': return 'comida';
      case 'TRANSPORTE': return 'bus';
      case 'CASA': return 'casa';
      default: return 'otro';
    }
  }

  private sumar(lista: Movimiento[]): number {
    return lista.reduce((total, m) => total + Number(m.cost), 0);
  }

  private hoyISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
