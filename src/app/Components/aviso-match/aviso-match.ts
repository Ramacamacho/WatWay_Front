import { Component, computed, effect, HostListener, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../Servicios/auth';
import { MatchAvisos } from '../../Servicios/match-avisos';

// Ventana "¡Tenés un match!" para el usuario que dio like PRIMERO.
// Cada match nuevo se muestra una sola vez en este navegador. "Después" solo cierra la ventana:
// el número en "Match" del header queda hasta que el usuario entra a "Mis matches".
@Component({
  selector: 'app-aviso-match',
  imports: [],
  templateUrl: './aviso-match.html',
  styleUrl: './aviso-match.css',
})
export class AvisoMatch {
  private auth = inject(Auth);
  private avisos = inject(MatchAvisos);
  private router = inject(Router);

  // Ids ya mostrados en esta cuenta (se recuerdan en localStorage)
  private mostrados = signal<number[]>([]);

  private pendientes = computed(() =>
    this.avisos.nuevos().filter((m) => !this.mostrados().includes(m.id))
  );
  actual = computed(() => this.pendientes()[0] ?? null);
  quedan = computed(() => this.pendientes().length - 1);

  constructor() {
    // Al cambiar de cuenta se cargan los ya mostrados de esa cuenta
    effect(() => {
      this.auth.estaLogueado();
      this.mostrados.set(this.leerMostrados());
    });
  }

  irAlChat() {
    const m = this.actual();
    if (!m) return;
    this.recordar(m.id);
    this.avisos.marcarVisto(m.id);
    this.router.navigate(['/chat', m.id]);
  }

  @HostListener('document:keydown.escape')
  cerrar() {
    const m = this.actual();
    if (m) this.recordar(m.id);
  }

  private clave() {
    return 'matchesMostrados:' + (this.auth.email() ?? '');
  }

  private recordar(id: number) {
    this.mostrados.update((lista) => [...lista, id].slice(-200));
    try {
      localStorage.setItem(this.clave(), JSON.stringify(this.mostrados()));
    } catch {
      // Si el navegador no deja guardar, igual no se repite hasta recargar
    }
  }

  private leerMostrados(): number[] {
    try {
      const datos = JSON.parse(localStorage.getItem(this.clave()) ?? '[]');
      return Array.isArray(datos) ? datos : [];
    } catch {
      return [];
    }
  }
}
