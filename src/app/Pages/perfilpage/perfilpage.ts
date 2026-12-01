import { Component, computed, inject, OnInit, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms'
import { HttpErrorResponse } from '@angular/common/http'
import { SOLO_LETRAS } from '../../Servicios/validadores'
import { PerfilService } from '../../Servicios/perfil-service'
import { Auth } from '../../Servicios/auth'
import { Perfil } from '../../Models/perfil'
import { CIUDADES, POSICIONES } from '../../Models/opciones'

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-perfilpage',
  styleUrl: './perfilpage.css',
  templateUrl: './perfilpage.html',
})
export class Perfilpage implements OnInit {
  private perfilService = inject(PerfilService)
  private auth = inject(Auth)
  private router = inject(Router)
  private route = inject(ActivatedRoute)
  private fb = inject(FormBuilder)

  editando = this.route.snapshot.data['editar'] === true

  perfil = signal<Perfil | null>(null)
  cargando = signal(true)
  error = signal('')
  exito = signal('')

  guardando = signal(false)

  modalAbierto = signal(false)
  confirmacion = signal('')
  eliminando = signal(false)
  errorModal = signal('')

  cambiandoPassword = signal(false)
  guardandoPassword = signal(false)
  errorPassword = signal('')

  posiciones = POSICIONES
  ciudades = CIUDADES

  etiquetaSexo: Record<string, string> = {
    MASCULINO: 'Masculino',
    FEMENINO: 'Femenino',
    OTRO: 'Otro',
  }
  opcionesSexo = Object.keys(this.etiquetaSexo)

  iniciales = computed(() => {
    const p = this.perfil()
    return p ? (p.nombre.charAt(0) + p.apellido.charAt(0)).toUpperCase() : ''
  })

  numero = computed(() => 'WW-' + String(this.perfil()?.id ?? 0).padStart(6, '0'))

  rellenoIzq = '<'.repeat(120)
  rellenoDer = '>'.repeat(120)

  nombreMrz = computed(() => {
    const p = this.perfil()
    return p ? `${this.limpiarMrz(p.nombre)} ${this.limpiarMrz(p.apellido)}` : ''
  })

  private limpiarMrz(texto: string) {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z]+/g, ' ')
      .trim()
  }

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(SOLO_LETRAS)]],
    apellido: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(SOLO_LETRAS)]],
    posicionLaboral: ['', [Validators.required, Validators.maxLength(100)]],
    ciudadDestino: ['', [Validators.required, Validators.maxLength(100)]],
    sexo: ['', Validators.required],
    descripcion: ['', Validators.maxLength(500)],
  })

  private coincidenPasswords = (grupo: AbstractControl): ValidationErrors | null =>
    grupo.get('nueva')?.value === grupo.get('repetir')?.value ? null : { noCoinciden: true }

  passForm = this.fb.nonNullable.group(
    {
      actual: ['', Validators.required],
      nueva: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
      repetir: ['', Validators.required],
    },
    { validators: this.coincidenPasswords },
  )

  ngOnInit() {
    const mensaje = history.state?.exito
    if (!this.editando && typeof mensaje === 'string') this.exito.set(mensaje)

    this.perfilService.getPerfil().subscribe({
      next: (p) => {
        this.perfil.set(p)
        if (this.editando) this.cargarFormulario(p)
        this.cargando.set(false)
      },
      error: () => {
        this.error.set('No pudimos cargar tu perfil.')
        this.cargando.set(false)
      },
    })
  }

  private cargarFormulario(p: Perfil) {
    this.form.reset({
      nombre: p.nombre,
      apellido: p.apellido,
      posicionLaboral: p.posicionLaboral,
      ciudadDestino: p.ciudadDestino,
      sexo: p.sexo,
      descripcion: p.descripcion ?? '',
    })
  }

  guardar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched()
      return
    }
    this.guardando.set(true)
    this.error.set('')

    this.perfilService.actualizarPerfil(this.form.getRawValue()).subscribe({
      next: () => {
        this.router.navigate(['/perfil'], { state: { exito: 'Perfil actualizado correctamente.' } })
      },
      error: () => {
        this.guardando.set(false)
        this.error.set('No se pudieron guardar los cambios. Intentá de nuevo.')
      },
    })
  }

  invalido(campo: string) {
    const c = this.form.get(campo)
    return !!c && c.invalid && c.touched
  }

  abrirCambioPassword() {
    this.passForm.reset()
    this.errorPassword.set('')
    this.exito.set('')
    this.cambiandoPassword.set(true)
  }

  cancelarCambioPassword() {
    this.cambiandoPassword.set(false)
  }

  guardarPassword() {
    if (this.passForm.invalid) {
      this.passForm.markAllAsTouched()
      return
    }
    this.guardandoPassword.set(true)
    this.errorPassword.set('')
    const { actual, nueva } = this.passForm.getRawValue()

    this.perfilService.cambiarPassword(actual, nueva).subscribe({
      next: () => {
        this.guardandoPassword.set(false)
        this.cambiandoPassword.set(false)
        this.exito.set('Contraseña cambiada correctamente.')
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoPassword.set(false)
        this.errorPassword.set(err.error?.error ?? 'No se pudo cambiar la contraseña.')
      },
    })
  }

  invalidoPass(campo: string) {
    const c = this.passForm.get(campo)
    return !!c && c.invalid && c.touched
  }

  get noCoinciden() {
    return this.passForm.hasError('noCoinciden') && !!this.passForm.get('repetir')?.touched
  }

  get puedeEliminar() {
    return this.confirmacion().length > 0
  }

  abrirModal() {
    this.confirmacion.set('')
    this.errorModal.set('')
    this.modalAbierto.set(true)
  }

  onConfirmacion(event: Event) {
    this.confirmacion.set((event.target as HTMLInputElement).value)
  }

  // El back manda {"error": "..."}; como este pedido usa responseType 'text', a veces llega como texto
  private mensajeDeError(err: HttpErrorResponse): string | null {
    let cuerpo = err.error
    if (typeof cuerpo === 'string') {
      try {
        cuerpo = JSON.parse(cuerpo)
      } catch {
        return null
      }
    }
    return typeof cuerpo?.error === 'string' ? cuerpo.error : null
  }

  cerrarModal() {
    this.modalAbierto.set(false)
  }

  eliminar() {
    if (!this.puedeEliminar) return
    this.eliminando.set(true)
    this.errorModal.set('')

    this.perfilService.eliminarCuenta(this.confirmacion()).subscribe({
      next: () => {
        this.auth.limpiarSesion()
        this.router.navigate(['/'])
      },
      error: (err: HttpErrorResponse) => {
        this.eliminando.set(false)
        this.errorModal.set(this.mensajeDeError(err) ?? 'No se pudo eliminar la cuenta. Intentá de nuevo.')
      },
    })
  }
}