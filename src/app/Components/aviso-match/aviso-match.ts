import { Component, computed, effect, HostListener, inject, OnDestroy, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../Servicios/auth';
import { MatchService } from '../../Servicios/match-service';
import { UsuarioMatch } from '../../Models/usuario-match';

// Aviso "¡Tenés un match!" para el usuario que dio like PRIMERO.
// El que da el último like ya lo ve en la pantalla de Match; el otro se entera acá,
// en cualquier pantalla de la app: se consulta al back al iniciar sesión y cada 20 segundos.
@Component({
  selector: 'app-aviso-match',
  imports: [],
  templateUrl: './aviso-match.html',
  styleUrl: './aviso-match.css',
})
export class AvisoMatch implements OnDestroy {
  private auth = inject(Auth);
  private matchService = inject(MatchService);
  private router = inject(Router);

  // Matches nuevos que faltan mostrar (se muestran de a uno)
  private pendientes = signal<UsuarioMatch[]>([]);
  actual = computed(() => this.pendientes()[0] ?? null);
  quedan = computed(() => this.pendientes().length - 1);

  // Ids ya mostrados en esta sesión: si el back tarda en marcarlos, no se repiten
  private yaMostrados = new Set<number>();
  private intervalo?: ReturnType<typeof setInterval>;

  constructor() {
    effect(() => {
      clearInterval(this.intervalo);
      if (this.auth.estaLogueado()) {
        this.cargar();
        this.intervalo = setInterval(() => this.cargar(), 20000);
      } else {
        this.pendientes.set([]);
        this.yaMostrados.clear();
      }
    });
  }

  ngOnDestroy() {
    clearInterval(this.intervalo);
  }

  irAlChat() {
    const m = this.actual();
    if (!m) return;
    this.cerrar();
    this.router.navigate(['/chat', m.id]);
  }

  @HostListener('document:keydown.escape')
  cerrar() {
    const m = this.actual();
    if (!m) return;
    this.yaMostrados.add(m.id);
    this.pendientes.update((lista) => lista.slice(1));
    // Si falla, en esta sesión igual no se repite; el back lo vuelve a ofrecer la próxima vez
    this.matchService.marcarVisto(m.id).subscribe({ error: () => {} });
  }

  private cargar() {
    this.matchService.getNuevos().subscribe({
      next: (lista) => {
        const enCola = new Set(this.pendientes().map((m) => m.id));
        const nuevos = (Array.isArray(lista) ? lista : []).filter(
          (m) => !this.yaMostrados.has(m.id) && !enCola.has(m.id)
        );
        if (nuevos.length) this.pendientes.update((cola) => [...cola, ...nuevos]);
      },
      // Si falla no se muestra nada: se vuelve a intentar en el próximo ciclo
      error: () => {},
    });
  }
}
